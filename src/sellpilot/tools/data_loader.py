from __future__ import annotations

from pathlib import Path

import pandas as pd


ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = ROOT / "data"


def load_table(name: str, data_dir: Path | None = None) -> pd.DataFrame:
    directory = data_dir or DATA_DIR
    path = directory / name
    if not path.exists():
        raise FileNotFoundError(f"Missing data file: {path}")
    return pd.read_csv(path)


def load_sku_bundle(sku_id: str, data_dir: Path | None = None) -> dict[str, pd.DataFrame]:
    products = load_table("products.csv", data_dir)
    metrics = load_table("sku_metrics.csv", data_dir)
    reviews = load_table("reviews.csv", data_dir)
    competitors = load_table("competitor_listings.csv", data_dir)
    orders = load_table("orders.csv", data_dir)
    truth = load_table("ground_truth.csv", data_dir)

    product = products[products["sku_id"] == sku_id]
    if product.empty:
        raise ValueError(f"Unknown sku_id: {sku_id}")

    return {
        "product": product,
        "metrics": metrics[metrics["sku_id"] == sku_id].sort_values("week"),
        "reviews": reviews[reviews["sku_id"] == sku_id],
        "competitors": competitors[competitors["sku_id"] == sku_id],
        "orders": orders[orders["sku_id"] == sku_id],
        "ground_truth": truth[truth["sku_id"] == sku_id],
    }


def list_skus(data_dir: Path | None = None) -> list[str]:
    products = load_table("products.csv", data_dir)
    return products["sku_id"].astype(str).tolist()
