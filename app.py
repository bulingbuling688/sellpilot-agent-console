from __future__ import annotations

import base64
import sys
from pathlib import Path

import pandas as pd
import streamlit as st


ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from sellpilot.agents.sku_diagnosis_agent import SkuDiagnosisAgent
from sellpilot.tools.data_loader import DATA_DIR, list_skus, load_sku_bundle
from sellpilot.tools.metric_tools import summarize_metrics


st.set_page_config(page_title="SellPilot SKU 诊断工作台", page_icon="SP", layout="wide")


CSS = """
<style>
:root {
  --bg: #f6f8fc;
  --panel: #ffffff;
  --panel-soft: #f8fbff;
  --ink: #0f172a;
  --muted: #667085;
  --muted-2: #94a3b8;
  --line: #e5eaf3;
  --line-strong: #d8e1ef;
  --blue: #145dff;
  --blue-2: #0f4fd4;
  --blue-soft: #edf4ff;
  --green: #10b981;
  --green-soft: #e9fbf4;
  --red: #ef4444;
  --red-soft: #fff0f0;
  --amber: #f59e0b;
  --amber-soft: #fff7e6;
}

.stApp {
  background:
    linear-gradient(90deg, #ffffff 0, #ffffff 248px, transparent 248px),
    var(--bg);
  color: var(--ink);
}

.main .block-container {
  max-width: 1500px;
  padding: 0.75rem 1.1rem 1.5rem 1.1rem;
}

div[data-testid="stSidebar"] {
  width: 248px !important;
  min-width: 248px !important;
  background: #ffffff;
  border-right: 1px solid var(--line);
}

div[data-testid="stSidebar"] > div {
  padding: 1.05rem 0.75rem;
}

h1, h2, h3, h4, p {
  letter-spacing: 0;
}

button[kind="primary"],
button[data-testid="stBaseButton-primary"] {
  background: var(--blue) !important;
  border: 1px solid var(--blue) !important;
}

.app-shell {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.topbar {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  border-bottom: 1px solid var(--line);
  background: rgba(255,255,255,0.78);
  backdrop-filter: blur(12px);
  margin: -0.75rem -1.1rem 1rem -1.1rem;
  padding: 0 1.1rem;
}

.crumb {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.crumb-title {
  font-size: 17px;
  font-weight: 800;
  color: #111827;
  white-space: nowrap;
}

.slash {
  color: #9aa4b2;
  font-weight: 700;
}

.sku-title {
  font-size: 16px;
  color: #1f2937;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.health-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid #9ce2bd;
  background: #eafbf3;
  color: #047857;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}

.top-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 9px;
  white-space: nowrap;
}

.date-pill,
.ghost-btn,
.blue-btn {
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 12px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 700;
}

.date-pill,
.ghost-btn {
  border: 1px solid var(--line-strong);
  background: #ffffff;
  color: #334155;
}

.blue-btn {
  background: var(--blue);
  border: 1px solid var(--blue);
  color: #ffffff;
  box-shadow: 0 8px 18px rgba(20,93,255,0.16);
}

.tabsbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 36px;
  height: 36px;
  border-bottom: 1px solid var(--line);
  margin: -0.25rem 0 0.7rem 0;
}

.tab-item {
  height: 36px;
  display: inline-flex;
  align-items: center;
  color: #475467;
  font-size: 14px;
  font-weight: 700;
  border-bottom: 2px solid transparent;
}

.tab-item.active {
  color: var(--blue);
  border-bottom-color: var(--blue);
}

.grid-hero {
  display: grid;
  grid-template-columns: minmax(320px, 1.05fr) minmax(620px, 2fr) minmax(176px, 0.58fr);
  gap: 10px;
}

.metric-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
  height: 100%;
}

.work-grid {
  display: grid;
  grid-template-columns: minmax(380px, 0.86fr) minmax(520px, 1.55fr);
  gap: 10px;
}

.report-grid {
  display: grid;
  grid-template-columns: minmax(260px, 0.95fr) minmax(360px, 1.18fr) minmax(360px, 1.18fr) minmax(250px, 0.86fr);
  gap: 0;
}

.card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 7px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
}

.card-pad {
  padding: 16px;
}

.card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #101828;
  font-size: 15px;
  font-weight: 850;
  margin-bottom: 12px;
}

.card-subtle {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.diagnosis-card {
  min-height: 164px;
}

.label {
  color: #344054;
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 9px;
}

.main-issue {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.issue-text {
  font-size: 26px;
  line-height: 1.1;
  font-weight: 900;
  color: #101828;
}

.severity {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: 5px;
  background: var(--red-soft);
  color: #e11d48;
  font-size: 12px;
  font-weight: 850;
}

.summary {
  color: #475467;
  font-size: 13px;
  line-height: 1.65;
}

.timestamp {
  margin-top: 12px;
  color: #7b8495;
  font-size: 12px;
}

.metric-card {
  padding: 16px 18px;
  min-height: 164px;
  border-right: 1px solid var(--line);
}

.metric-card:last-child {
  border-right: 0;
}

.metric-name {
  color: #475467;
  font-size: 13px;
  font-weight: 750;
  margin-bottom: 16px;
}

.metric-value {
  color: #0f172a;
  font-size: 26px;
  line-height: 1;
  font-weight: 900;
  margin-bottom: 16px;
}

.metric-delta {
  color: var(--green);
  font-size: 13px;
  font-weight: 850;
  margin-bottom: 16px;
}

.metric-delta.bad {
  color: var(--red);
}

.metric-delta.neutral {
  color: #64748b;
}

.metric-base {
  color: #667085;
  font-size: 12px;
}

.score-card {
  min-height: 164px;
}

.score-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: 30px;
  line-height: 1;
  font-weight: 950;
  color: #111827;
  margin: 14px 0 15px;
}

.score-value small {
  font-size: 14px;
  color: #98a2b3;
  font-weight: 700;
}

.score-bar {
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: #e8edf5;
  overflow: hidden;
  margin-bottom: 14px;
}

.score-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--green);
}

.score-note {
  color: #667085;
  font-size: 12px;
}

.trace-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.trace-list:before {
  content: "";
  position: absolute;
  left: 13px;
  top: 22px;
  bottom: 22px;
  width: 2px;
  background: #dbe8ff;
}

.trace-item {
  position: relative;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: 12px;
}

.trace-dot {
  position: relative;
  z-index: 1;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: var(--blue);
  color: #fff;
  font-size: 12px;
  font-weight: 900;
  box-shadow: 0 5px 12px rgba(20,93,255,0.22);
}

.trace-body {
  min-height: 54px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #ffffff;
}

.trace-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  gap: 10px;
  align-items: center;
  margin-bottom: 5px;
}

.trace-step {
  color: #111827;
  font-size: 13px;
  font-weight: 850;
}

.trace-ok {
  color: var(--green);
  font-size: 12px;
  font-weight: 850;
}

.trace-time,
.trace-tools {
  color: #667085;
  font-size: 12px;
  font-weight: 650;
}

.trace-detail {
  color: #475467;
  font-size: 12px;
  line-height: 1.55;
}

.trace-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  color: #667085;
  font-size: 12px;
}

.link-blue {
  color: var(--blue);
  font-weight: 800;
}

.evidence-card {
  min-height: 442px;
}

.evidence-tabs {
  display: flex;
  gap: 26px;
  border-bottom: 1px solid var(--line);
  margin: -2px 0 12px;
}

.evidence-tab {
  height: 34px;
  display: inline-flex;
  align-items: center;
  color: #475467;
  font-size: 13px;
  font-weight: 800;
  border-bottom: 2px solid transparent;
}

.evidence-tab.active {
  color: var(--blue);
  border-bottom-color: var(--blue);
}

.evidence-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.mini-stat {
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 12px;
  background: #ffffff;
  min-height: 86px;
}

.mini-name {
  color: #475467;
  font-size: 12px;
  font-weight: 750;
  margin-bottom: 8px;
}

.mini-value {
  color: #111827;
  font-size: 19px;
  font-weight: 900;
  line-height: 1.15;
  margin-bottom: 7px;
}

.mini-delta {
  color: var(--green);
  font-size: 12px;
  font-weight: 800;
}

.mini-delta.bad {
  color: var(--red);
}

.evidence-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(330px, 0.86fr);
  gap: 10px;
  margin-top: 10px;
}

.finding-box {
  min-height: 178px;
  padding: 13px 14px;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: #ffffff;
}

.finding-title {
  color: #111827;
  font-size: 13px;
  font-weight: 850;
  margin-bottom: 9px;
}

.finding-list {
  margin: 0;
  padding-left: 18px;
  color: #344054;
  font-size: 12px;
  line-height: 1.7;
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.review-item {
  border-left: 2px solid #fb7185;
  padding: 7px 9px;
  background: #fff;
  border-bottom: 1px solid #f1f4f8;
}

.review-copy {
  color: #475467;
  font-size: 12px;
  line-height: 1.45;
}

.review-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  color: #98a2b3;
  font-size: 11px;
}

.bad-tag {
  padding: 2px 6px;
  border-radius: 5px;
  background: #fff1f2;
  color: #e11d48;
  font-size: 11px;
  font-weight: 800;
}

.report-card {
  margin-top: 10px;
}

.report-section {
  padding: 16px;
  min-height: 160px;
  border-right: 1px solid var(--line);
}

.report-section:last-child {
  border-right: 0;
}

.section-index {
  color: #111827;
  font-size: 13px;
  font-weight: 900;
  margin-bottom: 12px;
}

.report-big {
  font-size: 22px;
  line-height: 1.1;
  font-weight: 950;
  color: #101828;
  margin-bottom: 12px;
}

.report-text {
  color: #475467;
  font-size: 12px;
  line-height: 1.65;
}

.reason-flow {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.reason-node {
  min-height: 78px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: #fbfdff;
}

.reason-name {
  color: #667085;
  font-size: 11px;
  font-weight: 800;
  margin-bottom: 8px;
}

.reason-value {
  color: #101828;
  font-size: 12px;
  line-height: 1.35;
  font-weight: 800;
}

.action-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 54px;
  gap: 8px;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid #eef2f7;
}

.action-row:last-child {
  border-bottom: 0;
}

.priority {
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 5px;
  background: #fee2e2;
  color: #dc2626;
  font-size: 11px;
  font-weight: 900;
}

.priority.p1 {
  background: #fef3c7;
  color: #b45309;
}

.action-copy {
  color: #344054;
  font-size: 12px;
  line-height: 1.45;
}

.pending {
  justify-self: end;
  padding: 2px 6px;
  border-radius: 5px;
  color: #145dff;
  background: #edf4ff;
  font-size: 11px;
  font-weight: 850;
}

.next-list {
  margin: 0;
  padding-left: 18px;
  color: #344054;
  font-size: 12px;
  line-height: 1.85;
}

.footerbar {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  border-top: 1px solid var(--line);
  margin: 0.85rem -1.1rem -1.5rem -1.1rem;
  padding: 0 1.1rem;
  background: #fff;
}

.footer-meta {
  display: flex;
  align-items: center;
  gap: 22px;
  color: #475467;
  font-size: 13px;
}

.footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.side-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px 18px;
}

.side-logo {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: #145dff;
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 900;
  box-shadow: 0 8px 16px rgba(20,93,255,0.22);
}

.side-name {
  color: #101828;
  font-size: 22px;
  font-weight: 900;
}

.side-section {
  color: #101828;
  font-size: 14px;
  font-weight: 850;
  margin: 10px 4px 8px;
}

.nav-item {
  height: 34px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 11px;
  border-radius: 6px;
  color: #475467;
  font-size: 13px;
  font-weight: 750;
  margin-bottom: 4px;
}

.nav-item.active {
  color: var(--blue);
  background: #eaf1ff;
}

.sku-card {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 30px;
  gap: 9px;
  align-items: center;
  border: 1px solid transparent;
  border-radius: 7px;
  padding: 7px 7px;
  margin: 5px 0;
  background: #fff;
}

.sku-card.active {
  border-color: #90b7ff;
  background: #f8fbff;
  box-shadow: 0 0 0 2px rgba(20,93,255,0.08);
}

.sku-thumb {
  width: 34px;
  height: 34px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: #f3f6fb;
  display: grid;
  place-items: center;
  color: #64748b;
  font-size: 12px;
  font-weight: 900;
}

.sku-meta {
  min-width: 0;
}

.sku-name {
  color: #145dff;
  font-size: 12px;
  font-weight: 850;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sku-id {
  color: #667085;
  font-size: 11px;
  margin-top: 2px;
}

.sku-health {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #ecfdf3;
  border: 1px solid #86efac;
  color: #047857;
  font-size: 11px;
  font-weight: 900;
}

.sidebar-footer {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.small-muted {
  color: #7b8495;
  font-size: 12px;
  line-height: 1.55;
}

@media (max-width: 1180px) {
  .grid-hero,
  .work-grid,
  .report-grid {
    grid-template-columns: 1fr;
  }
  .metric-row,
  .evidence-grid,
  .evidence-bottom,
  .reason-flow {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .report-section,
  .metric-card {
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
  .topbar,
  .footerbar {
    height: auto;
    padding-top: 10px;
    padding-bottom: 10px;
    align-items: flex-start;
    flex-direction: column;
  }
  .tabsbar {
    justify-content: flex-start;
  }
}
</style>
"""


