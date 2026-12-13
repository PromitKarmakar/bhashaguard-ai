"""Access to the BIDWESH research dataset.

The two CSV files ship with the backend. They are read once at startup and
served through the API so the web app can explore aligned dialect rows and
show real dataset statistics.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

from .config import Settings, get_settings

DIALECT_COLUMNS = {
    "Standard Bangla": "Standard Bangla",
    "Chittagong": "Chittagong",
    "Noakhali": "Noakhali",
    "Barishal": "Barishal",
}

LABEL_NAMES = {0: "Non-abusive", 1: "Abusive"}


class DatasetError(RuntimeError):
    pass


class DatasetStore:
    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self._frame: pd.DataFrame | None = None
        self._stats: dict[str, Any] | None = None
        self._error: str | None = None

    # ------------------------------------------------------------------
    @property
    def loaded(self) -> bool:
        return self._frame is not None

    @property
    def error(self) -> str | None:
        return self._error

    def load(self) -> None:
        try:
            bidwesh = pd.read_csv(self.settings.dataset_path, encoding="utf-8")
            regional = pd.read_csv(self.settings.regional_path, encoding="utf-8")
        except Exception as exc:  # noqa: BLE001
            self._error = f"Could not read the dataset CSV files: {exc}"
            return

        if len(bidwesh) != len(regional):
            self._error = "Dataset and regional CSV files have different row counts."
            return

        labels = pd.to_numeric(bidwesh["hate speech"], errors="coerce")
        if labels.isna().any():
            self._error = "The 'hate speech' column contains non-numeric values."
            return

        frame = pd.DataFrame(
            {
                "standard": regional["Standard Bangla"].fillna("").astype(str).str.strip(),
                "Chittagong": regional["Chittagong"].fillna("").astype(str).str.strip(),
                "Noakhali": regional["Noakhali"].fillna("").astype(str).str.strip(),
                "Barishal": regional["Barishal"].fillna("").astype(str).str.strip(),
                "label_value": labels.astype(int),
                "target": bidwesh["target"].fillna("").astype(str).str.strip(),
                "type": bidwesh["type"].fillna("").astype(str).str.strip(),
            }
        )
        frame.insert(0, "row_id", range(len(frame)))
        self._frame = frame

    def stats(self) -> dict[str, Any]:
        if self._stats is not None:
            return self._stats
        path = Path(self.settings.dataset_stats_path)
        if not path.exists():
            self._stats = {"status": "unavailable", "message": "dataset_stats.json is missing."}
            return self._stats
        try:
            self._stats = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            self._stats = {"status": "unavailable", "message": f"Could not read dataset stats: {exc}"}
        return self._stats

    # ------------------------------------------------------------------
    def count(self) -> int:
        return 0 if self._frame is None else int(len(self._frame))

    def get_row(self, row_id: int) -> dict[str, Any] | None:
        if self._frame is None or row_id < 0 or row_id >= len(self._frame):
            return None
        row = self._frame.iloc[int(row_id)]
        return self._row_payload(row)

    def list_rows(
        self,
        offset: int = 0,
        limit: int = 20,
        query: str | None = None,
        label: int | None = None,
    ) -> dict[str, Any]:
        if self._frame is None:
            return {"items": [], "total": 0, "offset": offset, "limit": limit}

        frame = self._frame
        if label in (0, 1):
            frame = frame[frame["label_value"] == int(label)]
        if query:
            needle = str(query).strip()
            mask = pd.Series(False, index=frame.index)
            for column in ("standard", "Chittagong", "Noakhali", "Barishal"):
                mask |= frame[column].str.contains(needle, case=False, regex=False, na=False)
            frame = frame[mask]

        total = int(len(frame))
        offset = max(0, offset)
        limit = max(1, min(int(limit), 50))
        page = frame.iloc[offset : offset + limit]

        items = [self._row_payload(row) for _, row in page.iterrows()]
        return {"items": items, "total": total, "offset": offset, "limit": limit}

    def _row_payload(self, row: pd.Series) -> dict[str, Any]:
        label_value = int(row["label_value"])
        return {
            "row_id": int(row["row_id"]),
            "standard": row["standard"],
            "dialects": {
                "Standard Bangla": row["standard"],
                "Chittagong": row["Chittagong"],
                "Noakhali": row["Noakhali"],
                "Barishal": row["Barishal"],
            },
            "label": LABEL_NAMES.get(label_value, str(label_value)),
            "label_value": label_value,
            "type": row["type"] or None,
            "target": row["target"] or None,
        }


store = DatasetStore()
