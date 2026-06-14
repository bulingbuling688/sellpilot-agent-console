from __future__ import annotations

import argparse
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
sys.path.insert(0, str(SRC))

from sellpilot.agents.sku_diagnosis_agent import SkuDiagnosisAgent


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sku", default="SKU001")
    args = parser.parse_args()
    agent = SkuDiagnosisAgent()
    diagnosis = agent.diagnose(args.sku)
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:
        pass
    print(diagnosis.report_markdown)


if __name__ == "__main__":
    main()