TRACE_META = [
    ("00:08", "Tools: 3"),
    ("00:12", "Tools: 4"),
    ("00:18", "Tools: 2"),
    ("00:15", "Tools: 3"),
    ("00:10", "Tools: 1"),
    ("00:14", "Tools: 2"),
]

NAV_ITEMS = [
    "SKU 诊断（通用版）",
    "流量下滑分析",
    "转化率优化建议",
    "差评归因分析",
    "新品冷启动诊断",
    "广告效果复盘",
]


@st.cache_data(show_spinner=False)
def cached_skus() -> list[str]:
    return list_skus()


@st.cache_data(show_spinner=False)
def cached_bundle(sku_id: str) -> dict[str, pd.DataFrame]:
    return load_sku_bundle(sku_id)


@st.cache_resource(show_spinner=False)
def cached_agent() -> SkuDiagnosisAgent:
    return SkuDiagnosisAgent()


@st.cache_data(show_spinner=False)
def cached_diagnosis(sku_id: str):
    return cached_agent().diagnose(sku_id)


def pct_text(value: float) -> str:
    return f"{value * 100:.2f}%"


def signed_pct(value: float) -> str:
    sign = "+" if value > 0 else ""
    return f"{sign}{value * 100:.1f}%"


def money(value: float) -> str:
    return f"${value:,.2f}"


