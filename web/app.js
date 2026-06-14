const TRACE_META = [
  ["00:08", "Tools: 3"],
  ["00:12", "Tools: 4"],
  ["00:18", "Tools: 2"],
  ["00:15", "Tools: 3"],
  ["00:10", "Tools: 1"],
  ["00:14", "Tools: 2"],
];

let state = {
  skus: [],
  currentSku: null,
  workspace: null,
  currentTable: "weekly_metrics",
  currentEvidence: "metrics",
  skuFilter: "",
  currentTemplate: "SKU 诊断（通用版）",
  dateRange: {
    start: "2026-02-01",
    end: "2026-04-30",
  },
  draftSavedAt: null,
  reportVersion: 1,
  workflowRunning: false,
  workflowStep: -1,
  workflowLogs: [],
  workflowSeconds: 0,
  handoffStatus: "idle",
  controlsBound: false,
  templateSwitching: false,
};

function viewFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const queryView = params.get("view");
  const hashView = window.location.hash.replace("#", "");
  const view = queryView || hashView;
  return ["report", "trace", "data"].includes(view) ? view : "report";
}

const WORKFLOW_STEPS = [
  {
    name: "发现异常",
    highlight: [".diagnosis-card", ".metrics-strip"],
    copy: "监控到 SKU 的 CTR、转化或退货指标偏离基线，触发诊断任务。",
    action: async () => {
      closeDrawer();
      setView("report");
      setEvidence("metrics");
    },
  },
  {
    name: "制定计划",
    highlight: [".agent-command-card", ".agent-plan-card", ".agent-tool-card"],
    copy: "Agent 将诊断拆成指标分析、评论归因、竞品对比和动作生成。",
    action: async () => {
      closeDrawer();
      setView("report");
    },
  },
  {
    name: "调用工具",
    highlight: [".trace-card", ".agent-tool-card"],
    copy: "读取经营指标、评论片段、竞品 Listing 和商品字段作为上下文。",
    action: async () => {
      closeDrawer();
      setView("trace");
    },
  },
  {
    name: "证据归因",
    highlight: [".evidence-card"],
    copy: "将指标异常与评论、竞品缺口对齐，形成可回溯证据链。",
    action: async () => {
      closeDrawer();
      setView("trace");
      setEvidence("reviews");
    },
  },
  {
    name: "生成动作",
    highlight: ["#reportSection"],
    copy: "输出 P0/P1 优化动作、验证指标和报告草稿，等待人工确认。",
    action: async () => {
      closeDrawer();
      setView("report");
    },
  },
  {
    name: "人审交接",
    highlight: [".diagnosis-card", "#reportSection"],
    copy: "展示运行上下文、记忆和安全护栏，把动作交给运营负责人审批。",
    action: async () => {
      closeDrawer();
      setView("report");
    },
  },
];

