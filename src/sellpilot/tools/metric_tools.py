from __future__ import annotations

import pandas as pd


def pct_change(current: float, previous: float) -> float:
    if previous == 0:
        return 0.0
    return round((current - previous) / previous, 4)


def summarize_metrics(metrics: pd.DataFrame) -> dict[str, float]:
    if metrics.empty:
        raise ValueError("metrics dataframe is empty")

    first_half = metrics[metrics["week"] <= 6]
    recent = metrics[metrics["week"] >= 10]
    latest = metrics.iloc[-1]

    summary = {
        "latest_impressions": int(latest["impressions"]),
        "latest_ctr": float(latest["ctr"]),
        "latest_conversion_rate": float(latest["conversion_rate"]),
        "latest_refund_rate": float(latest["refund_rate"]),
        "latest_rating": float(latest["rating"]),
        "latest_ad_spend": float(latest["ad_spend"]),
        "avg_ctr_base": float(first_half["ctr"].mean()),
        "avg_ctr_recent": float(recent["ctr"].mean()),
        "avg_conversion_base": float(first_half["conversion_rate"].mean()),
        "avg_conversion_recent": float(recent["conversion_rate"].mean()),
        "avg_refund_base": float(first_half["refund_rate"].mean()),
        "avg_refund_recent": float(recent["refund_rate"].mean()),
        "avg_rating_base": float(first_half["rating"].mean()),
        "avg_rating_recent": float(recent["rating"].mean()),
        "avg_ad_spend_base": float(first_half["ad_spend"].mean()),
        "avg_ad_spend_recent": float(recent["ad_spend"].mean()),
    }

    summary["ctr_change"] = pct_change(summary["avg_ctr_recent"], summary["avg_ctr_base"])
    summary["conversion_change"] = pct_change(
        summary["avg_conversion_recent"], summary["avg_conversion_base"]
    )
    summary["refund_change"] = pct_change(
        summary["avg_refund_recent"], summary["avg_refund_base"]
    )
    summary["rating_change"] = pct_change(
        summary["avg_rating_recent"], summary["avg_rating_base"]
    )
    summary["ad_spend_change"] = pct_change(
        summary["avg_ad_spend_recent"], summary["avg_ad_spend_base"]
    )
    return summary


def detect_metric_signals(summary: dict[str, float]) -> list[dict[str, str]]:
    signals: list[dict[str, str]] = []
    if summary["ctr_change"] <= -0.2:
        signals.append(
            {
                "issue_key": "ctr_drop",
                "label": "点击率下降",
                "evidence": f"近 3 周 CTR 较前 6 周下降 {abs(summary['ctr_change']):.1%}",
            }
        )
    if summary["conversion_change"] <= -0.2:
        signals.append(
            {
                "issue_key": "conversion_drop",
                "label": "转化率下降",
                "evidence": f"近 3 周转化率较前 6 周下降 {abs(summary['conversion_change']):.1%}",
            }
        )
    if summary["refund_change"] >= 0.6 or summary["latest_refund_rate"] >= 0.07:
        signals.append(
            {
                "issue_key": "refund_high",
                "label": "退货率偏高",
                "evidence": f"最新退货率为 {summary['latest_refund_rate']:.1%}",
            }
        )
    if summary["rating_change"] <= -0.06 or summary["latest_rating"] <= 4.1:
        signals.append(
            {
                "issue_key": "review_quality",
                "label": "差评集中",
                "evidence": f"最新评分为 {summary['latest_rating']:.2f}",
            }
        )
    if summary["ad_spend_change"] >= 0.5 and summary["conversion_change"] <= -0.1:
        signals.append(
            {
                "issue_key": "ad_waste",
                "label": "广告消耗异常",
                "evidence": f"广告花费上涨 {summary['ad_spend_change']:.1%} 且转化率下滑",
            }
        )
    return signals
