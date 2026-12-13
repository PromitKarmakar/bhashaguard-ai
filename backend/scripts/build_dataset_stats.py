"""Build dataset statistics for the BhashaGuard AI research dashboard.

Reads the two BIDWESH CSV files that ship with the backend and writes a small
JSON summary consumed by GET /api/research/dataset. Every number in the output
is computed from the CSV files - nothing is hand-written.

Run from the repository root:
    python backend/scripts/build_dataset_stats.py
"""

from __future__ import annotations

import json
import statistics
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
BIDWESH_PATH = ROOT / "backend" / "data" / "bidwesh_dataset.csv"
REGIONAL_PATH = ROOT / "backend" / "data" / "regional_texts.csv"
OUT_PATH = ROOT / "backend" / "app" / "data" / "dataset_stats.json"

DIALECTS = ["Standard Bangla", "Chittagong", "Noakhali", "Barishal"]


def tokens(text: str) -> set[str]:
    return {t for t in str(text).split() if t.strip()}


def jaccard(a: str, b: str) -> float | None:
    ta, tb = tokens(a), tokens(b)
    if not ta or not tb:
        return None
    return len(ta & tb) / len(ta | tb)


def main() -> None:
    bid = pd.read_csv(BIDWESH_PATH, encoding="utf-8")
    reg = pd.read_csv(REGIONAL_PATH, encoding="utf-8")

    if len(bid) != len(reg):
        raise SystemExit("Row count mismatch between the two CSV files.")

    labels = pd.to_numeric(bid["hate speech"], errors="coerce")
    if labels.isna().any():
        raise SystemExit("Non-numeric labels found in 'hate speech'.")

    df = pd.DataFrame(
        {
            "standard": reg["Standard Bangla"].fillna("").astype(str).str.strip(),
            "chittagong": reg["Chittagong"].fillna("").astype(str).str.strip(),
            "noakhali": reg["Noakhali"].fillna("").astype(str).str.strip(),
            "barishal": reg["Barishal"].fillna("").astype(str).str.strip(),
            "label": labels.astype(int),
            "target": bid["target"].fillna("").astype(str).str.strip(),
            "type": bid["type"].fillna("").astype(str).str.strip(),
        }
    )

    total = int(len(df))
    abusive = int((df["label"] == 1).sum())
    non_abusive = int((df["label"] == 0).sum())

    def counts(series: pd.Series) -> list[dict]:
        value_counts = series[series != ""].value_counts()
        return [{"name": str(name), "count": int(count)} for name, count in value_counts.items()]

    dialect_stats = []
    for name, column in [
        ("Standard Bangla", "standard"),
        ("Chittagong", "chittagong"),
        ("Noakhali", "noakhali"),
        ("Barishal", "barishal"),
    ]:
        non_empty = df[column] != ""
        lengths = df.loc[non_empty, column].str.len()
        words = df.loc[non_empty, column].str.split().str.len()
        identical = int((df[column] == df["standard"]).sum())
        overlaps = [jaccard(s, d) for s, d in zip(df["standard"], df[column]) if s and d]
        overlaps = [o for o in overlaps if o is not None]
        dialect_stats.append(
            {
                "name": name,
                "non_empty": int(non_empty.sum()),
                "missing": int(total - non_empty.sum()),
                "mean_chars": round(float(lengths.mean()), 2),
                "mean_words": round(float(words.mean()), 2),
                "identical_to_standard": identical,
                "identical_pct": round(100 * identical / total, 2),
                "mean_token_overlap": round(float(statistics.mean(overlaps)), 4) if overlaps else None,
                "median_token_overlap": round(float(statistics.median(overlaps)), 4) if overlaps else None,
            }
        )

    lengths = df["standard"].str.len()
    words = df["standard"].str.split().str.len()

    def pick_samples(label_value: int, limit: int = 3) -> list[dict]:
        pool = df[(df["label"] == label_value) & (df["standard"].str.len() <= 60) & (df["standard"].str.len() >= 15)]
        pool = pool.drop_duplicates(subset="standard").head(limit)
        return [
            {
                "text": row["standard"],
                "label": "Abusive" if row["label"] == 1 else "Non-abusive",
                "label_value": int(row["label"]),
                "type": row["type"] or None,
                "target": row["target"] or None,
            }
            for _, row in pool.iterrows()
        ]

    stats = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_files": {
            "dataset": "backend/data/bidwesh_dataset.csv",
            "regional": "backend/data/regional_texts.csv",
        },
        "rows": total,
        "classes": [
            {"label": "Non-abusive", "value": 0, "count": non_abusive, "pct": round(100 * non_abusive / total, 2)},
            {"label": "Abusive", "value": 1, "count": abusive, "pct": round(100 * abusive / total, 2)},
        ],
        "text_stats": {
            "mean_chars": round(float(lengths.mean()), 2),
            "median_chars": round(float(lengths.median()), 2),
            "p95_chars": int(lengths.quantile(0.95)),
            "max_chars": int(lengths.max()),
            "mean_words": round(float(words.mean()), 2),
        },
        "targets": counts(df["target"]),
        "types": counts(df["type"]),
        "dialects": dialect_stats,
        "samples": {"abusive": pick_samples(1), "non_abusive": pick_samples(0)},
        "notes": [
            "All values are computed directly from the two BIDWESH CSV files.",
            "target and type are populated for abusive rows only.",
            "Dialect token overlap is the mean Jaccard similarity between whitespace tokens of Standard Bangla and each dialect row.",
        ],
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH}")
    print(json.dumps({k: stats[k] for k in ("rows", "classes", "dialects")}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