const TEMPLATE_PRESETS = {
  "SKU 诊断（通用版）": {
    badge: "通用 SKU 经营体检",
    view: "report",
    evidence: "metrics",
    table: "weekly_metrics",
    title: "SKU 诊断（通用版）",
    objective: "从经营指标、评论、竞品和商品字段中定位当前 SKU 的主异常，并生成可审批运营动作。",
    inputMeta: "读取 CTR、转化率、退货率、评分和广告花费",
    output: "证据链 + 优先级动作 + 报告草稿",
    outputMeta: "生成后进入运营负责人确认",
  },
  "流量下滑分析": {
    badge: "搜索流量诊断工作流",
    view: "trace",
    evidence: "metrics",
    table: "weekly_metrics",
    title: "流量下滑分析",
    issue: "搜索流量下滑",
    category: "traffic_drop",
    summary: "近 3 周曝光和点击同步走低，CTR 低于 6 周基线，主要疑点集中在关键词覆盖不足、主图吸引力下降和竞品抢占自然位。",
    objective: "定位流量下滑来自曝光减少、点击率下降还是关键词排名波动，并给出恢复搜索入口的动作。",
    trigger: "曝光与点击连续 3 周低于基线，被流量监控触发",
    inputMeta: "曝光 -6.3%，点击 -48.1%，CTR 2.50%",
    output: "流量归因 + 搜索词缺口 + 拉升动作",
    outputMeta: "优先进入 Listing 与广告搜索词迭代",
    reportTitle: "流量下滑诊断与恢复建议",
    trace: [
      { step: "读取流量指标", detail: "聚合曝光、点击、CTR、关键词覆盖和搜索入口趋势。" },
      { step: "拆分流量漏斗", detail: "区分曝光下滑、点击下滑和转化承接不足三类原因。" },
      { step: "竞品自然位对比", detail: "对齐竞品标题关键词、主图卖点和价格锚点。" },
      { step: "搜索词缺口分析", detail: "识别 durable、gift、guide、premium 等关键词覆盖缺口。" },
      { step: "生成恢复动作", detail: "输出标题关键词、主图 A/B 和广告补量动作。" },
      { step: "绑定验证指标", detail: "绑定 CTR、自然点击、关键词排名作为下周复盘指标。" },
    ],
    evidence: [
      { source: "订单指标", value: "近 3 周 CTR 较前 6 周下降 48.1%，点击量从 464 降至 420。" },
      { source: "竞品 Listing", value: "竞品标题覆盖 durable、premium、gift 等高意图词，本品覆盖不足。" },
      { source: "商品字段", value: "主图与标题没有突出 8合1、4K HDMI、PD 充电等首屏卖点。" },
      { source: "广告数据", value: "广告花费环比上升但点击未同步恢复，说明补量效率偏低。" },
    ],
    actions: [
      { priority: "P0", text: "重写标题前 80 字符，把 8合1、4K HDMI、PD 充电和 MacBook 兼容前置。" },
      { priority: "P1", text: "新增主图 A/B 测试：对比接口数量图与使用场景图，跟踪 CTR 7 天变化。" },
      { priority: "P1", text: "把 durable、premium、gift guide 加入广告搜索词观察池，限制低转化词预算。" },
    ],
    planning: [
      { phase: "Plan", text: "拆成曝光趋势、点击承接、关键词缺口、竞品自然位四个子任务", state: "done" },
      { phase: "Tool", text: "读取周指标、搜索词字段、竞品 Listing 和广告花费数据", state: "done" },
      { phase: "Reason", text: "判断主因：关键词覆盖弱 + CTR 承接下降", state: "done" },
      { phase: "Act", text: "生成 3 条流量恢复动作，等待运营确认", state: "review" },
    ],
    tools: [
      { name: "traffic_tools", detail: "识别曝光、点击、CTR 和关键词入口异常" },
      { name: "listing_tools", detail: "抽取标题、主图、Bullet 的搜索词覆盖情况" },
      { name: "competitor_tools", detail: "对比竞品自然位和关键词卖点" },
      { name: "ads_tools", detail: "校验广告补量是否带来有效点击" },
    ],
    workflowSteps: [
      { name: "识别流量异常", copy: "监控到曝光、点击和 CTR 偏离基线，触发流量下滑任务。", view: "report", evidence: "metrics", highlight: [".diagnosis-card", ".metrics-strip"] },
      { name: "拆分流量漏斗", copy: "区分曝光不足、点击吸引力下降和转化承接不足。", view: "trace", evidence: "metrics", highlight: [".trace-card"] },
      { name: "对比搜索词", copy: "读取标题、关键词字段和竞品 Listing，定位搜索词缺口。", view: "trace", evidence: "fields", highlight: [".evidence-card"] },
      { name: "验证竞品挤压", copy: "对齐竞品自然位、价格和信任卖点，确认流量被抢占位置。", view: "trace", evidence: "competitors", highlight: [".evidence-card"] },
      { name: "生成恢复动作", copy: "输出标题重写、主图 A/B、广告搜索词补量动作。", view: "report", highlight: ["#reportSection"] },
      { name: "绑定复盘指标", copy: "把 CTR、点击量、关键词排名绑定到下周验证。", view: "report", highlight: [".diagnosis-card", "#reportSection"] },
    ],
    runEvents: [
      { time: "00:04", node: "traffic_monitor", event: "曝光和点击连续 3 周低于基线", output: "触发流量任务" },
      { time: "00:11", node: "funnel_splitter", event: "拆分曝光、点击、转化三个流量环节", output: "定位 CTR 异常" },
      { time: "00:24", node: "listing_tools", event: "读取标题、关键词和主图卖点字段", output: "发现覆盖缺口" },
      { time: "00:41", node: "competitor_tools", event: "对比竞品自然位与关键词密度", output: "确认竞品挤压" },
      { time: "00:58", node: "ads_tools", event: "校验广告花费与点击恢复关系", output: "限制低效补量" },
      { time: "01:12", node: "report_tools", event: "生成流量恢复动作和复盘指标", output: "等待人审" },
    ],
  },
  "转化率优化建议": {
    badge: "转化漏斗优化工作流",
    view: "report",
    evidence: "competitors",
    table: "orders",
    title: "转化率优化建议",
    issue: "转化承接不足",
    category: "conversion_bottleneck",
    summary: "流量进入后转化率没有同步提升，评论和竞品对比显示用户主要卡在信任卖点、配件说明和价格锚点，需优先优化详情页承接。",
    objective: "定位从点击到下单的流失原因，把可执行动作拆成信任增强、价格锚点和详情页说明。",
    trigger: "订单增长弱于点击增长，被转化率监控触发",
    inputMeta: "转化率 8.30%，订单 369，竞品均价 $54.07",
    output: "转化瓶颈 + 承接优化动作 + 验证指标",
    outputMeta: "动作进入 Listing 与价格实验队列",
    reportTitle: "转化率优化建议",
    trace: [
      { step: "读取转化漏斗", detail: "读取点击、加购、订单、价格和评分变化。" },
      { step: "定位承接断点", detail: "判断用户从点击到下单的主要流失点。" },
      { step: "分析信任卖点", detail: "抽取评论中关于质量、兼容性和配件说明的疑虑。" },
      { step: "对比竞品价格锚点", detail: "对比竞品价格、评分和 warranty / guide 等承诺。" },
      { step: "生成详情页动作", detail: "输出 FAQ、Bullet、价格锚点和优惠实验方案。" },
      { step: "绑定验证指标", detail: "绑定转化率、加购率和订单数进入复盘。" },
    ],
    evidence: [
      { source: "订单指标", value: "转化率维持 8.30%，未随广告花费上升产生明显改善。" },
      { source: "评论片段", value: "用户反馈标题承诺与实际配件/规格理解不一致，形成购买犹豫。" },
      { source: "竞品 Listing", value: "竞品普遍突出 warranty、compatibility guide 和 premium build。" },
      { source: "商品字段", value: "Bullet Points 对兼容范围、包装清单和售后承诺解释不足。" },
    ],
    actions: [
      { priority: "P0", text: "新增兼容性说明模块，明确 MacBook、iPad、Windows 设备适配边界。" },
      { priority: "P1", text: "把 warranty、包装清单和使用场景写入前 3 条 Bullet，降低购买疑虑。" },
      { priority: "P1", text: "设置 $3 coupon 与竞品价格锚点实验，观察 7 天加购率变化。" },
    ],
    planning: [
      { phase: "Plan", text: "拆成漏斗断点、信任疑虑、竞品锚点和实验动作四个子任务", state: "done" },
      { phase: "Tool", text: "读取订单、评论、竞品和商品字段数据", state: "done" },
      { phase: "Reason", text: "判断主因：信任卖点不足导致点击后犹豫", state: "done" },
      { phase: "Act", text: "生成 3 条详情页承接动作，等待人工审批", state: "review" },
    ],
    tools: [
      { name: "funnel_tools", detail: "分析点击、加购、订单之间的转化断点" },
      { name: "review_tools", detail: "抽取购买疑虑与信任缺口" },
      { name: "competitor_tools", detail: "对比竞品价格和售后承诺" },
      { name: "experiment_tools", detail: "生成转化验证实验和指标" },
    ],
  },
  "差评归因分析": {
    badge: "评论归因与修复工作流",
    view: "trace",
    evidence: "reviews",
    table: "reviews",
    title: "差评归因分析",
    issue: "差评集中在描述不符",
    category: "review_attribution",
    summary: "负面评论集中提到标题误导、尺寸/规格不清和配件预期落差，说明问题不是单纯质量，而是 Listing 承诺与用户理解出现偏差。",
    objective: "把差评从情绪文本转成可修复原因，区分描述不符、质量问题、物流问题和预期管理问题。",
    trigger: "近 40 条评论中描述不符主题升高，被评论监控触发",
    inputMeta: "负面评论 40 条，评分 4.4，描述不符主题最高",
    output: "差评主题聚类 + 根因判断 + Listing 修复动作",
    outputMeta: "高风险描述进入人工复核后再发布",
    reportTitle: "差评归因与 Listing 修复建议",
    trace: [
      { step: "读取负面评论", detail: "筛选 3 星及以下评论并保留原文证据。" },
      { step: "聚类差评主题", detail: "按描述不符、质量、物流、兼容性和配件缺失聚类。" },
      { step: "对齐商品字段", detail: "回查标题、Bullet 和包装清单，寻找承诺过强位置。" },
      { step: "排除非 Listing 问题", detail: "区分物流破损、个体质量和页面表达问题。" },
      { step: "生成修复动作", detail: "输出标题降噪、规格说明、FAQ 和售后话术。" },
      { step: "绑定评价复盘", detail: "绑定差评率、退货率和新评论主题变化。" },
    ],
    evidence: [
      { source: "评论片段", value: "“I almost skipped this item because the title was confusing.” 多次出现。" },
      { source: "评论片段", value: "用户反复提到尺寸/规格与预期不一致，属于描述理解问题。" },
      { source: "商品字段", value: "标题堆叠功能词但缺少适配边界，容易造成预期偏差。" },
      { source: "订单指标", value: "退货率 3.50%，与描述不符主题存在时间相关性。" },
    ],
    actions: [
      { priority: "P0", text: "重写标题和首条 Bullet，去掉容易造成误解的泛化描述。" },
      { priority: "P1", text: "新增 FAQ：兼容设备、包装清单、尺寸规格和不适用场景。" },
      { priority: "P1", text: "建立新评论主题监控，7 天后复盘描述不符占比是否下降。" },
    ],
    planning: [
      { phase: "Plan", text: "拆成评论筛选、主题聚类、字段回查和修复动作四个子任务", state: "done" },
      { phase: "Tool", text: "读取评论、商品字段、订单退货和竞品表达", state: "done" },
      { phase: "Reason", text: "判断主因：Listing 表达造成预期偏差", state: "done" },
      { phase: "Act", text: "生成 3 条差评修复动作，等待人工确认", state: "review" },
    ],
    tools: [
      { name: "review_cluster", detail: "聚类负面评论主题和高频句式" },
      { name: "listing_audit", detail: "回查标题、Bullet、FAQ 与包装清单" },
      { name: "risk_filter", detail: "排除物流和个体质量干扰项" },
      { name: "copy_fix_tools", detail: "生成可发布前复核的修复文案" },
    ],
  },
  "新品冷启动诊断": {
    badge: "新品冷启动增长工作流",
    view: "report",
    evidence: "fields",
    table: "competitors",
    title: "新品冷启动诊断",
    issue: "冷启动信任信号不足",
    category: "launch_cold_start",
    summary: "新品阶段的搜索覆盖、评价数量和信任卖点还不足，当前应优先补足首屏卖点、评论种子和竞品差异点，而不是直接扩大预算。",
    objective: "判断新品冷启动卡在曝光、点击、评价信任还是竞品差异化，并生成低风险拉升动作。",
    trigger: "新品指标未达到冷启动阶段阈值，被启动诊断触发",
    inputMeta: "评价信号弱，关键词覆盖不足，竞品差异点不明显",
    output: "冷启动阶段判断 + 种子动作 + 复盘指标",
    outputMeta: "进入新品 14 天验证节奏",
    reportTitle: "新品冷启动诊断与拉升计划",
    trace: [
      { step: "识别生命周期阶段", detail: "判断 SKU 是否仍处在新品冷启动阶段。" },
      { step: "读取首屏卖点", detail: "检查标题、主图、Bullet 是否足够支撑首次点击。" },
      { step: "对比竞品入口", detail: "对比竞品评价数量、关键词和差异化卖点。" },
      { step: "评估信任信号", detail: "检查评分、评论、FAQ 和售后承诺是否足够。" },
      { step: "生成启动动作", detail: "输出首评、关键词、优惠和小预算广告动作。" },
      { step: "绑定 14 天复盘", detail: "绑定曝光、CTR、首评数和转化率验证。" },
    ],
    evidence: [
      { source: "商品字段", value: "首屏卖点没有明确突出新品差异化，用户难以快速理解购买理由。" },
      { source: "竞品 Listing", value: "竞品具备更清晰的 premium、guide、warranty 信任表达。" },
      { source: "订单指标", value: "当前 CTR 与转化没有形成新品启动期上升趋势。" },
      { source: "评论片段", value: "现有评论不足以解释关键疑虑，FAQ 需要补强。" },
    ],
    actions: [
      { priority: "P0", text: "重排首屏卖点：接口数量、兼容设备、PD 充电和使用场景前置。" },
      { priority: "P1", text: "建立新品 14 天小预算广告实验，只保留高意图关键词。" },
      { priority: "P1", text: "补充 FAQ 与售后承诺，降低首批用户购买疑虑。" },
    ],
    planning: [
      { phase: "Plan", text: "拆成阶段判断、首屏卖点、竞品差异和启动动作四个子任务", state: "done" },
      { phase: "Tool", text: "读取商品字段、竞品、评论和指标趋势", state: "done" },
      { phase: "Reason", text: "判断主因：新品信任信号和差异化表达不足", state: "done" },
      { phase: "Act", text: "生成 14 天冷启动动作，等待运营确认", state: "review" },
    ],
    tools: [
      { name: "launch_stage", detail: "判断新品生命周期和冷启动阈值" },
      { name: "listing_tools", detail: "检查首屏卖点和关键词覆盖" },
      { name: "competitor_tools", detail: "对比竞品信任信号和差异点" },
      { name: "launch_plan", detail: "生成 14 天启动动作和复盘指标" },
    ],
  },
  "广告效果复盘": {
    badge: "广告复盘与预算建议工作流",
    view: "data",
    evidence: "metrics",
    table: "orders",
    title: "广告效果复盘",
    issue: "广告花费上升但转化未改善",
    category: "ads_review",
    summary: "广告花费环比上升，但 CTR 和订单没有同步改善，说明当前补量效率偏低，需要先收缩低效词，再把预算转向高意图词和 Listing 承接实验。",
    objective: "复盘广告投入是否带来有效点击和订单，把预算调整建议与 Listing 承接问题分开。",
    trigger: "广告花费上升而订单未同步增长，被广告复盘触发",
    inputMeta: "广告花费 $276，CTR 2.50%，订单 369",
    output: "投放复盘 + 预算调整 + 承接风险提示",
    outputMeta: "预算建议进入运营审批，不自动改广告",
    reportTitle: "广告效果复盘与预算调整建议",
    trace: [
      { step: "读取广告花费", detail: "拉取周级广告花费、点击和订单表现。" },
      { step: "计算投入效率", detail: "对比花费变化、CTR 变化和订单变化。" },
      { step: "识别低效补量", detail: "定位花费上升但点击/订单不增长的区间。" },
      { step: "检查 Listing 承接", detail: "判断广告问题是否被详情页承接拖累。" },
      { step: "生成预算建议", detail: "输出收缩词、保留词和验证预算方案。" },
      { step: "人审交接", detail: "预算调整必须人工确认，不自动改广告。" },
    ],
    evidence: [
      { source: "订单指标", value: "广告花费升至 $276，但 CTR 仍为 2.50%，订单未明显改善。" },
      { source: "商品字段", value: "Listing 首屏承接不足，可能拉低广告点击后的转化效率。" },
      { source: "竞品 Listing", value: "竞品价格和信任卖点更清晰，广告流量进入后更容易承接。" },
      { source: "评论片段", value: "描述不清的评论会放大广告流量的犹豫成本。" },
    ],
    actions: [
      { priority: "P0", text: "暂停低转化泛词补量，把预算集中到高意图长尾词 7 天观察。" },
      { priority: "P1", text: "广告复盘时同步检查 Listing 承接，避免把详情页问题误判为投放问题。" },
      { priority: "P1", text: "建立预算调整审批：Agent 只给建议，不自动改广告预算。" },
    ],
    planning: [
      { phase: "Plan", text: "拆成花费趋势、点击效率、订单承接和预算动作四个子任务", state: "done" },
      { phase: "Tool", text: "读取广告花费、订单、Listing 和竞品数据", state: "done" },
      { phase: "Reason", text: "判断主因：补量效率低 + Listing 承接不足", state: "done" },
      { phase: "Act", text: "生成预算调整建议，等待人工审批", state: "review" },
    ],
    tools: [
      { name: "ads_review", detail: "复盘广告花费、点击和订单关系" },
      { name: "budget_guard", detail: "生成预算建议但阻止自动改预算" },
      { name: "listing_bridge", detail: "检查广告流量后的详情页承接问题" },
      { name: "report_tools", detail: "生成投放复盘和审批动作" },
    ],
  },
};

