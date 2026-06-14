from __future__ import annotations

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

from sellpilot.schemas import Diagnosis, Evidence
from sellpilot.tools.competitor_tools import compare_competitors
from sellpilot.tools.data_loader import load_sku_bundle
from sellpilot.tools.metric_tools import detect_metric_signals, summarize_metrics
from sellpilot.tools.report_tools import actions_for_issue, render_markdown
from sellpilot.tools.review_tools import summarize_reviews


ISSUE_PRIORITY = [
    "广告消耗异常",
    "退货率偏高",
    "差评集中",
    "转化率下降",
    "点击率下降",
    "竞品压制",
]


class SkuDiagnosisAgent:
    """A lightweight SKU diagnosis agent.

    The first version keeps the business diagnosis deterministic. LangChain is
    used for prompt composition and output parsing so a real LLM can be plugged
    in later without changing the data/tools boundary.
    """

    def __init__(self) -> None:
        self.summary_prompt = ChatPromptTemplate.from_template(
            "SKU {sku_id} has main issue {issue}. Evidence: {evidence}. "
            "Write one concise business diagnosis sentence in Chinese."
        )
        self.output_parser = StrOutputParser()

    def diagnose(self, sku_id: str) -> Diagnosis:
        bundle = load_sku_bundle(sku_id)
        product = bundle["product"].iloc[0]
        metric_summary = summarize_metrics(bundle["metrics"])
        metric_signals = detect_metric_signals(metric_summary)
        review_summary = summarize_reviews(bundle["reviews"])
        competitor_summary = compare_competitors(bundle["product"], bundle["competitors"])

        issue = self._select_issue(metric_signals, review_summary, competitor_summary)
        evidence = self._build_evidence(issue, metric_signals, review_summary, competitor_summary)
        actions = actions_for_issue(issue)
        summary = self._compose_summary(sku_id, issue, evidence)
        trace = self._build_trace(sku_id, metric_signals, review_summary, competitor_summary, issue)

        metrics = {
            "CTR 变化": f"{metric_summary['ctr_change']:.1%}",
            "转化率变化": f"{metric_summary['conversion_change']:.1%}",
            "最新退货率": f"{metric_summary['latest_refund_rate']:.1%}",
            "最新评分": metric_summary["latest_rating"],
            "广告花费变化": f"{metric_summary['ad_spend_change']:.1%}",
            "负面评论数": review_summary["negative_count"],
        }
        diagnosis = Diagnosis(
            sku_id=sku_id,
            product_title=str(product["title"]),
            main_issue=issue,
            issue_category=issue,
            summary=summary,
            evidence=evidence,
            actions=actions,
            metrics=metrics,
            trace=trace,
            report_markdown="",
        )
        diagnosis.report_markdown = render_markdown(diagnosis)
        return diagnosis

    def _build_trace(
        self,
        sku_id: str,
        metric_signals: list[dict[str, str]],
        review_summary: dict[str, object],
        competitor_summary: dict[str, object],
        issue: str,
    ) -> list[dict[str, str]]:
        signal_text = "、".join(signal["label"] for signal in metric_signals) or "未发现强指标异常"
        themes = review_summary.get("themes", [])
        theme_text = "、".join(f"{item['theme']}({item['count']})" for item in themes[:3]) or "负面主题不足"
        missing = competitor_summary.get("missing_keywords", [])
        missing_text = "、".join(missing[:5]) if missing else "暂无明显缺失"
        return [
            {"step": "读取数据", "detail": f"载入 {sku_id} 的 Listing、12 周指标、评论、竞品和订单数据"},
            {"step": "指标分析", "detail": f"识别经营信号：{signal_text}"},
            {"step": "评论归因", "detail": f"聚合负面反馈主题：{theme_text}"},
            {"step": "竞品对比", "detail": f"检查关键词和信任卖点缺口：{missing_text}"},
            {"step": "决策融合", "detail": f"按广告/退货/差评/转化/点击/竞品优先级确定主问题：{issue}"},
            {"step": "动作生成", "detail": "生成 P0/P1 优化动作，并绑定评论、指标、竞品和 Listing 字段作为证据"},
        ]

    def _select_issue(
        self,
        metric_signals: list[dict[str, str]],
        review_summary: dict[str, object],
        competitor_summary: dict[str, object],
    ) -> str:
        labels = [signal["label"] for signal in metric_signals]
        if not labels and competitor_summary["missing_keywords"]:
            labels.append("竞品压制")
        for issue in ISSUE_PRIORITY:
            if issue in labels:
                return issue
        return labels[0] if labels else "竞品压制"

    def _build_evidence(
        self,
        issue: str,
        metric_signals: list[dict[str, str]],
        review_summary: dict[str, object],
        competitor_summary: dict[str, object],
    ) -> list[Evidence]:
        evidence: list[Evidence] = []
        for signal in metric_signals:
            if signal["label"] == issue or len(evidence) < 2:
                evidence.append(Evidence(source="订单/指标", value=signal["evidence"]))
        examples = review_summary.get("examples", [])
        if examples:
            first = examples[0]
            evidence.append(
                Evidence(
                    source=f"评论片段/{first['theme']}",
                    value=str(first["review_text"]),
                )
            )
        missing = competitor_summary.get("missing_keywords", [])
        if missing:
            evidence.append(
                Evidence(
                    source="竞品 Listing",
                    value=f"本品缺少关键词/信任卖点: {', '.join(missing[:5])}",
                )
            )
        evidence.append(
            Evidence(
                source="竞品对比",
                value=str(competitor_summary["competitor_strength"]),
            )
        )
        return evidence[:5]

    def _compose_summary(self, sku_id: str, issue: str, evidence: list[Evidence]) -> str:
        evidence_text = "；".join(item.value for item in evidence[:3])
        prompt_value = self.summary_prompt.invoke(
            {"sku_id": sku_id, "issue": issue, "evidence": evidence_text}
        )
        # Keep this deterministic for offline demos. The prompt is still built
        # through LangChain so adding an LLM later is a one-line chain change.
        _ = self.output_parser.invoke(prompt_value.to_string())
        return (
            f"诊断结论：该 SKU 的主要问题是「{issue}」。"
            f"证据显示：{evidence_text}。建议优先处理 P0 动作，并在下周复盘 CTR、转化率、评分和退货率变化。"
        )
