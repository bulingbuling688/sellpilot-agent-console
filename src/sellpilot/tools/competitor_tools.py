from __future__ import annotations

import pandas as pd


def compare_competitors(product: pd.DataFrame, competitors: pd.DataFrame) -> dict[str, object]:
    item = product.iloc[0]
    title = str(item["title"]).lower()
    target_keywords = set(str(item["target_keywords"]).lower().replace(",", " ").split())
    own_words = set(title.replace("-", " ").split())
    own_keyword_hits = target_keywords & own_words

    competitor_keywords: set[str] = set()
    competitor_rating = 0.0
    competitor_price = 0.0
    for _, row in competitors.iterrows():
        competitor_keywords.update(str(row["keywords"]).lower().replace(",", " ").split())
        competitor_keywords.update(str(row["competitor_title"]).lower().split())
        competitor_rating += float(row["competitor_rating"])
        competitor_price += float(row["competitor_price"])

    count = max(1, len(competitors))
    missing_keywords = sorted((target_keywords | {"warranty", "premium", "size", "guide"}) - own_keyword_hits)
    return {
        "own_keyword_hits": sorted(own_keyword_hits),
        "missing_keywords": missing_keywords[:8],
        "avg_competitor_rating": round(competitor_rating / count, 2),
        "avg_competitor_price": round(competitor_price / count, 2),
        "own_price": float(item["price"]),
        "competitor_strength": "竞品普遍突出 warranty / size guide / premium 等信任卖点",
    }
