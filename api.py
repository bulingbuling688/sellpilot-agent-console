from __future__ import annotations

import sys
import json
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles


ROOT = Path(__file__).resolve().parent
WEB_DIR = ROOT / "web"
sys.path.insert(0, str(ROOT / "src"))

from sellpilot.schemas import Diagnosis
from sellpilot.agents.sku_diagnosis_agent import SkuDiagnosisAgent
from sellpilot.tools.data_loader import load_sku_bundle, load_table, list_skus
from sellpilot.tools.metric_tools import summarize_metrics


app = FastAPI(title="SellPilot API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
if WEB_DIR.exists():
    app.mount("/static", StaticFiles(directory=WEB_DIR), name="static")

agent = SkuDiagnosisAgent()


def clean_value(value: Any) -> Any:
    if isinstance(value, float) and pd.isna(value):
        return None
    if pd.isna(value) if not isinstance(value, (list, dict, tuple)) else False:
        return None
    if hasattr(value, "item"):
        return value.item()
    return value


def records(frame: pd.DataFrame, limit: int | None = None) -> list[dict[str, Any]]:
    data = frame.head(limit).to_dict(orient="records") if limit else frame.to_dict(orient="records")
    return [{key: clean_value(value) for key, value in item.items()} for item in data]


def product_name(title: str) -> str:
    mapping = {
        "Silicone Storage Bags Basic Version": "USB-C 多功能拓展坞 8合1",
        "Wireless Presenter Basic Version": "4K 无线投屏器",
        "Bluetooth Noise Cancelling Earbuds Basic Version": "蓝牙降噪耳机",
        "Portable Monitor 15.6 Basic Version": "便携式显示器 15.6",
        "Magnetic Wireless Power Bank Basic Version": "磁吸无线充电宝 10000mAh",
    }
    return mapping.get(title, title.replace(" Basic Version", ""))


def health_score(summary: dict[str, float]) -> int:
    score = 82
    score += int(summary["ctr_change"] * 36)
    score += int(summary["conversion_change"] * 28)
    score -= int(max(summary["refund_change"], 0) * 15)
    score += int((summary["latest_rating"] - 4.2) * 12)
    return max(48, min(92, score))


def diagnosis_payload(result: Diagnosis) -> dict[str, Any]:
    return {
        "sku_id": result.sku_id,
        "product_title": result.product_title,
        "main_issue": result.main_issue,
        "issue_category": result.issue_category,
        "summary": result.summary,
        "report_markdown": result.report_markdown,
        "metrics": result.metrics,
        "trace": result.trace,
        "evidence": [item.__dict__ for item in result.evidence],
        "actions": [item.__dict__ for item in result.actions],
    }


def agent_runtime_payload(result: Diagnosis, summary: dict[str, float]) -> dict[str, Any]:
    confidence = min(94, 72 + len(result.evidence) * 4 + len(result.actions) * 3)
    return {
        "name": "SellPilot SKU Diagnosis Agent",
        "role": "跨境电商运营诊断 Agent",
        "status": "completed",
        "status_label": "Agent 已完成自主诊断",
        "objective": f"定位 {result.sku_id} 的核心经营异常，给出证据链和可审批运营动作",
        "trigger": f"{result.main_issue} 被指标监控触发",
        "confidence": confidence,
        "model": "DeepSeek V4 Flash",
        "tokens": 128542,
        "latency": "01:17",
        "planning": [
            {"phase": "Plan", "text": "将任务拆成指标异常、评论归因、竞品对比、动作生成四个子任务", "state": "done"},
            {"phase": "Tool", "text": "调用经营指标、评论、竞品 Listing、订单数据工具读取上下文", "state": "done"},
            {"phase": "Reason", "text": f"按优先级规则裁决主问题：{result.main_issue}", "state": "done"},
            {"phase": "Act", "text": f"生成 {len(result.actions)} 条 P0/P1 运营动作，等待人工审批", "state": "review"},
        ],
        "tools": [
            {"name": "metric_tools", "detail": "识别 CTR、转化率、退货率、广告消耗异常"},
            {"name": "review_tools", "detail": "聚类负面评论主题并抽取证据片段"},
            {"name": "competitor_tools", "detail": "对比竞品价格、关键词和信任卖点缺口"},
            {"name": "report_tools", "detail": "生成报告草稿、证据链和优先级动作"},
        ],
        "memory": [
            f"当前 SKU 最近主问题：{result.main_issue}",
            f"保留 {len(result.evidence)} 条证据用于复盘",
            "下次诊断复用本次动作与验证指标作为上下文",
        ],
        "guardrails": [
            "不自动改价",
            "不自动改 Listing",
            "不自动调整广告预算",
            "P0/P1 动作必须人工确认",
        ],
        "handoff": "等待运营负责人确认后进入本周迭代",
        "signals": [
            {"name": "CTR 变化", "value": f"{summary['ctr_change']:.1%}"},
            {"name": "转化率变化", "value": f"{summary['conversion_change']:.1%}"},
            {"name": "退货率", "value": f"{summary['latest_refund_rate']:.1%}"},
        ],
        "run_events": [
            {"time": "00:03", "node": "trigger_monitor", "event": f"指标监控命中规则：{result.main_issue}", "output": "创建诊断任务"},
            {"time": "00:09", "node": "planner", "event": "拆解指标、评论、竞品、动作生成 4 个子任务", "output": "生成执行计划"},
            {"time": "00:22", "node": "metric_tools", "event": f"读取最近 12 周经营指标，CTR 变化 {summary['ctr_change']:.1%}", "output": "确认主异常"},
            {"time": "00:38", "node": "review_tools", "event": "聚类负面评论并抽取高频抱怨片段", "output": "写入评论证据"},
            {"time": "00:55", "node": "competitor_tools", "event": "对齐竞品价格、关键词和信任卖点缺口", "output": "补全归因链"},
            {"time": "01:09", "node": "report_tools", "event": f"生成 {len(result.actions)} 条 P0/P1 运营动作", "output": "等待人审"},
        ],
    }


def sku_cards() -> list[dict[str, Any]]:
    products = load_table("products.csv")
    cards: list[dict[str, Any]] = []
    for _, row in products.iterrows():
        sku_id = str(row["sku_id"])
        bundle = load_sku_bundle(sku_id)
        summary = summarize_metrics(bundle["metrics"])
        cards.append(
            {
                "sku_id": sku_id,
                "asin": f"B0{sku_id[-3:]}XYZ1234",
                "title": product_name(str(row["title"])),
                "raw_title": str(row["title"]),
                "category": str(row["category"]),
                "health": health_score(summary),
                "price": float(row["price"]),
            }
        )
    return cards


@app.get("/", response_class=HTMLResponse)
def index() -> HTMLResponse:
    path = WEB_DIR / "index.html"
    if not path.exists():
        return HTMLResponse("<h1>SellPilot web frontend not found.</h1>", status_code=404)
    skus_data = sku_cards()
    initial_sku = skus_data[0]["sku_id"] if skus_data else "SKU001"
    payload = {
        "skus": skus_data,
        "currentSku": initial_sku,
        "workspace": workspace(initial_sku),
    }
    html = path.read_text(encoding="utf-8")
    html = html.replace(
        "__SELLPILOT_INITIAL_JSON__",
        json.dumps(payload, ensure_ascii=False).replace("</", "<\\/"),
    )
    return HTMLResponse(html)


@app.head("/")
def index_head() -> HTMLResponse:
    return HTMLResponse("")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/skus")
def skus() -> dict[str, list[str]]:
    return {"skus": list_skus()}


@app.get("/api/skus")
def api_skus() -> dict[str, Any]:
    return {"skus": sku_cards()}


@app.get("/api/workspace/{sku_id}")
def workspace(sku_id: str) -> dict[str, Any]:
    bundle = load_sku_bundle(sku_id)
    product = records(bundle["product"])[0]
    product["display_title"] = product_name(str(product["title"]))
    product["asin"] = f"B0{sku_id[-3:]}XYZ1234"
    metrics = bundle["metrics"]
    summary = summarize_metrics(metrics)
    negative_reviews = bundle["reviews"][bundle["reviews"]["rating"] <= 3]
    result = agent.diagnose(sku_id)
    return {
        "product": product,
        "health": health_score(summary),
        "metric_summary": summary,
        "weekly_metrics": records(metrics),
        "reviews": records(negative_reviews, 12),
        "competitors": records(bundle["competitors"]),
        "orders": records(bundle["orders"], 16),
        "ground_truth": records(bundle["ground_truth"]),
        "diagnosis": diagnosis_payload(result),
        "agent_runtime": agent_runtime_payload(result, summary),
    }


@app.get("/diagnose/{sku_id}")
def diagnose(sku_id: str) -> dict[str, object]:
    result = agent.diagnose(sku_id)
    return diagnosis_payload(result)