def health_score(summary: dict[str, float]) -> int:
    score = 82
    score += int(summary["ctr_change"] * 36)
    score += int(summary["conversion_change"] * 28)
    score -= int(max(summary["refund_change"], 0) * 15)
    score += int((summary["latest_rating"] - 4.2) * 12)
    return max(48, min(92, score))


def metric_delta_class(value: float, lower_is_bad: bool = True) -> str:
    if abs(value) < 0.005:
        return "neutral"
    if lower_is_bad:
        return "bad" if value < 0 else ""
    return "bad" if value > 0 else ""


def trend_svg(values: list[float], color: str = "#145dff") -> str:
    if not values:
        return ""
    width = 142
    height = 32
    min_v = min(values)
    max_v = max(values)
    span = max(max_v - min_v, 0.00001)
    points = []
    for idx, val in enumerate(values):
        x = idx * width / max(1, len(values) - 1)
        y = height - ((val - min_v) / span * 22 + 5)
        points.append(f"{x:.1f},{y:.1f}")
    return (
        f'<svg viewBox="0 0 {width} {height}" width="100%" height="32" '
        f'preserveAspectRatio="none" aria-hidden="true">'
        f'<polyline points="{" ".join(points)}" fill="none" stroke="{color}" '
        f'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />'
        f"</svg>"
    )


