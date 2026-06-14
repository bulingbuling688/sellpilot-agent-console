from __future__ import annotations

from collections import Counter

import pandas as pd


THEMES = {
    "尺码/规格": ["size", "dimension", "fit", "small", "large"],
    "质量/材质": ["quality", "broke", "material", "cheap", "scratch"],
    "物流/包装": ["delivery", "late", "packaging", "damaged", "arrived"],
    "描述不符": ["not as described", "did not match", "confusing", "missing"],
    "价格/信任": ["price", "warranty", "trust", "details", "hesitated"],
    "广告相关性": ["keyword", "ad", "searched", "relevant"],
}


def classify_review(text: str) -> str:
    lower = text.lower()
    for theme, keywords in THEMES.items():
        if any(keyword in lower for keyword in keywords):
            return theme
    return "其他"


def summarize_reviews(reviews: pd.DataFrame) -> dict[str, object]:
    if reviews.empty:
        return {"negative_count": 0, "themes": [], "examples": []}
    negative = reviews[reviews["rating"] <= 3].copy()
    negative["theme"] = negative["review_text"].map(classify_review)
    counts = Counter(negative["theme"].tolist())
    examples = (
        negative[["theme", "review_text"]]
        .drop_duplicates()
        .head(6)
        .to_dict(orient="records")
    )
    return {
        "negative_count": int(len(negative)),
        "themes": [{"theme": theme, "count": count} for theme, count in counts.most_common()],
        "examples": examples,
    }
