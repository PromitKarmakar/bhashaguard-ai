"""Create backend/data/metrics.json from the notebook's result CSV files.

The training notebook already writes:
    model_comparison_results.csv  (one row per model)
    dialect_robustness_results.csv (one row per model x dialect)

Confusion matrices are not part of those CSVs, so this mode imports the metric
scores and marks the matrices as unavailable. For a complete dashboard run the
script inside the Colab notebook after training (see README, "Research metrics")
so the confusion matrices are recomputed from the saved models.

Usage (from the repository root):
    python backend/scripts/export_metrics.py \
        --comparison model_comparison_results.csv \
        --dialects dialect_robustness_results.csv \
        --output backend/data/metrics.json
"""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

MODEL_ORDER = ["CNN", "LSTM", "BiLSTM", "GRU", "ELECTRA", "BanglaBERT"]
DIALECT_ORDER = ["Standard Bangla", "Chittagong", "Noakhali", "Barishal"]


def _number(value) -> float | None:
    try:
        if pd.isna(value):
            return None
        return round(float(value), 6)
    except (TypeError, ValueError):
        return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Export notebook results to metrics.json")
    parser.add_argument("--comparison", required=True, help="model_comparison_results.csv")
    parser.add_argument("--dialects", help="dialect_robustness_results.csv")
    parser.add_argument("--output", default="backend/data/metrics.json")
    parser.add_argument("--test-size", type=int, default=None, help="Held-out test rows")
    args = parser.parse_args()

    comparison = pd.read_csv(args.comparison)
    required = {"Model", "Accuracy", "Precision", "Recall", "F1"}
    missing = required - set(comparison.columns)
    if missing:
        raise SystemExit(f"{args.comparison} is missing columns: {sorted(missing)}")

    models = []
    for _, row in comparison.iterrows():
        name = str(row["Model"]).strip()
        models.append(
            {
                "name": name,
                "accuracy": _number(row["Accuracy"]),
                "precision": _number(row["Precision"]),
                "recall": _number(row["Recall"]),
                "f1": _number(row["F1"]),
                "train_seconds": _number(row.get("Training seconds")),
                "inference_seconds": _number(row.get("Inference seconds")),
                "confusion_matrix": None,
                "confusion_matrix_note": (
                    "Not included in the CSV export. Run the Colab export cell to compute it."
                ),
            }
        )

    dialects = []
    if args.dialects:
        dialect_frame = pd.read_csv(args.dialects)
        for _, row in dialect_frame.iterrows():
            dialects.append(
                {
                    "model": str(row["Model"]).strip(),
                    "dialect": str(row["Dialect"]).strip(),
                    "accuracy": _number(row["Accuracy"]),
                    "precision": _number(row["Precision"]),
                    "recall": _number(row["Recall"]),
                    "f1": _number(row["F1"]),
                }
            )

    payload = {
        "status": "ready",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": {
            "comparison_csv": Path(args.comparison).name,
            "dialects_csv": Path(args.dialects).name if args.dialects else None,
        },
        "test_set": {"size": args.test_size, "split": "70/15/15 stratified by original row", "seed": 42},
        "models": sorted(models, key=lambda item: MODEL_ORDER.index(item["name"]) if item["name"] in MODEL_ORDER else 99),
        "dialects": sorted(
            dialects,
            key=lambda item: (
                DIALECT_ORDER.index(item["dialect"]) if item["dialect"] in DIALECT_ORDER else 99,
                MODEL_ORDER.index(item["model"]) if item["model"] in MODEL_ORDER else 99,
            ),
        ),
        "notes": [
            "Scores come from the training notebook evaluation on the held-out Standard Bangla test set.",
            "Dialect rows evaluate the same held-out rows with dialect text; no retraining was performed.",
            "Confusion matrices are only available when exported from the notebook with saved models.",
        ],
    }

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {output} with {len(models)} model rows and {len(dialects)} dialect rows.")


if __name__ == "__main__":
    main()
