const [, , targetUrl = "http://127.0.0.1:8501", outFile = "outputs/sellpilot-template-flow.png"] = process.argv;

const templates = [
  ["SKU 诊断（通用版）", "点击率下降", "report", "weekly_metrics", "读取数据"],
  ["流量下滑分析", "搜索流量下滑", "trace", "weekly_metrics", "读取流量指标"],
  ["转化率优化建议", "转化承接不足", "report", "orders", "读取转化漏斗"],
  ["差评归因分析", "差评集中在描述不符", "trace", "reviews", "读取负面评论"],
  ["新品冷启动诊断", "冷启动信任信号不足", "report", "competitors", "识别生命周期阶段"],
  ["广告效果复盘", "广告花费上升但转化未改善", "data", "orders", "读取广告花费"],
];

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

async function cdp(method, params = {}) {
  const id = ++cdp.id;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`CDP timeout: ${method}`));
    }, 5000);
    pending.set(id, { resolve, reject, timer });
  });
}
cdp.id = 0;

const tabs = await getJson("http://127.0.0.1:9223/json");
const page = tabs.find((item) => item.type === "page");
if (!page) throw new Error("No Chrome page available on CDP port 9223");
const socket = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
const consoleMessages = [];

socket.addEventListener("message", (event) => {
  const payload =
    typeof event.data === "string"
      ? event.data
      : event.data instanceof ArrayBuffer
        ? Buffer.from(event.data).toString("utf8")
        : Buffer.from(event.data).toString("utf8");
  const message = JSON.parse(payload);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject, timer } = pending.get(message.id);
    clearTimeout(timer);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
    return;
  }
  if (message.method === "Runtime.consoleAPICalled") {
    consoleMessages.push(message.params.args.map((arg) => arg.value || arg.description || "").join(" "));
  }
  if (message.method === "Runtime.exceptionThrown") {
    consoleMessages.push(message.params.exceptionDetails?.text || "Runtime exception");
  }
});

await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));
await cdp("Runtime.enable");
await cdp("Page.enable");
await cdp("Emulation.setDeviceMetricsOverride", {
  width: 1574,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});
const cleanUrl = targetUrl.split("#")[0].split("?")[0];
await cdp("Page.navigate", { url: cleanUrl });
await new Promise((resolve) => setTimeout(resolve, 1600));

async function evalJs(expression) {
  const result = await cdp("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(JSON.stringify(result.exceptionDetails, null, 2));
  }
  return result.result.value;
}

const states = [];
for (const [template] of templates) {
  await evalJs(`document.querySelector(${JSON.stringify(`[data-template="${template}"]`)})?.click(); true;`);
  await new Promise((resolve) => setTimeout(resolve, 460));
  states.push(
    await evalJs(`({
      template: ${JSON.stringify(template)},
      activeTemplate: [...document.querySelectorAll('[data-template].active')].map((item) => item.dataset.template)[0],
      activeView: document.querySelector('#mainPanel')?.dataset.activeView,
      activeTable: document.querySelector('.data-tabs button.active')?.dataset.table,
      header: document.querySelector('#headerSku')?.textContent,
      issue: document.querySelector('#mainIssue')?.textContent,
      missionTitle: document.querySelector('#agentMissionTitle')?.textContent,
      missionText: document.querySelector('#agentMission')?.textContent,
      planText: document.querySelector('#agentPlan')?.textContent,
      toolText: document.querySelector('#agentTools')?.textContent,
      traceFirst: document.querySelector('#traceList .trace-step')?.textContent,
      actionTexts: [...document.querySelectorAll('#actionList .action-copy')].map((item) => item.textContent),
      workflowSteps: [...document.querySelectorAll('#workflowSteps .workflow-step-name')].map((item) => item.textContent),
      visiblePanels: [...document.querySelectorAll('.main-view')].filter((item) => !item.classList.contains('is-hidden')).map((item) => item.dataset.viewPanel)
    })`),
  );
}

await evalJs(`document.querySelector('[data-template="差评归因分析"]')?.click(); true;`);
await new Promise((resolve) => setTimeout(resolve, 500));
const screenshot = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
const { mkdir, writeFile } = await import("node:fs/promises");
const { dirname } = await import("node:path");
await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, Buffer.from(screenshot.data, "base64"));

const failures = [];
for (const [template, issue, view, table, traceFirst] of templates) {
  const state = states.find((item) => item.template === template);
  if (!state) {
    failures.push(`${template}: missing state`);
    continue;
  }
  if (state.activeTemplate !== template) failures.push(`${template}: active template mismatch`);
  if (!state.header?.includes(template)) failures.push(`${template}: header did not include template`);
  if (state.issue !== issue) failures.push(`${template}: issue mismatch`);
  if (state.activeView !== view) failures.push(`${template}: default view mismatch`);
  if (state.activeTable !== table) failures.push(`${template}: default table mismatch`);
  if (state.traceFirst !== traceFirst) failures.push(`${template}: first trace node mismatch`);
  if (!state.missionTitle?.includes(template)) failures.push(`${template}: mission title mismatch`);
  if (!state.missionText || !state.planText || !state.toolText) failures.push(`${template}: empty agent text`);
  if (state.actionTexts.length < 2) failures.push(`${template}: insufficient actions`);
  if (state.workflowSteps.length !== 6) failures.push(`${template}: workflow step count mismatch`);
  if (state.visiblePanels.length !== 1 || state.visiblePanels[0] !== view) failures.push(`${template}: visible panel mismatch`);
}

const result = { states, consoleMessages, screenshot: outFile, failures };
console.log(JSON.stringify(result, null, 2));
socket.close();
if (failures.length || consoleMessages.length) process.exit(1);