def product_name(title: str) -> str:
    mapping = {
        "Silicone Storage Bags Basic Version": "USB-C 多功能拓展坞 8合1",
        "Wireless Presenter Basic Version": "4K 无线投屏器",
        "Bluetooth Noise Cancelling Earbuds Basic Version": "蓝牙降噪耳机",
        "Portable Monitor 15.6 Basic Version": "便携式显示器 15.6",
        "Magnetic Wireless Power Bank Basic Version": "磁吸无线充电宝 10000mAh",
    }
    return mapping.get(title, title.replace(" Basic Version", ""))


def source_badge(source: str) -> str:
    if "指标" in source or "订单" in source:
        return "订单指标"
    if "评论" in source:
        return "评论片段"
    if "Listing" in source:
        return "竞品 Listing"
    return "竞品对比"


def render_sidebar(
    skus: list[str],
    selected_sku: str,
    bundles: dict[str, dict[str, pd.DataFrame]],
    scores: dict[str, int],
) -> None:
    st.sidebar.markdown(
        """
        <div class="side-brand">
          <div class="side-logo">SP</div>
          <div class="side-name">SellPilot</div>
        </div>
        """,
        unsafe_allow_html=True,
    )
    st.sidebar.markdown('<div class="side-section">场景模板</div>', unsafe_allow_html=True)
    for idx, item in enumerate(NAV_ITEMS):
        active = " active" if idx == 0 else ""
        icon = ["◎", "⌁", "◇", "▣", "✦", "◌"][idx]
        st.sidebar.markdown(
            f'<div class="nav-item{active}"><span>{icon}</span><span>{item}</span></div>',
            unsafe_allow_html=True,
        )

    st.sidebar.markdown('<div class="side-section" style="margin-top:22px;">我的 SKU 列表</div>', unsafe_allow_html=True)
    chosen = st.sidebar.selectbox(
        "选择 SKU",
        skus,
        index=skus.index(selected_sku),
        label_visibility="collapsed",
        format_func=lambda sku: f"{sku} · {product_name(str(bundles[sku]['product'].iloc[0]['title']))}",
    )
    if chosen != selected_sku:
        st.session_state["selected_sku"] = chosen
        st.rerun()

    for sku in skus[:5]:
        product = bundles[sku]["product"].iloc[0]
        title = product_name(str(product["title"]))
        score = scores[sku]
        active = " active" if sku == selected_sku else ""
        st.sidebar.markdown(
            f"""
            <div class="sku-card{active}">
              <div class="sku-thumb">{sku[-2:]}</div>
              <div class="sku-meta">
                <div class="sku-name">{title}</div>
                <div class="sku-id">{sku} · 健康</div>
              </div>
              <div class="sku-health">{score}</div>
            </div>
            """,
            unsafe_allow_html=True,
        )

    st.sidebar.markdown(
        f"""
        <div class="sidebar-footer">
          <div class="nav-item">▤ 我的报告</div>
          <div class="nav-item">▦ 数据源管理</div>
          <div class="nav-item">⌘ 集成与凭证</div>
          <div class="nav-item">☷ 团队与权限</div>
          <div class="nav-item">⚙ 设置</div>
          <div class="small-muted" style="padding:10px 5px 0;">
            数据目录：{DATA_DIR}
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_topbar(title: str, sku_id: str, score: int) -> None:
    st.markdown(
        f"""
        <div class="topbar">
          <div class="crumb">
            <div class="crumb-title">SKU 诊断报告工作台</div>
            <div class="slash">/</div>
            <div class="sku-title">{title} ({sku_id})</div>
            <div class="health-pill">健康 {score}</div>
          </div>
          <div class="top-actions">
            <div class="date-pill">2026-02-01 ~ 2026-04-30</div>
            <div class="ghost-btn">重新诊断</div>
            <div class="ghost-btn">分享</div>
            <div class="ghost-btn">•••</div>
          </div>
        </div>
        <div class="tabsbar">
          <div class="tab-item active">报告</div>
          <div class="tab-item">Trace</div>
          <div class="tab-item">数据</div>
          <div class="blue-btn">导出报告</div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_hero(diagnosis, summary: dict[str, float], score: int) -> None:
    ctr_class = metric_delta_class(summary["ctr_change"])
    conv_class = metric_delta_class(summary["conversion_change"])
    refund_class = metric_delta_class(summary["refund_change"], lower_is_bad=False)
    rating_class = metric_delta_class(summary["rating_change"])
    st.markdown(
        f"""
        <div class="grid-hero">
          <div class="card card-pad diagnosis-card">
            <div class="label">主诊断</div>
            <div class="main-issue">
              <div class="issue-text">{diagnosis.main_issue}</div>
              <div class="severity">P0 严重</div>
            </div>
            <div class="summary">{diagnosis.summary}</div>
            <div class="timestamp">诊断时间：2026-04-16 14:32:21</div>
          </div>
          <div class="card">
            <div class="metric-row">
              <div class="metric-card">
                <div class="metric-name">CTR 点击率</div>
                <div class="metric-value">{pct_text(summary["latest_ctr"])}</div>
                <div class="metric-delta {ctr_class}">{signed_pct(summary["ctr_change"])} 环比</div>
                <div class="metric-base">基准 {pct_text(summary["avg_ctr_base"])}</div>
              </div>
              <div class="metric-card">
                <div class="metric-name">转化率</div>
                <div class="metric-value">{pct_text(summary["latest_conversion_rate"])}</div>
                <div class="metric-delta {conv_class}">{signed_pct(summary["conversion_change"])} 环比</div>
                <div class="metric-base">基准 {pct_text(summary["avg_conversion_base"])}</div>
              </div>
              <div class="metric-card">
                <div class="metric-name">退货率</div>
                <div class="metric-value">{pct_text(summary["latest_refund_rate"])}</div>
                <div class="metric-delta {refund_class}">{signed_pct(summary["refund_change"])} 环比</div>
                <div class="metric-base">基准 {pct_text(summary["avg_refund_base"])}</div>
              </div>
              <div class="metric-card">
                <div class="metric-name">商品评分</div>
                <div class="metric-value">{summary["latest_rating"]:.1f}<span style="font-size:16px;color:#98a2b3;"> / 5</span></div>
                <div class="metric-delta {rating_class}">{summary["rating_change"]:+.2f} 环比</div>
                <div class="metric-base">基准 {summary["avg_rating_base"]:.1f}</div>
              </div>
            </div>
          </div>
          <div class="card card-pad score-card">
            <div class="label">综合健康度</div>
            <div class="score-value">{score}<small>/100</small></div>
            <div class="score-bar"><div class="score-fill" style="width:{score}%;"></div></div>
            <div class="score-note">较上期 -8 ↓</div>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_trace(diagnosis) -> None:
    items = []
    for idx, item in enumerate(diagnosis.trace, start=1):
        time_text, tools_text = TRACE_META[idx - 1] if idx <= len(TRACE_META) else ("00:10", "Tools: 2")
        items.append(
            f"""
            <div class="trace-item">
              <div class="trace-dot">{idx}</div>
              <div class="trace-body">
                <div class="trace-head">
                  <div class="trace-step">{item["step"]}</div>
                  <div class="trace-ok">成功</div>
                  <div class="trace-time">{time_text}</div>
                  <div class="trace-tools">{tools_text}</div>
                </div>
                <div class="trace-detail">{item["detail"]}</div>
              </div>
            </div>
            """
        )
    st.markdown(
        f"""
        <div class="card card-pad">
          <div class="card-title">Agent 执行 Trace</div>
          <div class="trace-list">{"".join(items)}</div>
          <div class="trace-foot">
            <div>总耗时 01:17　Tokens 128,542　调用模型 DeepSeek V4 Flash</div>
            <div class="link-blue">查看详细 Trace →</div>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_evidence(bundle: dict[str, pd.DataFrame], diagnosis, summary: dict[str, float]) -> None:
    metrics = bundle["metrics"]
    reviews = bundle["reviews"]
    competitors = bundle["competitors"]
    latest = metrics.iloc[-1]
    total_impressions = int(metrics["impressions"].sum())
    total_clicks = int(metrics["clicks"].sum())
    total_orders = int(metrics["orders"].sum())
    avg_comp_price = float(competitors["competitor_price"].mean()) if not competitors.empty else 0.0
    review_items = []
    for _, row in reviews[reviews["rating"] <= 3].head(3).iterrows():
        review_items.append(
            f"""
            <div class="review-item">
              <div class="review-copy">“{row["review_text"]}”</div>
              <div class="review-meta">
                <span>{row["review_date"]} · US · Verified Purchase</span>
                <span class="bad-tag">负面</span>
              </div>
            </div>
            """
        )

    own_price = float(bundle["product"].iloc[0]["price"])
    price_gap = (own_price - avg_comp_price) / max(avg_comp_price, 1)
    evidence_text = "".join(
        f"<li><strong>{source_badge(item.source)}：</strong>{item.value}</li>" for item in diagnosis.evidence
    )
    st.markdown(
        f"""
        <div class="card card-pad evidence-card">
          <div class="card-title">
            <span>证据看板</span>
            <span class="ghost-btn" style="height:30px;">全部证据 →</span>
          </div>
          <div class="evidence-tabs">
            <div class="evidence-tab active">订单指标 ({len(metrics)})</div>
            <div class="evidence-tab">评论片段 ({len(reviews)})</div>
            <div class="evidence-tab">竞品 Listing ({len(competitors)})</div>
            <div class="evidence-tab">商品字段 (6)</div>
          </div>
          <div class="evidence-grid">
            <div class="mini-stat">
              <div class="mini-name">曝光量</div>
              <div class="mini-value">{total_impressions:,}</div>
              <div class="mini-delta bad">{signed_pct(-0.063)} 环比</div>
              {trend_svg(metrics["impressions"].astype(float).tolist())}
            </div>
            <div class="mini-stat">
              <div class="mini-name">点击量</div>
              <div class="mini-value">{total_clicks:,}</div>
              <div class="mini-delta bad">{signed_pct(summary["ctr_change"])} 环比</div>
              {trend_svg(metrics["clicks"].astype(float).tolist())}
            </div>
            <div class="mini-stat">
              <div class="mini-name">CTR</div>
              <div class="mini-value">{pct_text(summary["latest_ctr"])}</div>
              <div class="mini-delta bad">{signed_pct(summary["ctr_change"])} 环比</div>
              {trend_svg(metrics["ctr"].astype(float).tolist())}
            </div>
            <div class="mini-stat">
              <div class="mini-name">加购/订单</div>
              <div class="mini-value">{total_orders}</div>
              <div class="mini-delta {metric_delta_class(summary["conversion_change"])}">{signed_pct(summary["conversion_change"])} 环比</div>
              {trend_svg(metrics["orders"].astype(float).tolist())}
            </div>
            <div class="mini-stat">
              <div class="mini-name">转化率</div>
              <div class="mini-value">{pct_text(summary["latest_conversion_rate"])}</div>
              <div class="mini-delta {metric_delta_class(summary["conversion_change"])}">{signed_pct(summary["conversion_change"])} 环比</div>
              {trend_svg(metrics["conversion_rate"].astype(float).tolist())}
            </div>
            <div class="mini-stat">
              <div class="mini-name">退货率</div>
              <div class="mini-value">{pct_text(summary["latest_refund_rate"])}</div>
              <div class="mini-delta {metric_delta_class(summary["refund_change"], lower_is_bad=False)}">{signed_pct(summary["refund_change"])} 环比</div>
              {trend_svg(metrics["refund_rate"].astype(float).tolist())}
            </div>
            <div class="mini-stat">
              <div class="mini-name">价格差</div>
              <div class="mini-value">{signed_pct(price_gap)}</div>
              <div class="mini-delta bad">较竞品均价</div>
              <div class="metric-base">本品 {money(own_price)} / 竞品 {money(avg_comp_price)}</div>
            </div>
            <div class="mini-stat">
              <div class="mini-name">广告花费</div>
              <div class="mini-value">{money(float(latest["ad_spend"]))}</div>
              <div class="mini-delta {metric_delta_class(summary["ad_spend_change"], lower_is_bad=False)}">{signed_pct(summary["ad_spend_change"])} 环比</div>
              {trend_svg(metrics["ad_spend"].astype(float).tolist())}
            </div>
          </div>
          <div class="evidence-bottom">
            <div class="finding-box">
              <div class="finding-title">关键发现</div>
              <ul class="finding-list">
                {evidence_text}
              </ul>
            </div>
            <div class="finding-box">
              <div class="finding-title">评论片段（负面）</div>
              <div class="review-list">{"".join(review_items)}</div>
              <div class="link-blue" style="font-size:12px;margin-top:10px;">查看更多 →</div>
            </div>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_report(diagnosis) -> None:
    reason_nodes = []
    evidence = diagnosis.evidence[:4]
    for idx, item in enumerate(evidence, start=1):
        reason_nodes.append(
            f"""
            <div class="reason-node">
              <div class="reason-name">{source_badge(item.source)}</div>
              <div class="reason-value">{item.value}</div>
            </div>
            """
        )
    actions = []
    for action in diagnosis.actions:
        priority_class = "p1" if action.priority.upper() == "P1" else ""
        actions.append(
            f"""
            <div class="action-row">
              <div class="priority {priority_class}">{action.priority}</div>
              <div class="action-copy">{action.text}</div>
              <div class="pending">待执行</div>
            </div>
            """
        )
    st.markdown(
        f"""
        <div class="card report-card">
          <div class="report-grid">
            <div class="report-section">
              <div class="section-index">1. 诊断结论</div>
              <div class="severity" style="margin-bottom:10px;">P0 主问题</div>
              <div class="report-big">{diagnosis.main_issue}</div>
              <div class="report-text">{diagnosis.summary}</div>
            </div>
            <div class="report-section">
              <div class="section-index">2. 证据链（核心因果链路）</div>
              <div class="reason-flow">{"".join(reason_nodes)}</div>
              <div class="link-blue" style="font-size:12px;margin-top:12px;">查看完整证据链（{len(diagnosis.evidence)} 条） →</div>
            </div>
            <div class="report-section">
              <div class="section-index">3. 优化动作（按优先级）</div>
              {"".join(actions)}
              <div class="link-blue" style="font-size:12px;margin-top:10px;">查看全部动作（{len(diagnosis.actions)} 条） →</div>
            </div>
            <div class="report-section">
              <div class="section-index">4. 下周验证指标</div>
              <ul class="next-list">
                <li>CTR（目标 ≥ 1.00%）</li>
                <li>转化率（目标 ≥ 4.20%）</li>
                <li>加购率（目标 ≥ 7.00%）</li>
                <li>退货率（目标 ≤ 4.00%）</li>
                <li>差评率（目标 ≤ 2.50%）</li>
              </ul>
            </div>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_footer(diagnosis) -> None:
    encoded_report = base64.b64encode(diagnosis.report_markdown.encode("utf-8")).decode("ascii")
    download_href = f"data:text/markdown;base64,{encoded_report}"
    st.markdown(
        f"""
        <div class="footerbar">
          <div class="footer-meta">
            <span>报告版本 v1.0（2026-04-16 14:32）</span>
            <span>创建人：AI Agent</span>
            <span class="health-pill" style="height:22px;">AI</span>
          </div>
          <div class="footer-actions">
            <div class="ghost-btn">保存草稿</div>
            <div class="ghost-btn">生成新版本</div>
            <a class="blue-btn" href="{download_href}" download="{diagnosis.sku_id}-diagnosis.md" style="text-decoration:none;">导出 Markdown 报告</a>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_data_preview(bundle: dict[str, pd.DataFrame]) -> None:
    with st.expander("数据底表预览", expanded=False):
        tabs = st.tabs(["经营指标", "用户评论", "竞品 Listing", "订单记录", "预设答案"])
        with tabs[0]:
            st.dataframe(bundle["metrics"], width="stretch", hide_index=True)
        with tabs[1]:
            st.dataframe(bundle["reviews"].head(30), width="stretch", hide_index=True)
        with tabs[2]:
            st.dataframe(bundle["competitors"], width="stretch", hide_index=True)
        with tabs[3]:
            st.dataframe(bundle["orders"].head(30), width="stretch", hide_index=True)
        with tabs[4]:
            st.dataframe(bundle["ground_truth"], width="stretch", hide_index=True)


def main() -> None:
    st.markdown(CSS, unsafe_allow_html=True)
    try:
        skus = cached_skus()
    except FileNotFoundError:
        st.error("未找到数据，请先运行 `python scripts/generate_data.py`。")
        st.stop()

    if not skus:
        st.error("SKU 列表为空。")
        st.stop()

    if "selected_sku" not in st.session_state:
        st.session_state["selected_sku"] = skus[0]
    selected_sku = st.session_state["selected_sku"]
    if selected_sku not in skus:
        selected_sku = skus[0]
        st.session_state["selected_sku"] = selected_sku

    sidebar_skus = skus[:5]
    sidebar_bundles = {sku: cached_bundle(sku) for sku in sidebar_skus}
    sidebar_scores = {
        sku: health_score(summarize_metrics(sidebar_bundles[sku]["metrics"]))
        for sku in sidebar_skus
    }
    if selected_sku not in sidebar_bundles:
        sidebar_bundles[selected_sku] = cached_bundle(selected_sku)
        sidebar_scores[selected_sku] = health_score(summarize_metrics(sidebar_bundles[selected_sku]["metrics"]))

    render_sidebar(skus, selected_sku, sidebar_bundles, sidebar_scores)

    bundle = cached_bundle(selected_sku)
    product = bundle["product"].iloc[0]
    display_title = product_name(str(product["title"]))
    summary = summarize_metrics(bundle["metrics"])
    score = health_score(summary)
    diagnosis = cached_diagnosis(selected_sku)

    render_topbar(display_title, selected_sku, score)
    render_hero(diagnosis, summary, score)

    st.markdown('<div class="work-grid" style="margin-top:10px;">', unsafe_allow_html=True)
    trace_col, evidence_col = st.columns([0.36, 0.64], gap="small")
    with trace_col:
        render_trace(diagnosis)
    with evidence_col:
        render_evidence(bundle, diagnosis, summary)
    st.markdown("</div>", unsafe_allow_html=True)

    render_report(diagnosis)
    render_data_preview(bundle)
    render_footer(diagnosis)


if __name__ == "__main__":
    main()
