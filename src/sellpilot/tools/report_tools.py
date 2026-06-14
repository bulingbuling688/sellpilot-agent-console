from __future__ import annotations

from sellpilot.schemas import Action, Diagnosis, Evidence


ACTION_MAP = {
    "点击率下降": [
        "优化标题前 80 个字符，补充核心关键词和明确使用场景",
        "主图增加核心卖点视觉标签，降低用户理解成本",
    ],
    "转化率下降": [
        "补充材质、保修、尺寸等信任信息，减少下单顾虑",
        "对比竞品价格区间，测试优惠券或组合装策略",
    ],
    "退货率偏高": [
        "在详情页补充规格/尺码说明和使用边界，降低预期偏差",
        "将高频退货原因反馈给产品或供应链负责人",
    ],
    "差评集中": [
        "梳理质量/包装差评并补充 FAQ 与售后说明",
        "对包装、质检或配件问题发起内部复盘",
    ],
    "广告消耗异常": [
        "暂停高消耗低转化关键词，保留与核心卖点强相关词",
        "检查广告承接页与投放关键词是否一致",
    ],
    "竞品压制": [
        "补齐竞品高频信任卖点，如 warranty、size guide、premium",
        "优化五点描述顺序，将核心差异点前置",
    ],
}


def actions_for_issue(issue: str) -> list[Action]:
    texts = ACTION_MAP.get(issue, ["补充数据后重新诊断", "人工复核异常来源"])
    priorities = ["P0", "P1", "P2"]
    return [Action(priority=priorities[idx], text=text) for idx, text in enumerate(texts)]


def render_markdown(diagnosis: Diagnosis) -> str:
    evidence_lines = "\n".join(
        f"- **{item.source}：** {item.value}" for item in diagnosis.evidence
    )
    action_lines = "\n".join(
        f"- **{item.priority}：** {item.text}" for item in diagnosis.actions
    )
    metrics_lines = "\n".join(
        f"- {key}: {value}" for key, value in diagnosis.metrics.items()
    )
    trace_lines = "\n".join(
        f"- **{item['step']}：** {item['detail']}" for item in diagnosis.trace
    )
    return f"""# SellPilot SKU 增长诊断报告

## 商品信息

- SKU: **{diagnosis.sku_id}**
- 商品: **{diagnosis.product_title}**

## 诊断结论

**主要问题:** {diagnosis.main_issue}

{diagnosis.summary}

## Agent 执行链路

{trace_lines}

## 证据链

{evidence_lines}

## 优化动作

{action_lines}

## 关键指标

{metrics_lines}
"""
