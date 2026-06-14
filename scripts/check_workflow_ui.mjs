const [, , targetUrl = "http://127.0.0.1:8501", outFile = "outputs/sellpilot-workflow-approved.png"] = process.argv;

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

async function cdp(method, params = {}, sessionId) {
  const id = ++cdp.id;
  socket.send(JSON.stringify({ id, method, params, sessionId }));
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
const page = tabs.find((item) => item.type === "page") || (await getJson(`http://127.0.0.1:9223/json/new?${encodeURIComponent(targetUrl)}`));
const wsUrl = page.webSocketDebuggerUrl;
const socket = new WebSocket(wsUrl);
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
await cdp("Page.navigate", { url: targetUrl });
await new Promise((resolve) => setTimeout(resolve, 1600));

async function evalJs(expression, awaitPromise = true) {
  const result = await cdp("Runtime.evaluate", {
    expression,
    awaitPromise,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(JSON.stringify(result.exceptionDetails, null, 2));
  }
  return result.result.value;
}

async function waitForSelector(selector, timeoutMs = 5000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const exists = await evalJs(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (exists) return true;
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  throw new Error(`Selector not found: ${selector}`);
}

await waitForSelector("#workflowStartBtn");
await evalJs(`document.querySelector('[data-template="SKU 诊断（通用版）"]')?.click(); true;`);
await new Promise((resolve) => setTimeout(resolve, 400));
await evalJs(`document.querySelector("#workflowStartBtn").click(); true;`);
await new Promise((resolve) => setTimeout(resolve, 5200));
const afterRun = await evalJs(`({
  workflowState: document.querySelector("#workflowState")?.textContent,
  handoffStatus: document.querySelector("#handoffStatus")?.textContent,
  logs: [...document.querySelectorAll(".workflow-log-row")].length,
  runButton: document.querySelector("#runWorkflowBtn")?.textContent,
  centerButton: document.querySelector("#workflowStartBtn")?.textContent,
  resultVisible: !document.querySelector("#resultPackage")?.classList.contains("is-hidden"),
  resultTitle: document.querySelector("#resultTitle")?.textContent,
  resultStatus: document.querySelector("#resultStatus")?.textContent,
  resultIssue: document.querySelector("#resultIssue")?.textContent,
  drawerOpen: !document.querySelector("#drawer")?.classList.contains("is-hidden"),
  reportHidden: document.querySelector("#reportSection")?.classList.contains("is-hidden"),
  workflowHidden: document.querySelector("#workflowSection")?.classList.contains("is-hidden")
})`);

await evalJs(`document.querySelector("#resultReviewBtn").click(); true;`);
await new Promise((resolve) => setTimeout(resolve, 500));
const afterApprove = await evalJs(`({
  workflowState: document.querySelector("#workflowState")?.textContent,
  handoffStatus: document.querySelector("#handoffStatus")?.textContent,
  resultStatus: document.querySelector("#resultStatus")?.textContent,
  resultNextStep: document.querySelector("#resultNextStep")?.textContent,
  resultButton: document.querySelector("#resultReviewBtn")?.textContent,
  actionStates: [...document.querySelectorAll(".action-row .pending")].map((item) => item.textContent),
  agentStatus: document.querySelector("#agentStatusText")?.textContent,
  footer: document.querySelector(".footer-meta span:first-child")?.textContent
})`);

async function clickTabAndRead(view) {
  await evalJs(`document.querySelector('.tab[data-view="${view}"]').click(); true;`);
  await new Promise((resolve) => setTimeout(resolve, 520));
  return evalJs(`({
    activeView: document.querySelector("#mainPanel")?.dataset.activeView,
    activeTab: document.querySelector(".tab.active")?.dataset.view,
    hash: window.location.hash,
    mainScrollTop: document.querySelector(".main")?.scrollTop || 0,
    reportHidden: document.querySelector("#reportSection")?.classList.contains("is-hidden"),
    traceHidden: document.querySelector("#traceEvidenceSection")?.classList.contains("is-hidden"),
    dataHidden: document.querySelector("#dataSection")?.classList.contains("is-hidden"),
    visiblePanels: [...document.querySelectorAll(".main-view")].filter((item) => !item.classList.contains("is-hidden")).map((item) => item.dataset.viewPanel),
    visibleReportChrome: [...document.querySelectorAll(".hero-grid, .agent-grid, #workflowSection")].some((item) => {
      const rect = item.getBoundingClientRect();
      const style = getComputedStyle(item);
      return style.display !== "none" && rect.width > 0 && rect.height > 0;
    }),
    firstPanelTitle: document.querySelector(".main-view:not(.is-hidden) .panel-head .section-title")?.textContent || ""
  })`);
}

const tabStates = {
  report: await clickTabAndRead("report"),
  trace: await clickTabAndRead("trace"),
  data: await clickTabAndRead("data"),
};
await clickTabAndRead("report");

await evalJs(`window.scrollTo(0, 0); true;`);
const screenshot = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
const { mkdir, writeFile } = await import("node:fs/promises");
const { dirname } = await import("node:path");
await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, Buffer.from(screenshot.data, "base64"));

const result = {
  afterRun,
  afterApprove,
  tabStates,
  consoleMessages,
  screenshot: outFile,
};

const ok =
  afterRun.workflowState === "诊断完成，等待人工确认" &&
  afterRun.handoffStatus === "待人工确认" &&
  afterRun.logs >= 6 &&
  afterRun.runButton === "重新运行诊断" &&
  afterRun.centerButton === "重新运行 Agent" &&
  afterRun.resultVisible === true &&
  afterRun.resultStatus === "待确认" &&
  afterRun.resultIssue &&
  afterRun.drawerOpen === false &&
  afterRun.reportHidden === false &&
  afterRun.workflowHidden === false &&
  afterApprove.workflowState === "已确认进入本周迭代" &&
  afterApprove.handoffStatus === "已确认" &&
  afterApprove.resultStatus === "已确认" &&
  afterApprove.resultNextStep === "跟踪下周验证指标" &&
  afterApprove.actionStates.every((item) => item === "已排期") &&
  tabStates.report.visiblePanels.length === 1 &&
  tabStates.report.visiblePanels[0] === "report" &&
  tabStates.trace.visiblePanels.length === 1 &&
  tabStates.trace.visiblePanels[0] === "trace" &&
  tabStates.trace.visibleReportChrome === false &&
  tabStates.trace.hash === "#trace" &&
  tabStates.data.visiblePanels.length === 1 &&
  tabStates.data.visiblePanels[0] === "data" &&
  tabStates.data.visibleReportChrome === false &&
  tabStates.data.hash === "#data" &&
  tabStates.data.firstPanelTitle === "数据";

console.log(JSON.stringify(result, null, 2));
socket.close();
if (!ok) process.exit(1);
