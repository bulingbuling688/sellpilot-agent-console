from dataclasses import dataclass
from typing import Any


@dataclass
class Evidence:
    source: str
    value: str


@dataclass
class Action:
    priority: str
    text: str


@dataclass
class Diagnosis:
    sku_id: str
    product_title: str
    main_issue: str
    issue_category: str
    summary: str
    evidence: list[Evidence]
    actions: list[Action]
    metrics: dict[str, Any]
    trace: list[dict[str, str]]
    report_markdown: str
