from __future__ import annotations

import sys
import unittest
from pathlib import Path

import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sellpilot.agents.sku_diagnosis_agent import SkuDiagnosisAgent
from sellpilot.tools.data_loader import DATA_DIR, list_skus


class SellPilotTests(unittest.TestCase):
    def test_dataset_shape(self) -> None:
        self.assertEqual(len(pd.read_csv(DATA_DIR / "products.csv")), 20)
        self.assertEqual(len(pd.read_csv(DATA_DIR / "reviews.csv")), 800)
        self.assertEqual(len(pd.read_csv(DATA_DIR / "competitor_listings.csv")), 60)
        self.assertEqual(len(pd.read_csv(DATA_DIR / "sku_metrics.csv")), 240)

    def test_diagnosis_matches_ground_truth(self) -> None:
        truth = pd.read_csv(DATA_DIR / "ground_truth.csv").set_index("sku_id")
        agent = SkuDiagnosisAgent()
        mismatches: list[str] = []
        for sku_id in list_skus():
            diagnosis = agent.diagnose(sku_id)
            expected = truth.loc[sku_id, "main_issue"]
            if diagnosis.main_issue != expected:
                mismatches.append(f"{sku_id}: expected {expected}, got {diagnosis.main_issue}")
        self.assertEqual(mismatches, [])

    def test_report_contains_evidence_and_actions(self) -> None:
        diagnosis = SkuDiagnosisAgent().diagnose("SKU001")
        self.assertGreaterEqual(len(diagnosis.evidence), 3)
        self.assertGreaterEqual(len(diagnosis.actions), 2)
        self.assertGreaterEqual(len(diagnosis.trace), 6)
        self.assertIn("证据链", diagnosis.report_markdown)
        self.assertIn("优化动作", diagnosis.report_markdown)
        self.assertIn("Agent 执行链路", diagnosis.report_markdown)


if __name__ == "__main__":
    unittest.main()
