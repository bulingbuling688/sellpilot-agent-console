from __future__ import annotations

import csv
import random
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"


CATEGORIES = [
    ("Home", "silicone storage bags"),
    ("3C", "magnetic phone stand"),
    ("Beauty", "heated eyelash curler"),
]

ISSUES = [
    "ctr_drop",
    "conversion_drop",
    "refund_high",
    "review_quality",
    "ad_waste",
    "competitor_gap",
]

ISSUE_CN = {
    "ctr_drop": "点击率下降",
    "conversion_drop": "转化率下降",
    "refund_high": "退货率偏高",
    "review_quality": "差评集中",
    "ad_waste": "广告消耗异常",
    "competitor_gap": "竞品压制",
}

REVIEW_PHRASES = {
    "ctr_drop": [
        "The product is fine, but the pictures did not show the real size clearly.",
        "I almost skipped this item because the title was confusing.",
        "Main image looks plain compared with other brands.",
    ],
    "conversion_drop": [
        "Price feels a bit high for what is included.",
        "I hesitated because there were not enough trust details.",
        "The description misses warranty and material details.",
    ],
    "refund_high": [
        "Size runs smaller than expected.",
        "I returned it because the fit was not as described.",
        "The dimensions on the page were not clear.",
    ],
    "review_quality": [
        "Quality is not stable and one piece broke after two days.",
        "The material feels cheaper than the listing says.",
        "Packaging arrived damaged and the item had scratches.",
    ],
    "ad_waste": [
        "I searched for a different use case and this item was not relevant.",
        "The product did not match the keyword I clicked.",
        "Ad brought me here, but the item is not what I wanted.",
    ],
    "competitor_gap": [
        "Competitor has clearer battery info and better comparison images.",
        "Other listing explains use cases better.",
        "This brand does not highlight the key feature in the title.",
    ],
}

EXPECTED_ACTION = {
    "ctr_drop": "优化标题和主图，突出核心卖点",
    "conversion_drop": "补充信任背书并调整价格策略",
    "refund_high": "优化尺码/规格说明并降低预期偏差",
    "review_quality": "反馈产品质量与包装问题，补充售后说明",
    "ad_waste": "暂停高消耗低转化关键词并调整投放词",
    "competitor_gap": "对齐竞品高频卖点并补齐关键词覆盖",
}


