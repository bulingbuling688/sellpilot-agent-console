from __future__ import annotations

import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parents[1]
OUTPUTS = WORKSPACE / "outputs"
sys.path.insert(0, str(ROOT / "src"))

from sellpilot.agents.sku_diagnosis_agent import SkuDiagnosisAgent


def main() -> None:
    OUTPUTS.mkdir(parents=True, exist_ok=True)
    agent = SkuDiagnosisAgent()
    for sku_id in ["SKU001", "SKU003", "SKU005"]:
        report = agent.diagnose(sku_id).report_markdown
        path = OUTPUTS / f"sellpilot-{sku_id}-diagnosis.md"
        path.write_text(report, encoding="utf-8")
        print(path)


if __name__ == "__main__":
    main()