const $ = (selector) => document.querySelector(selector);

function pct(value, digits = 2) {
  return `${(Number(value || 0) * 100).toFixed(digits)}%`;
}

function signedPct(value, digits = 1) {
  const num = Number(value || 0);
  const sign = num > 0 ? "+" : "";
  return `${sign}${(num * 100).toFixed(digits)}%`;
}

function money(value) {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDateTime(date = new Date()) {
  const pad = (num) => String(num).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function currentSkuCard() {
  return state.skus.find((sku) => sku.sku_id === state.currentSku) || state.skus[0] || {};
}

function activeTemplatePreset() {
  return TEMPLATE_PRESETS[state.currentTemplate] || TEMPLATE_PRESETS["SKU 诊断（通用版）"];
}

function activeDiagnosis() {
  const diagnosis = state.workspace?.diagnosis || {};
  const preset = activeTemplatePreset();
  if (state.currentTemplate === "SKU 诊断（通用版）") return diagnosis;
  return {
    ...diagnosis,
    main_issue: preset.issue || diagnosis.main_issue,
    issue_category: preset.category || diagnosis.issue_category,
    summary: preset.summary || diagnosis.summary,
    trace: preset.trace || diagnosis.trace || [],
    evidence: preset.evidence || diagnosis.evidence || [],
    actions: preset.actions || diagnosis.actions || [],
    report_markdown: templateReportMarkdown(preset),
  };
}

function activeRuntime() {
  const runtime = state.workspace?.agent_runtime || {};
  const diagnosis = activeDiagnosis();
  const preset = activeTemplatePreset();
  if (state.currentTemplate === "SKU 诊断（通用版）") return runtime;
  return {
    ...runtime,
    role: `${preset.title} Agent`,
    objective: preset.objective,
    trigger: preset.trigger,
    planning: preset.planning || runtime.planning || [],
    tools: preset.tools || runtime.tools || [],
    handoff: preset.outputMeta || runtime.handoff,
    status_label: `${preset.title} 已生成诊断方案`,
    signals: [
      { name: "当前模板", value: preset.title },
      { name: "主问题", value: diagnosis.main_issue },
      { name: "输出类型", value: preset.output },
    ],
    memory: [
      `当前模板：${preset.title}`,
      `主问题：${diagnosis.main_issue}`,
      `保留 ${diagnosis.evidence?.length || 0} 条证据用于复盘`,
    ],
    run_events: preset.runEvents || templateRunEvents(preset),
  };
}

function activeWorkflowSteps() {
  const preset = activeTemplatePreset();
  if (state.currentTemplate === "SKU 诊断（通用版）") return WORKFLOW_STEPS;
  return preset.workflowSteps || templateWorkflowSteps(preset);
}

function templateReportMarkdown(preset) {
  const actions = (preset.actions || []).map((item) => `- ${item.priority.toUpperCase()}：${item.text}`).join("\n");
  const evidence = (preset.evidence || []).map((item) => `- ${sourceName(item.source)}：${item.value}`).join("\n");
  return `# ${preset.reportTitle || preset.title}\n\n## 诊断结论\n${preset.summary || ""}\n\n## 证据链\n${evidence}\n\n## 优化动作\n${actions}\n`;
}

function templateRunEvents(preset) {
  return (preset.trace || []).map((item, index) => ({
    time: `00:${String(Math.min(59, 6 + index * 11)).padStart(2, "0")}`,
    node: item.step,
    event: item.detail,
    output: index === (preset.trace || []).length - 1 ? "等待人审" : "完成",
  }));
}

function templateWorkflowSteps(preset) {
  const trace = preset.trace || [];
  const names = trace.map((item) => item.step);
  const copies = trace.map((item) => item.detail);
  return [
    {
      name: names[0] || "识别异常",
      copy: copies[0] || preset.trigger || "读取业务异常并创建 Agent 任务。",
      view: "report",
      evidence: preset.evidence || "metrics",
      highlight: [".diagnosis-card", ".metrics-strip"],
    },
    {
      name: names[1] || "制定计划",
      copy: copies[1] || "将诊断拆成可执行的子任务。",
      view: "report",
      highlight: [".agent-command-card", ".agent-plan-card", ".agent-tool-card"],
    },
    {
      name: names[2] || "调用工具",
      copy: copies[2] || "读取经营指标、评论、竞品和商品字段。",
      view: "trace",
      evidence: preset.evidence || "metrics",
      highlight: [".trace-card", ".agent-tool-card"],
    },
    {
      name: names[3] || "证据归因",
      copy: copies[3] || "形成可追溯证据链。",
      view: "trace",
      evidence: preset.evidence || "reviews",
      highlight: [".evidence-card"],
    },
    {
      name: names[4] || "生成动作",
      copy: copies[4] || "输出优先级动作和报告草稿。",
      view: "report",
      highlight: ["#reportSection"],
    },
    {
      name: names[5] || "人审交接",
      copy: copies[5] || preset.outputMeta || "等待运营负责人审批。",
      view: "report",
      highlight: [".diagnosis-card", "#reportSection"],
    },
  ];
}

function closeFloatingPanels() {
  $("#datePopover")?.classList.add("is-hidden");
  $("#moreMenu")?.classList.add("is-hidden");
}

function clearWorkflowHighlights() {
  document.querySelectorAll(".workflow-highlight, .workflow-highlight-soft").forEach((item) => {
    item.classList.remove("workflow-highlight", "workflow-highlight-soft");
  });
}

function metricClass(value, lowerIsBad = true) {
  const num = Number(value || 0);
  if (Math.abs(num) < 0.005) return "neutral";
  return lowerIsBad ? (num < 0 ? "bad" : "") : num > 0 ? "bad" : "";
}

function sparkline(values, bad = false) {
  const nums = values.map(Number).filter((item) => !Number.isNaN(item));
  if (!nums.length) return "";
  const width = 142;
  const height = 28;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = Math.max(max - min, 0.00001);
  const points = nums
    .map((value, index) => {
      const x = (index * width) / Math.max(nums.length - 1, 1);
      const y = height - (((value - min) / span) * 19 + 5);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return `
    <svg class="sparkline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="${points}" fill="none" stroke="${bad ? "#ef4444" : "#145dff"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>
    </svg>
  `;
}

function sourceName(source) {
  if (source.includes("订单") || source.includes("指标")) return "订单指标";
  if (source.includes("评论")) return "评论片段";
  if (source.includes("Listing")) return "竞品 Listing";
  return "竞品对比";
}

function workflowEvents() {
  return activeRuntime().run_events || [];
}

function workflowElapsed(index) {
  const event = workflowEvents()[index];
  return event?.time || `00:${String(Math.min(59, (index + 1) * 10)).padStart(2, "0")}`;
}

function resetWorkflowState(hideSection = false) {
  state.workflowRunning = false;
  state.workflowStep = -1;
  state.workflowLogs = [];
  state.workflowSeconds = 0;
  state.handoffStatus = "idle";
  clearWorkflowHighlights();
  $("#runWorkflowBtn").textContent = "运行完整诊断";
  $("#runWorkflowBtn").disabled = false;
  $("#workflowStartBtn").textContent = "启动 Agent";
  $("#workflowStartBtn").disabled = false;
  $("#workflowState").textContent = "待运行";
  $("#workflowState").className = "workflow-state";
  $("#workflowSubtitle").textContent = "从业务异常触发，到证据归因、报告生成和人工确认";
  $("#workflowRunGrid").classList.add("is-hidden");
  $("#resultPackage").classList.add("is-hidden");
  $("#resultStatus").textContent = "未生成";
  if (hideSection) $("#workflowSection").classList.remove("is-hidden");
  renderWorkflowSteps();
  renderWorkflowRunPanel();
  renderResultPackage();
}

function handoffCopy() {
  const actionCount = state.workspace?.diagnosis?.actions?.length || 0;
  const evidenceCount = state.workspace?.diagnosis?.evidence?.length || 0;
  if (state.handoffStatus === "approved") {
    $("#approveWorkflowBtn").textContent = "已确认进入本周迭代";
    $("#rejectWorkflowBtn").textContent = "重新规划";
    return {
      status: "已确认",
      summary: `${actionCount} 条 P0/P1 动作已进入本周运营迭代，验证指标已绑定到下周复盘。`,
    };
  }
  if (state.handoffStatus === "replan") {
    $("#approveWorkflowBtn").textContent = "确认新方案";
    $("#rejectWorkflowBtn").textContent = "已退回 Planner";
    return {
      status: "需重规划",
      summary: "运营负责人已驳回当前动作，Agent 回到 Planner 节点等待补充约束后重新生成方案。",
    };
  }
  if (state.handoffStatus === "pending") {
    $("#approveWorkflowBtn").textContent = "确认进入本周迭代";
    $("#rejectWorkflowBtn").textContent = "驳回并重新规划";
    return {
      status: "待人工确认",
      summary: `Agent 已输出 ${evidenceCount} 条证据和 ${actionCount} 条动作，等待运营负责人确认是否进入本周迭代。`,
    };
  }
  $("#approveWorkflowBtn").textContent = "确认进入本周迭代";
  $("#rejectWorkflowBtn").textContent = "驳回并重新规划";
  return {
    status: "待运行",
    summary: "Agent 跑完诊断后，会把优化动作交给运营负责人确认。",
  };
}

function renderWorkflowRunPanel() {
  const grid = $("#workflowRunGrid");
  if (!grid) return;
  const shouldShow = state.workflowLogs.length > 0 || state.workflowStep >= 0;
  grid.classList.toggle("is-hidden", !shouldShow);
  $("#workflowTimer").textContent =
    state.workflowStep >= 0 ? workflowElapsed(Math.min(state.workflowStep, WORKFLOW_STEPS.length - 1)) : "00:00";
  $("#workflowLog").innerHTML = state.workflowLogs.length
    ? state.workflowLogs
        .map(
          (item, index) => `
            <div class="workflow-log-row ${index === state.workflowLogs.length - 1 && state.workflowRunning ? "active" : ""}">
              <span>${escapeHtml(item.time)}</span>
              <div>
                <b>${escapeHtml(item.node)}</b>
                <p>${escapeHtml(item.event)}</p>
              </div>
              <strong>${escapeHtml(item.output)}</strong>
            </div>
          `,
        )
        .join("")
    : `<div class="workflow-empty">点击“运行完整诊断”后，Agent 会按节点写入执行事件。</div>`;
  const handoff = handoffCopy();
  $("#handoffStatus").textContent = handoff.status;
  $("#handoffSummary").textContent = handoff.summary;
  $("#approveWorkflowBtn").disabled = state.workflowRunning || state.handoffStatus === "idle" || state.handoffStatus === "approved";
  $("#rejectWorkflowBtn").disabled = state.workflowRunning || state.handoffStatus === "idle" || state.handoffStatus === "replan";
}

function renderWorkflowBrief() {
  const diagnosis = activeDiagnosis();
  const summary = state.workspace?.metric_summary || {};
  const runtime = activeRuntime();
  const preset = activeTemplatePreset();
  $("#workflowInput").textContent = runtime.trigger || `${diagnosis.main_issue || "SKU 异常"} 被指标监控触发`;
  $("#workflowInputMeta").textContent =
    preset.inputMeta || `CTR ${signedPct(summary.ctr_change || 0)}，转化 ${signedPct(summary.conversion_change || 0)}，退货 ${pct(summary.latest_refund_rate || 0)}`;
  $("#workflowOutput").textContent = preset.output || "证据链 + 优先级动作 + 报告草稿";
  $("#workflowOutputMeta").textContent = runtime.handoff || "生成后进入运营负责人确认";
}

function renderResultPackage() {
  const diagnosis = activeDiagnosis();
  const evidenceCount = diagnosis.evidence?.length || 0;
  const actionCount = diagnosis.actions?.length || 0;
  $("#resultIssue").textContent = diagnosis.main_issue || "--";
  $("#resultEvidenceCount").textContent = evidenceCount ? `${evidenceCount} 条` : "--";
  $("#resultActionCount").textContent = actionCount ? `${actionCount} 条` : "--";
  if (state.handoffStatus === "approved") {
    $("#resultTitle").textContent = "诊断结果已确认，动作进入本周运营迭代";
    $("#resultStatus").textContent = "已确认";
    $("#resultStatus").className = "result-status approved";
    $("#resultNextStep").textContent = "跟踪下周验证指标";
    $("#resultReviewBtn").textContent = "已确认进入本周迭代";
    $("#resultReviewBtn").disabled = true;
    return;
  }
  if (state.handoffStatus === "replan") {
    $("#resultTitle").textContent = "当前结果已退回 Planner，等待补充约束";
    $("#resultStatus").textContent = "需重规划";
    $("#resultStatus").className = "result-status replan";
    $("#resultNextStep").textContent = "重新规划动作方案";
    $("#resultReviewBtn").textContent = "确认新方案";
    $("#resultReviewBtn").disabled = false;
    return;
  }
  if (state.handoffStatus === "pending") {
    $("#resultTitle").textContent = "Agent 已生成完整诊断结果，等待运营确认";
    $("#resultStatus").textContent = "待确认";
    $("#resultStatus").className = "result-status pending";
    $("#resultNextStep").textContent = "确认进入本周迭代";
    $("#resultReviewBtn").textContent = "确认进入本周迭代";
    $("#resultReviewBtn").disabled = state.workflowRunning;
    return;
  }
  $("#resultTitle").textContent = "等待 Agent 生成诊断结果";
  $("#resultStatus").textContent = "未生成";
  $("#resultStatus").className = "result-status";
  $("#resultNextStep").textContent = "等待运营确认";
  $("#resultReviewBtn").textContent = "确认进入本周迭代";
  $("#resultReviewBtn").disabled = true;
}

function actionStatusText() {
  if (state.handoffStatus === "approved") return "已排期";
  if (state.handoffStatus === "replan") return "重规划";
  return "待执行";
}

function actionStatusClass() {
  if (state.handoffStatus === "approved") return " approved";
  if (state.handoffStatus === "replan") return " replan";
  return "";
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

async function init() {
  if (window.__SELLPILOT_INITIAL_DATA__) {
    state.skus = window.__SELLPILOT_INITIAL_DATA__.skus || [];
    state.currentSku = window.__SELLPILOT_INITIAL_DATA__.currentSku || state.skus[0]?.sku_id;
    state.workspace = window.__SELLPILOT_INITIAL_DATA__.workspace || null;
    renderSkuList();
    if (state.workspace) {
      renderWorkspace();
      return;
    }
  }
  const skuResponse = await getJson("/api/skus");
  state.skus = skuResponse.skus;
  state.currentSku = state.skus[0]?.sku_id;
  renderSkuList();
  await loadWorkspace(state.currentSku);
}

async function loadWorkspace(skuId) {
  if (!skuId) return;
  state.currentSku = skuId;
  if (state.controlsBound) resetWorkflowState(true);
  renderSkuList();
  showToast("正在重新诊断当前 SKU...");
  state.workspace = await getJson(`/api/workspace/${encodeURIComponent(skuId)}`);
  renderWorkspace();
  showToast("诊断已完成");
}

function renderSkuList() {
  const container = $("#skuList");
  const keyword = state.skuFilter.trim().toLowerCase();
  const filtered = state.skus.filter((sku) => {
    if (!keyword) return true;
    return [sku.sku_id, sku.asin, sku.title, sku.category]
      .filter(Boolean)
      .some((item) => String(item).toLowerCase().includes(keyword));
  });
  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state">没有匹配的 SKU</div>`;
    return;
  }
  container.innerHTML = filtered
    .slice(0, 6)
    .map((sku) => {
      const active = sku.sku_id === state.currentSku ? " active" : "";
      return `
        <button class="sku-card${active}" data-sku="${escapeHtml(sku.sku_id)}">
          <div class="sku-thumb">${escapeHtml(sku.sku_id.slice(-2))}</div>
          <div>
            <div class="sku-name">${escapeHtml(sku.title)}</div>
            <div class="sku-asin">${escapeHtml(sku.asin)}</div>
          </div>
          <div class="sku-mini-health">${sku.health}</div>
        </button>
      `;
    })
    .join("");
  container.querySelectorAll(".sku-card").forEach((button) => {
    button.addEventListener("click", () => loadWorkspace(button.dataset.sku));
  });
}

function renderWorkspace() {
  const data = state.workspace;
  const product = data.product;
  const diagnosis = activeDiagnosis();
  const summary = data.metric_summary;
  const runtime = activeRuntime();
  const preset = activeTemplatePreset();

  $("#headerSku").textContent = `${preset.title} · ${product.display_title} (${product.asin})`;
  $("#healthPill").textContent = `健康 ${data.health}`;
  $("#agentStatusText").textContent = runtime?.status_label || "Agent 已完成自主诊断";
  $("#diagnosisCardLabel").textContent = preset.badge || "Agent 主诊断";
  $("#agentMissionTitle").textContent = `${preset.title} · Agent 任务控制台`;
  $("#agentPlanTitle").textContent = `${preset.title} Planner`;
  $("#agentToolsTitle").textContent = `${preset.title} Tool Use`;
  $("#reportPanelTitle").textContent = preset.title === "SKU 诊断（通用版）" ? "报告" : preset.title;
  $("#reportTitle").innerHTML = `${escapeHtml(preset.reportTitle || "诊断结论与建议")} <span>（${escapeHtml(preset.title)}）</span>`;
  $("#mainIssue").textContent = diagnosis.main_issue;
  $("#summaryText").textContent = diagnosis.summary;
  $("#scoreValue").textContent = data.health;
  $("#scoreFill").style.width = `${data.health}%`;
  $("#reportIssue").textContent = diagnosis.main_issue;
  $("#reportSummary").textContent = diagnosis.summary;

  renderMetrics(summary);
  renderAgentRuntime(runtime);
  renderWorkflowBrief();
  renderWorkflowSteps();
  renderWorkflowRunPanel();
  renderResultPackage();
  renderTrace(diagnosis.trace);
  renderEvidence(data);
  renderReport(diagnosis);
  renderTable(data[state.currentTable] || data.weekly_metrics);
  if (!state.templateSwitching) {
    setView(viewFromLocation(), { replace: true });
  }
  renderEvidencePanel();
  bindExport(diagnosis);
  bindControls();
}

function renderAgentRuntime(runtime) {
  runtime = runtime || activeRuntime();
  if (!runtime) return;
  $("#agentMission").innerHTML = [
    ["角色", runtime.role],
    ["任务", runtime.objective],
    ["人审", runtime.handoff],
  ]
    .map(
      ([label, value]) =>
        `<div class="agent-mission-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`,
    )
    .join("");
  $("#agentPlan").innerHTML = runtime.planning
    .map(
      (item) => `
        <div class="agent-plan-step">
          <div class="agent-phase">${escapeHtml(item.phase)}</div>
          <div class="agent-plan-text">${escapeHtml(item.text)}</div>
          <div class="agent-state ${item.state === "review" ? "review" : ""}">${item.state === "review" ? "待审" : "完成"}</div>
        </div>
      `,
    )
    .join("");
  $("#agentTools").innerHTML = runtime.tools
    .map(
      (item) => `
        <div class="agent-tool-chip">
          <b>${escapeHtml(item.name)}</b>
          <span>${escapeHtml(item.detail)}</span>
        </div>
      `,
    )
    .join("");
}

function renderMetrics(summary) {
  const metrics = [
    {
      name: "CTR 点击率",
      value: pct(summary.latest_ctr),
      delta: `${signedPct(summary.ctr_change)} 环比`,
      base: `基准 ${pct(summary.avg_ctr_base)}`,
      klass: metricClass(summary.ctr_change),
    },
    {
      name: "转化率",
      value: pct(summary.latest_conversion_rate),
      delta: `${signedPct(summary.conversion_change)} 环比`,
      base: `基准 ${pct(summary.avg_conversion_base)}`,
      klass: metricClass(summary.conversion_change),
    },
    {
      name: "退货率",
      value: pct(summary.latest_refund_rate),
      delta: `${signedPct(summary.refund_change)} 环比`,
      base: `基准 ${pct(summary.avg_refund_base)}`,
      klass: metricClass(summary.refund_change, false),
    },
    {
      name: "商品评分",
      value: `${Number(summary.latest_rating).toFixed(1)} <span style="font-size:16px;color:#98a2b3;">/ 5</span>`,
      delta: `${Number(summary.rating_change).toFixed(2)} 环比`,
      base: `基准 ${Number(summary.avg_rating_base).toFixed(1)}`,
      klass: metricClass(summary.rating_change),
    },
  ];
  $("#metricsStrip").innerHTML = metrics
    .map(
      (item) => `
        <div class="metric-block">
          <div class="metric-name">${item.name}</div>
          <div class="metric-value">${item.value}</div>
          <div class="metric-delta ${item.klass}">${item.delta}</div>
          <div class="metric-base">${item.base}</div>
        </div>
      `,
    )
    .join("");
}

function renderTrace(trace) {
  trace = trace || activeDiagnosis().trace || [];
  $("#traceList").innerHTML = trace
    .map((item, index) => {
      const [time, tools] = TRACE_META[index] || ["00:10", "Tools: 2"];
      return `
        <div class="trace-row">
          <div class="trace-dot">${index + 1}</div>
          <div class="trace-body">
            <div class="trace-head">
              <div class="trace-step">${escapeHtml(item.step)}</div>
              <div class="trace-ok">成功</div>
              <div class="trace-time">${time}</div>
              <div class="trace-tools">${tools}</div>
            </div>
            <div class="trace-detail">${escapeHtml(item.detail)}</div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderEvidence(data) {
  const metrics = data.weekly_metrics;
  const summary = data.metric_summary;
  const diagnosis = data.diagnosis;
  const clicks = metrics.reduce((sum, row) => sum + Number(row.clicks || 0), 0);
  const impressions = metrics.reduce((sum, row) => sum + Number(row.impressions || 0), 0);
  const orders = metrics.reduce((sum, row) => sum + Number(row.orders || 0), 0);
  const latest = metrics.at(-1);
  const avgCompPrice =
    data.competitors.reduce((sum, row) => sum + Number(row.competitor_price || 0), 0) /
    Math.max(data.competitors.length, 1);
  const priceGap = (Number(data.product.price) - avgCompPrice) / Math.max(avgCompPrice, 1);
  const stats = [
    ["曝光量", impressions.toLocaleString(), "-6.3% 环比", "bad", metrics.map((row) => row.impressions)],
    ["点击量", clicks.toLocaleString(), `${signedPct(summary.ctr_change)} 环比`, "bad", metrics.map((row) => row.clicks)],
    ["CTR", pct(summary.latest_ctr), `${signedPct(summary.ctr_change)} 环比`, "bad", metrics.map((row) => row.ctr)],
    ["加购/订单", orders.toLocaleString(), `${signedPct(summary.conversion_change)} 环比`, metricClass(summary.conversion_change), metrics.map((row) => row.orders)],
    ["转化率", pct(summary.latest_conversion_rate), `${signedPct(summary.conversion_change)} 环比`, metricClass(summary.conversion_change), metrics.map((row) => row.conversion_rate)],
    ["退货率", pct(summary.latest_refund_rate), `${signedPct(summary.refund_change)} 环比`, metricClass(summary.refund_change, false), metrics.map((row) => row.refund_rate)],
    ["价格差", signedPct(priceGap), "较竞品均价", priceGap > 0 ? "bad" : "", []],
    ["广告花费", money(latest.ad_spend), `${signedPct(summary.ad_spend_change)} 环比`, metricClass(summary.ad_spend_change, false), metrics.map((row) => row.ad_spend)],
  ];
  $("#evidenceStats").innerHTML = stats
    .map(
      ([name, value, delta, klass, values]) => `
        <div class="mini-stat">
          <div class="mini-name">${name}</div>
          <div class="mini-value">${value}</div>
          <div class="mini-delta ${klass}">${delta}</div>
          ${values.length ? sparkline(values, klass === "bad") : `<div class="metric-base">本品 ${money(data.product.price)} / 竞品 ${money(avgCompPrice)}</div>`}
        </div>
      `,
    )
    .join("");

  renderEvidencePanel();

  $("#reviewList").innerHTML = data.reviews
    .slice(0, 3)
    .map(
      (item) => `
        <div class="review-item">
          <div class="review-copy">“${escapeHtml(item.review_text)}”</div>
          <div class="review-meta">
            <span>${escapeHtml(item.review_date)} · 美国 · Verified Purchase</span>
            <span class="bad-tag">负面</span>
          </div>
        </div>
      `,
    )
    .join("");

  if (state.currentEvidence !== "metrics") {
    document.querySelectorAll(".evidence-tabs button").forEach((item) => {
      item.classList.toggle("active", item.dataset.evidence === state.currentEvidence);
    });
  }
}

function renderEvidencePanel() {
  const data = state.workspace;
  const diagnosis = data.diagnosis;
  if (state.currentEvidence === "reviews") {
    $("#findingList").innerHTML = data.reviews
      .slice(0, 6)
      .map((item) => `<li><strong>评分 ${item.rating}：</strong>${escapeHtml(item.review_text)}</li>`)
      .join("");
    return;
  }
  if (state.currentEvidence === "competitors") {
    $("#findingList").innerHTML = data.competitors
      .map(
        (item) =>
          `<li><strong>${escapeHtml(item.competitor_id)}：</strong>${escapeHtml(item.competitor_title)}，评分 ${item.competitor_rating}，价格 ${money(item.competitor_price)}</li>`,
      )
      .join("");
    return;
  }
  if (state.currentEvidence === "fields") {
    $("#findingList").innerHTML = [
      ["标题", data.product.title],
      ["类目", data.product.category],
      ["售价", money(data.product.price)],
      ["关键词", data.product.target_keywords],
      ["Bullet Points", data.product.bullet_points],
    ]
      .map(([key, value]) => `<li><strong>${key}：</strong>${escapeHtml(value)}</li>`)
      .join("");
    return;
  }
  $("#findingList").innerHTML = diagnosis.evidence
    .map((item) => `<li><strong>${sourceName(item.source)}：</strong>${escapeHtml(item.value)}</li>`)
    .join("");
}

function renderReport(diagnosis) {
  $("#evidenceCount").textContent = diagnosis.evidence.length;
  $("#actionCount").textContent = diagnosis.actions.length;
  $("#reasonFlow").innerHTML = diagnosis.evidence
    .slice(0, 4)
    .map(
      (item) => `
        <div class="reason-node">
          <div class="reason-name">${sourceName(item.source)}</div>
          <div class="reason-value">${escapeHtml(item.value)}</div>
        </div>
      `,
    )
    .join("");
  $("#actionList").innerHTML = diagnosis.actions
    .map((item) => {
      const p1 = item.priority.toUpperCase() === "P1" ? " p1" : "";
      return `
        <div class="action-row">
          <div class="priority${p1}">${escapeHtml(item.priority)}</div>
          <div class="action-copy">${escapeHtml(item.text)}</div>
          <div class="pending${actionStatusClass()}">${actionStatusText()}</div>
        </div>
      `;
    })
    .join("");
}

function renderTable(rows) {
  if (!rows?.length) {
    $("#dataPreview").innerHTML = "";
    return;
  }
  const columns = Object.keys(rows[0]);
  $("#dataPreview").innerHTML = `
    <table>
      <thead><tr>${columns.map((col) => `<th>${escapeHtml(col)}</th>`).join("")}</tr></thead>
      <tbody>
        ${rows
          .map(
            (row) =>
              `<tr>${columns.map((col) => `<td>${escapeHtml(row[col])}</td>`).join("")}</tr>`,
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function setView(view, options = {}) {
  const nextView = ["report", "trace", "data"].includes(view) ? view : "report";
  document.querySelectorAll(".tab").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === nextView);
  });
  document.querySelectorAll(".main-view").forEach((panel) => {
    const active = panel.dataset.viewPanel === nextView;
    panel.classList.toggle("is-active", active);
    panel.classList.toggle("is-hidden", !active);
  });
  const mainPanel = $("#mainPanel");
  mainPanel?.setAttribute("data-active-view", nextView);
  if (!options.replace && window.location.hash !== `#${nextView}`) {
    history.replaceState(null, "", `#${nextView}`);
  }
  if (options.focus) {
    $(".main")?.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function setEvidence(type) {
  state.currentEvidence = type || "metrics";
  document.querySelectorAll(".evidence-tabs button").forEach((item) => {
    item.classList.toggle("active", item.dataset.evidence === state.currentEvidence);
  });
  renderEvidencePanel();
}

function setTable(table) {
  state.currentTable = table || "weekly_metrics";
  document.querySelectorAll(".data-tabs button").forEach((item) => {
    item.classList.toggle("active", item.dataset.table === state.currentTable);
  });
  renderTable(state.workspace[state.currentTable] || state.workspace.weekly_metrics);
}

function setTemplate(template, button) {
  state.currentTemplate = template;
  document.querySelectorAll("[data-template]").forEach((item) => item.classList.remove("active"));
  button?.classList.add("active");
  const preset = activeTemplatePreset();
  state.templateSwitching = true;
  state.workflowRunning = false;
  state.workflowStep = -1;
  state.workflowLogs = [];
  state.workflowSeconds = 0;
  state.handoffStatus = "idle";
  state.currentEvidence = preset.evidence || "metrics";
  state.currentTable = preset.table || "weekly_metrics";
  clearWorkflowHighlights();
  renderWorkspace();
  setEvidence(state.currentEvidence);
  setTable(state.currentTable);
  setView(preset.view || "report", { focus: true });
  state.templateSwitching = false;
  showToast(`已套用场景模板：${template}`);
}

function updateFooterMeta() {
  const versionMeta = document.querySelector(".footer-meta span:first-child");
  if (!versionMeta) return;
  const saved = state.draftSavedAt ? ` · 已保存 ${state.draftSavedAt}` : "";
  versionMeta.textContent = `报告版本　v${state.reportVersion}.0（${state.dateRange.end} 14:32）${saved}`;
}

function toggleDatePopover() {
  const popover = $("#datePopover");
  $("#moreMenu").classList.add("is-hidden");
  popover.classList.toggle("is-hidden");
  $("#startDate").value = state.dateRange.start;
  $("#endDate").value = state.dateRange.end;
}

function applyDateRange() {
  const start = $("#startDate").value;
  const end = $("#endDate").value;
  if (!start || !end) {
    showToast("请选择完整的开始和结束日期");
    return;
  }
  if (new Date(start) > new Date(end)) {
    showToast("开始日期不能晚于结束日期");
    return;
  }
  state.dateRange = { start, end };
  $("#dateBtn").textContent = `${start} ~ ${end}　▣`;
  $("#datePopover").classList.add("is-hidden");
  updateFooterMeta();
  showToast("诊断时间范围已更新");
}

function toggleMoreMenu() {
  const menu = $("#moreMenu");
  $("#datePopover").classList.add("is-hidden");
  menu.classList.toggle("is-hidden");
}

function copyText(text, successMessage) {
  const fallback = () => {
    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast(successMessage),
      () => {
        fallback();
        showToast(successMessage);
      },
    );
    return;
  }
  fallback();
  showToast(successMessage);
}

function handleMenuAction(action) {
  $("#moreMenu").classList.add("is-hidden");
  if (action === "刷新数据源") {
    showToast("数据源已刷新，指标与证据链同步完成");
    setTable(state.currentTable);
    return;
  }
  if (action === "复制报告链接") {
    copyText(window.location.href, "报告链接已复制");
    return;
  }
  if (action === "查看运行上下文") {
    openDrawer("Agent 运行上下文");
  }
}

function drawerCard(title, body) {
  return `<section class="drawer-card"><strong>${escapeHtml(title)}</strong>${body}</section>`;
}

function keyValueRows(rows) {
  return `<div class="drawer-kv">${rows
    .map(([key, value]) => `<div><span>${escapeHtml(key)}</span><b>${escapeHtml(value)}</b></div>`)
    .join("")}</div>`;
}

function traceDrawerHtml() {
  const diagnosis = activeDiagnosis();
  return diagnosis.trace
    .map((item, index) => {
      const [time, tools] = TRACE_META[index] || ["00:10", "Tools: 2"];
      return drawerCard(
        `${index + 1}. ${item.step}`,
        `<p>${escapeHtml(item.detail)}</p>${keyValueRows([
          ["状态", "成功"],
          ["耗时", time],
          ["工具调用", tools.replace("Tools: ", "")],
          ["输出", index === diagnosis.trace.length - 1 ? "生成报告草稿与动作列表" : "写入上下文记忆"],
        ])}`,
      );
    })
    .join("");
}

function allEvidenceHtml() {
  const data = state.workspace;
  const diagnosis = activeDiagnosis();
  const evidence = diagnosis.evidence
    .map((item) => `<li><b>${sourceName(item.source)}</b>：${escapeHtml(item.value)}</li>`)
    .join("");
  const metricRows = data.weekly_metrics
    .slice(-4)
    .map(
      (row) =>
        `<li>${escapeHtml(row.week)}：CTR ${pct(row.ctr)}，转化率 ${pct(row.conversion_rate)}，退货率 ${pct(row.refund_rate)}</li>`,
    )
    .join("");
  const competitors = data.competitors
    .map(
      (row) =>
        `<li>${escapeHtml(row.competitor_id)}：${money(row.competitor_price)} / 评分 ${row.competitor_rating} / ${escapeHtml(row.competitor_title)}</li>`,
    )
    .join("");
  return [
    drawerCard("核心证据", `<ul>${evidence}</ul>`),
    drawerCard("近 4 周指标", `<ul>${metricRows}</ul>`),
    drawerCard("竞品参照", `<ul>${competitors}</ul>`),
  ].join("");
}

function reviewsDrawerHtml() {
  return state.workspace.reviews
    .map(
      (item) =>
        drawerCard(
          `${item.review_date} · 评分 ${item.rating}`,
          `<p>${escapeHtml(item.review_text)}</p>${keyValueRows([
            ["情绪", "负面"],
            ["渠道", "Amazon Review"],
            ["购买状态", "Verified Purchase"],
          ])}`,
        ),
    )
    .join("");
}

function actionsDrawerHtml() {
  return activeDiagnosis().actions
    .map(
      (item, index) =>
        drawerCard(
          `${item.priority.toUpperCase()} · 动作 ${index + 1}`,
          `<p>${escapeHtml(item.text)}</p>
          <button class="drawer-action" data-drawer-action="安排动作" data-action-index="${index}">安排到本周迭代</button>`,
        ),
    )
    .join("");
}

function agentRuntimeDrawerHtml() {
  const runtime = activeRuntime();
  if (!runtime) return drawerCard("Agent 运行上下文", "<p>暂无运行上下文。</p>");
  const signals = runtime.signals
    .map((item) => `<li><b>${escapeHtml(item.name)}</b>：${escapeHtml(item.value)}</li>`)
    .join("");
  const plan = runtime.planning
    .map(
      (item, index) =>
        `<div class="chain-row"><span>${index + 1}</span><div><b>${escapeHtml(item.phase)}</b><p>${escapeHtml(item.text)}</p></div></div>`,
    )
    .join("");
  const tools = runtime.tools
    .map((item) => `<li><b>${escapeHtml(item.name)}</b>：${escapeHtml(item.detail)}</li>`)
    .join("");
  const memory = runtime.memory.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  const guardrails = runtime.guardrails.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  return [
    drawerCard(
      "Agent 身份与目标",
      `${keyValueRows([
        ["角色", runtime.role],
        ["状态", runtime.status_label],
        ["模型", runtime.model],
        ["置信度", `${runtime.confidence}%`],
        ["耗时", runtime.latency],
        ["Tokens", Number(runtime.tokens).toLocaleString()],
      ])}<p>${escapeHtml(runtime.objective)}</p>`,
    ),
    drawerCard("自主规划 Planner", `<div class="chain-list">${plan}</div>`),
    drawerCard("工具调用 Tool Use", `<ul>${tools}</ul>`),
    drawerCard("记忆 Memory", `<ul>${memory}</ul>`),
    drawerCard("安全护栏 Guardrails", `<ul>${guardrails}</ul>`),
    drawerCard("触发信号", `<ul>${signals}</ul><p>${escapeHtml(runtime.handoff)}</p>`),
  ].join("");
}

function evidenceChainHtml() {
  const diagnosis = activeDiagnosis();
  const chain = diagnosis.evidence
    .map(
      (item, index) =>
        `<div class="chain-row"><span>${index + 1}</span><div><b>${sourceName(item.source)}</b><p>${escapeHtml(item.value)}</p></div></div>`,
    )
    .join("");
  return drawerCard("因果链路", `<div class="chain-list">${chain}</div>`) + drawerCard("最终判断", `<p>${escapeHtml(diagnosis.summary)}</p>`);
}

function reportsDrawerHtml() {
  const sku = currentSkuCard();
  return [
    drawerCard(
      "当前报告",
      `${keyValueRows([
        ["SKU", sku.sku_id || state.currentSku],
        ["模板", state.currentTemplate],
        ["版本", `v${state.reportVersion}.0`],
        ["状态", state.draftSavedAt ? "草稿已保存" : "待保存"],
      ])}<button class="drawer-action" data-drawer-action="打开当前报告">打开当前报告</button>`,
    ),
    drawerCard(
      "最近生成",
      `<ul>
        <li>${escapeHtml(sku.title || "当前 SKU")} · ${state.dateRange.end}</li>
        <li>广告效果复盘 · 2026-04-12</li>
        <li>差评归因分析 · 2026-04-08</li>
      </ul>`,
    ),
  ].join("");
}

function dataSourceDrawerHtml() {
  const data = state.workspace;
  return [
    drawerCard(
      "已接入数据源",
      `${keyValueRows([
        ["经营指标", `${data.weekly_metrics.length} 行`],
        ["评论片段", `${data.reviews.length} 条负面评论`],
        ["竞品 Listing", `${data.competitors.length} 个竞品`],
        ["订单记录", `${data.orders.length} 行预览`],
      ])}<button class="drawer-action" data-drawer-action="刷新数据源">刷新数据源</button>`,
    ),
    drawerCard("同步策略", "<p>每日 09:00 自动同步，诊断前会拉取最近 90 天经营指标、评论和竞品快照。</p>"),
  ].join("");
}

function integrationsDrawerHtml() {
  return [
    drawerCard(
      "Amazon SP-API",
      `${keyValueRows([
        ["状态", "已连接"],
        ["权限", "Orders / Listings / Reports"],
        ["最近校验", "2026-04-16 14:20"],
      ])}<button class="drawer-action" data-drawer-action="测试凭证">测试连接</button>`,
    ),
    drawerCard(
      "广告与 ERP",
      `${keyValueRows([
        ["Amazon Ads", "待配置"],
        ["ERP CSV", "已启用"],
        ["Webhook", "未启用"],
      ])}<button class="drawer-action" data-drawer-action="配置集成">配置集成</button>`,
    ),
  ].join("");
}

function teamDrawerHtml() {
  return [
    drawerCard(
      "成员权限",
      `${keyValueRows([
        ["运营负责人", "可编辑 / 可导出"],
        ["投放同学", "可查看 Trace"],
        ["老板视图", "仅查看结论"],
      ])}<button class="drawer-action" data-drawer-action="邀请成员">邀请成员</button>`,
    ),
    drawerCard("审批流", "<p>P0/P1 动作需要运营负责人确认后进入本周迭代列表，避免 Agent 建议直接覆盖业务决策。</p>"),
  ].join("");
}

function settingsDrawerHtml() {
  return [
    drawerCard(
      "诊断设置",
      `${keyValueRows([
        ["模型", "DeepSeek V4 Flash"],
        ["语言", "中文"],
        ["证据阈值", "至少 3 条"],
        ["执行边界", "人审后进入迭代"],
      ])}<button class="drawer-action" data-drawer-action="保存设置">保存设置</button>`,
    ),
    drawerCard("风险控制", "<p>Agent 只生成建议和证据链，不自动改价、改 Listing 或调整广告预算。</p>"),
  ].join("");
}

function drawerContent(type) {
  const sku = currentSkuCard();
  const titleMap = {
    "Agent 运行上下文": ["Agent 运行上下文", "目标、规划、工具、记忆、护栏与人审交接"],
    "查看详细 Trace": ["详细 Trace", "模型推理、工具调用和中间输出"],
    "全部证据": ["全部证据", "指标、评论、竞品和商品字段"],
    "查看更多评论": ["负面评论片段", "用于差评归因与 Listing 优化"],
    "查看完整证据链": ["完整证据链", "从经营异常到诊断结论的因果路径"],
    "查看全部动作": ["全部优化动作", "按优先级安排到运营迭代"],
    "我的报告": ["我的报告", `${sku.title || "当前 SKU"} 的历史诊断`],
    "数据源管理": ["数据源管理", "诊断输入数据与同步状态"],
    "集成与凭证": ["集成与凭证", "外部平台连接状态"],
    "团队与权限": ["团队与权限", "报告协作与审批边界"],
    "设置": ["设置", "Agent 诊断参数与风险控制"],
  };
  const bodyMap = {
    "Agent 运行上下文": agentRuntimeDrawerHtml,
    "查看详细 Trace": traceDrawerHtml,
    "全部证据": allEvidenceHtml,
    "查看更多评论": reviewsDrawerHtml,
    "查看完整证据链": evidenceChainHtml,
    "查看全部动作": actionsDrawerHtml,
    "我的报告": reportsDrawerHtml,
    "数据源管理": dataSourceDrawerHtml,
    "集成与凭证": integrationsDrawerHtml,
    "团队与权限": teamDrawerHtml,
    "设置": settingsDrawerHtml,
  };
  const [title, subtitle] = titleMap[type] || ["详情", "当前 SKU 诊断上下文"];
  return {
    title,
    subtitle,
    html: bodyMap[type] ? bodyMap[type]() : drawerCard("暂无内容", "<p>当前入口已接入，等待更多业务数据。</p>"),
  };
}

function openDrawer(type) {
  const content = drawerContent(type);
  $("#drawerTitle").textContent = content.title;
  $("#drawerSubtitle").textContent = content.subtitle;
  $("#drawerBody").innerHTML = content.html;
  $("#drawerMask").classList.remove("is-hidden");
  $("#drawer").classList.remove("is-hidden");
}

function closeDrawer() {
  $("#drawerMask").classList.add("is-hidden");
  $("#drawer").classList.add("is-hidden");
}

function handleDrawerAction(action, target) {
  if (action === "安排动作") {
    target.textContent = "已安排";
    target.disabled = true;
    showToast("动作已加入本周运营迭代");
    return;
  }
  if (action === "打开当前报告") {
    closeDrawer();
    setView("report");
    showToast("已定位到当前报告");
    return;
  }
  if (action === "刷新数据源") {
    showToast("数据源刷新完成");
    return;
  }
  if (action === "测试凭证") {
    showToast("凭证测试通过");
    return;
  }
  if (action === "配置集成") {
    showToast("已打开集成配置草稿");
    return;
  }
  if (action === "邀请成员") {
    showToast("邀请链接已生成");
    return;
  }
  if (action === "保存设置") {
    showToast("设置已保存");
  }
}

function saveDraft() {
  state.draftSavedAt = formatDateTime();
  updateFooterMeta();
  showToast("草稿已保存");
}

function createNewVersion() {
  state.reportVersion += 1;
  state.draftSavedAt = formatDateTime();
  updateFooterMeta();
  showToast(`已生成 v${state.reportVersion}.0 报告版本`);
}

function renderWorkflowSteps() {
  const container = $("#workflowSteps");
  if (!container) return;
  const steps = activeWorkflowSteps();
  container.innerHTML = steps.map((step, index) => {
    const klass = index < state.workflowStep ? "done" : index === state.workflowStep ? "active" : "";
    const status = index < state.workflowStep ? "完成" : index === state.workflowStep ? "运行中" : "等待";
    return `
      <div class="workflow-step ${klass}">
        <div class="workflow-step-head">
          <div class="workflow-step-name">${index + 1}. ${escapeHtml(step.name)}</div>
          <div class="workflow-step-status">${status}</div>
        </div>
        <div class="workflow-step-copy">${escapeHtml(step.copy)}</div>
      </div>
    `;
  }).join("");
}

function addWorkflowLog(index) {
  const steps = activeWorkflowSteps();
  const event = workflowEvents()[index] || {
    time: workflowElapsed(index),
    node: steps[index]?.name || "agent",
    event: steps[index]?.copy || "执行 Agent 节点",
    output: index === steps.length - 1 ? "等待人审" : "完成",
  };
  state.workflowLogs = [...state.workflowLogs.filter((item) => item.node !== event.node), event];
  state.workflowSeconds = index + 1;
}

async function activateWorkflowStep(index) {
  state.workflowStep = index;
  const step = activeWorkflowSteps()[index];
  $("#workflowSection").classList.remove("is-hidden");
  $("#workflowState").textContent = `运行中：${step.name}`;
  $("#workflowState").className = "workflow-state running";
  $("#workflowSubtitle").textContent = step.copy;
  $("#agentStatusText").textContent = `Agent 正在执行：${step.name}`;
  addWorkflowLog(index);
  renderWorkflowSteps();
  renderWorkflowRunPanel();
  renderResultPackage();
  clearWorkflowHighlights();
  if (step.action) {
    await step.action();
  } else {
    closeDrawer();
    setView(step.view || "report");
    if (step.evidence) setEvidence(step.evidence);
  }
  (step.highlight || ["#reportSection"]).forEach((selector, indexInStep) => {
    document.querySelectorAll(selector).forEach((item) => {
      item.classList.add(indexInStep === 0 ? "workflow-highlight" : "workflow-highlight-soft");
    });
  });
}

async function runFullWorkflow() {
  if (state.workflowRunning) return;
  setView("report", { focus: true });
  const steps = activeWorkflowSteps();
  resetWorkflowState(false);
  state.workflowRunning = true;
  state.handoffStatus = "pending";
  $("#runWorkflowBtn").textContent = "Agent 运行中...";
  $("#runWorkflowBtn").disabled = true;
  $("#workflowStartBtn").textContent = "Agent 运行中...";
  $("#workflowStartBtn").disabled = true;
  $("#agentStatusDot").classList.add("running");
  showToast("Agent 开始端到端诊断");
  closeFloatingPanels();
  $("#workflowSection").scrollIntoView({ behavior: "smooth", block: "start" });
  for (let index = 0; index < steps.length; index += 1) {
    await activateWorkflowStep(index);
    await new Promise((resolve) => setTimeout(resolve, index === 5 ? 850 : 650));
  }
  state.workflowStep = steps.length;
  renderWorkflowSteps();
  renderWorkflowRunPanel();
  $("#workflowState").textContent = "诊断完成，等待人工确认";
  $("#workflowState").className = "workflow-state done";
  $("#workflowSubtitle").textContent = "Agent 已完成诊断、证据归因、报告生成和人审交接";
  $("#agentStatusText").textContent = "Agent 已完成诊断，等待人审确认";
  $("#agentStatusDot").classList.remove("running");
  setView("report");
  clearWorkflowHighlights();
  document.querySelectorAll("#reportSection, .diagnosis-card").forEach((item) => {
    item.classList.add("workflow-highlight-soft");
  });
  $("#resultPackage").classList.remove("is-hidden");
  renderReport(activeDiagnosis());
  $("#runWorkflowBtn").textContent = "重新运行诊断";
  $("#runWorkflowBtn").disabled = false;
  $("#workflowStartBtn").textContent = "重新运行 Agent";
  $("#workflowStartBtn").disabled = false;
  state.workflowRunning = false;
  renderWorkflowRunPanel();
  renderResultPackage();
  showToast("完整诊断流程已跑通");
}

function approveWorkflow() {
  if (state.workflowRunning || state.handoffStatus === "idle") return;
  state.handoffStatus = "approved";
  $("#workflowState").textContent = "已确认进入本周迭代";
  $("#workflowState").className = "workflow-state done";
  $("#workflowSubtitle").textContent = "运营负责人已确认动作，系统将跟踪下周验证指标";
  $("#agentStatusText").textContent = "Agent 已完成交接，动作进入迭代";
  renderWorkflowRunPanel();
  $("#resultPackage").classList.remove("is-hidden");
  renderResultPackage();
  renderReport(activeDiagnosis());
  saveDraft();
  showToast("已确认进入本周运营迭代");
}

function rejectWorkflow() {
  if (state.workflowRunning || state.handoffStatus === "idle") return;
  state.handoffStatus = "replan";
  state.workflowStep = 1;
  $("#workflowState").textContent = "已驳回，回到 Planner";
  $("#workflowState").className = "workflow-state running";
  $("#workflowSubtitle").textContent = "已补充人工约束，Agent 将重新规划动作方案";
  $("#agentStatusText").textContent = "Agent 正在等待补充约束重新规划";
  clearWorkflowHighlights();
  document.querySelectorAll(".agent-plan-card, .agent-command-card").forEach((item) => {
    item.classList.add("workflow-highlight-soft");
  });
  renderWorkflowSteps();
  renderWorkflowRunPanel();
  $("#resultPackage").classList.remove("is-hidden");
  renderResultPackage();
  renderReport(activeDiagnosis());
  showToast("已驳回当前动作，回到 Planner 节点");
}

function bindControls() {
  if (state.controlsBound) return;
  state.controlsBound = true;

  $("#skuSearch").addEventListener("input", (event) => {
    state.skuFilter = event.target.value;
    renderSkuList();
  });

  document.body.addEventListener("click", (event) => {
    const target = event.target;
    const tab = target.closest(".tab");
    const evidenceTab = target.closest(".evidence-tabs button");
    const dataTab = target.closest(".data-tabs button");
    const template = target.closest("[data-template]");
    const drawerTrigger = target.closest("[data-drawer]");
    const drawerAction = target.closest("[data-drawer-action]");
    const menuAction = target.closest("[data-menu]");

    if (tab) {
      setView(tab.dataset.view, { focus: true });
      return;
    }
    if (evidenceTab) {
      setEvidence(evidenceTab.dataset.evidence);
      return;
    }
    if (dataTab) {
      setTable(dataTab.dataset.table);
      return;
    }
    if (template) {
      setTemplate(template.dataset.template, template);
      return;
    }
    if (drawerTrigger) {
      openDrawer(drawerTrigger.dataset.drawer);
      return;
    }
    if (drawerAction) {
      handleDrawerAction(drawerAction.dataset.drawerAction, drawerAction);
      return;
    }
    if (menuAction) {
      handleMenuAction(menuAction.dataset.menu);
      return;
    }
    if (target.closest("#dateBtn")) {
      toggleDatePopover();
      return;
    }
    if (target.closest("#applyDateBtn")) {
      applyDateRange();
      return;
    }
    if (target.closest("#moreBtn")) {
      toggleMoreMenu();
      return;
    }
    if (target.closest("#runWorkflowBtn")) {
      runFullWorkflow();
      return;
    }
    if (target.closest("#workflowStartBtn")) {
      runFullWorkflow();
      return;
    }
    if (target.closest("#approveWorkflowBtn")) {
      approveWorkflow();
      return;
    }
    if (target.closest("#resultReviewBtn")) {
      approveWorkflow();
      return;
    }
    if (target.closest("#resultEvidenceBtn")) {
      setEvidence("reviews");
      setView("trace", { focus: true });
      showToast("已切换到 Trace 证据链");
      return;
    }
    if (target.closest("#resultRuntimeBtn")) {
      openDrawer("Agent 运行上下文");
      return;
    }
    if (target.closest("#rejectWorkflowBtn")) {
      rejectWorkflow();
      return;
    }
    if (target.closest("#runtimeInlineBtn")) {
      openDrawer("Agent 运行上下文");
      return;
    }
    if (target.closest("#rerunBtn")) {
      loadWorkspace(state.currentSku);
      return;
    }
    if (target.closest("#shareBtn")) {
      copyText(window.location.href, "报告链接已复制");
      return;
    }
    if (target.closest("#agentRuntimeBtn")) {
      openDrawer("Agent 运行上下文");
      return;
    }
    if (target.closest("#traceDetailLink")) {
      openDrawer("查看详细 Trace");
      return;
    }
    if (target.closest("#allEvidenceBtn")) {
      openDrawer("全部证据");
      return;
    }
    if (target.closest("#moreReviewsLink")) {
      openDrawer("查看更多评论");
      return;
    }
    if (target.closest("#fullEvidenceLink")) {
      openDrawer("查看完整证据链");
      return;
    }
    if (target.closest("#allActionsLink")) {
      openDrawer("查看全部动作");
      return;
    }
    if (target.closest("#saveDraftBtn")) {
      saveDraft();
      return;
    }
    if (target.closest("#newVersionBtn")) {
      createNewVersion();
      return;
    }
    if (target.closest("#drawerClose") || target.closest("#drawerMask")) {
      closeDrawer();
      return;
    }
    if (!target.closest("#datePopover") && !target.closest("#moreMenu")) {
      closeFloatingPanels();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeFloatingPanels();
      closeDrawer();
    }
  });

  window.addEventListener("hashchange", () => {
    if (state.templateSwitching) return;
    setView(viewFromLocation(), { focus: true, replace: true });
  });
}

function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.remove(), 1800);
}

function bindExport(diagnosis) {
  const doExport = () => {
    const blob = new Blob([diagnosis.report_markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${diagnosis.sku_id}-diagnosis.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("报告已导出为 Markdown 文件");
  };
  $("#exportTop").onclick = doExport;
  $("#exportBottom").onclick = doExport;
}

init().catch((error) => {
  document.body.innerHTML = `<div class="loading">加载失败：${escapeHtml(error.message)}</div>`;
});