def write_csv(path: Path, rows: list[dict[str, object]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)


def metric_row(sku_id: str, week: int, issue: str) -> dict[str, object]:
    impressions = 8000 + week * random.randint(80, 240)
    ctr = 0.052
    conversion_rate = 0.083
    refund_rate = 0.035
    rating = 4.4
    ad_spend = 180 + week * 8

    if issue == "ctr_drop" and week >= 8:
        ctr = 0.033 - (week - 8) * 0.002
    if issue == "conversion_drop" and week >= 8:
        conversion_rate = 0.049 - (week - 8) * 0.002
    if issue == "refund_high" and week >= 8:
        refund_rate = 0.082 + (week - 8) * 0.004
    if issue == "review_quality" and week >= 8:
        rating = 4.0 - (week - 8) * 0.05
    if issue == "ad_waste" and week >= 8:
        ad_spend = 320 + week * 22
        conversion_rate = 0.046
    if issue == "competitor_gap" and week >= 8:
        ctr = 0.047
        conversion_rate = 0.076

    clicks = int(impressions * ctr)
    orders = max(1, int(clicks * conversion_rate))
    refunds = int(orders * refund_rate)
    revenue = round(orders * random.uniform(18, 58), 2)
    return {
        "sku_id": sku_id,
        "week": week,
        "impressions": impressions,
        "clicks": clicks,
        "ctr": round(ctr, 4),
        "orders": orders,
        "conversion_rate": round(conversion_rate, 4),
        "ad_spend": round(ad_spend, 2),
        "refund_rate": round(refund_rate, 4),
        "rating": round(rating, 2),
        "revenue": revenue,
    }


def main() -> None:
    random.seed(42)
    products: list[dict[str, object]] = []
    metrics: list[dict[str, object]] = []
    reviews: list[dict[str, object]] = []
    competitors: list[dict[str, object]] = []
    orders: list[dict[str, object]] = []
    ground_truth: list[dict[str, object]] = []

    for idx in range(1, 21):
        sku_id = f"SKU{idx:03d}"
        category, base_name = CATEGORIES[(idx - 1) % len(CATEGORIES)]
        issue = ISSUES[(idx - 1) % len(ISSUES)]
        price = round(random.uniform(18.99, 69.99), 2)
        title = f"{base_name.title()} for Home and Travel"
        if issue in {"ctr_drop", "competitor_gap"}:
            title = f"{base_name.title()} Basic Version"

        products.append(
            {
                "sku_id": sku_id,
                "category": category,
                "title": title,
                "price": price,
                "bullet_points": "Durable; Easy to use; Lightweight; Suitable for daily use",
                "target_keywords": f"{base_name}, travel, durable, gift",
            }
        )

        for week in range(1, 13):
            metrics.append(metric_row(sku_id, week, issue))

        for rid in range(1, 41):
            phrase = random.choice(REVIEW_PHRASES[issue])
            negative_limit = 16 if issue in {"review_quality", "refund_high"} else 6
            rating = random.choice([1, 2, 3]) if rid <= negative_limit else random.choice([4, 5])
            reviews.append(
                {
                    "review_id": f"{sku_id}-R{rid:03d}",
                    "sku_id": sku_id,
                    "rating": rating,
                    "review_text": phrase,
                    "review_date": f"2026-0{random.randint(1, 3)}-{random.randint(1, 28):02d}",
                    "label": issue,
                }
            )

        for cid in range(1, 4):
            competitors.append(
                {
                    "sku_id": sku_id,
                    "competitor_id": f"{sku_id}-C{cid}",
                    "competitor_title": f"Premium {base_name.title()} with Clear Size Guide and Warranty",
                    "competitor_price": round(max(9.99, price + random.uniform(-6, 8)), 2),
                    "competitor_rating": round(random.uniform(4.3, 4.8), 2),
                    "competitor_bullets": "Clear use cases; Warranty details; Size guide; Better lifestyle image",
                    "keywords": f"{base_name}, warranty, size guide, premium, quiet",
                }
            )

        for oid in range(1, 25):
            status = random.choice(["delivered", "delivered", "delivered", "refunded"])
            refund_reason = ""
            if status == "refunded":
                refund_reason = random.choice(["size issue", "quality issue", "late delivery", "not as described"])
            orders.append(
                {
                    "order_id": f"{sku_id}-O{oid:03d}",
                    "sku_id": sku_id,
                    "order_date": f"2026-0{random.randint(1, 3)}-{random.randint(1, 28):02d}",
                    "status": status,
                    "refund_reason": refund_reason,
                    "delivery_days": random.randint(3, 15),
                }
            )

        ground_truth.append(
            {
                "sku_id": sku_id,
                "main_issue": ISSUE_CN[issue],
                "issue_key": issue,
                "expected_evidence": random.choice(REVIEW_PHRASES[issue]),
                "expected_action": EXPECTED_ACTION[issue],
            }
        )

    write_csv(DATA_DIR / "products.csv", products)
    write_csv(DATA_DIR / "sku_metrics.csv", metrics)
    write_csv(DATA_DIR / "reviews.csv", reviews)
    write_csv(DATA_DIR / "competitor_listings.csv", competitors)
    write_csv(DATA_DIR / "orders.csv", orders)
    write_csv(DATA_DIR / "ground_truth.csv", ground_truth)
    print(f"Generated dataset in {DATA_DIR}")


if __name__ == "__main__":
    main()
