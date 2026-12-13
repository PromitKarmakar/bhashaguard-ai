"""Create backend/data/metrics.json from the saved model artifacts in Colab.

Run this inside the Colab notebook AFTER the training cells have finished and
the artifacts exist in /content/bangla_abusive_artifacts. It reproduces the
notebook's exact 70/15/15 split (seed 42), evaluates every saved model on the
held-out Standard Bangla test rows, computes confusion matrices and dialect
scores, and writes metrics.json.

Usage in Colab:
    !python export_metrics_colab.py \
        --artifacts /content/bangla_abusive_artifacts \
        --bidwesh "/content/BIDWESH Dataset.csv" \
        --regional "/content/Regional Translated Texts.csv" \
        --output /content/metrics.json

Then download metrics.json and place it in backend/data/metrics.json.
"""

from __future__ import annotations

import argparse
import json
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support

DIALECT_COLUMNS = {
    "Standard Bangla": "text_standard",
    "Chittagong": "text_chittagong",
    "Noakhali": "text_noakhali",
    "Barishal": "text_barishal",
}
MODEL_NAMES = ["CNN", "LSTM", "BiLSTM", "GRU", "BanglaBERT"]
SEED = 42


def clean_text(text: str) -> str:
    text = unicodedata.normalize("NFKC", str(text))
    text = pd.Series([text]).str.replace(r"https?://\S+|www\.\S+", " ", regex=True).iloc[0]
    return " ".join(text.split()).strip()


def metric_row(name: str, y_true, y_pred) -> dict:
    precision, recall, f1, _ = precision_recall_fscore_support(y_true, y_pred, average="binary", zero_division=0)
    return {
        "name": name,
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 6),
        "precision": round(float(precision), 6),
        "recall": round(float(recall), 6),
        "f1": round(float(f1), 6),
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=[0, 1]).tolist(),
        "confusion_matrix_labels": ["Non-abusive", "Abusive"],
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--artifacts", required=True)
    parser.add_argument("--bidwesh", required=True)
    parser.add_argument("--regional", required=True)
    parser.add_argument("--output", default="/content/metrics.json")
    parser.add_argument(
        "--electra-path",
        default=None,
        help="Optional path or repo id of the ELECTRA checkpoint to evaluate as well",
    )
    args = parser.parse_args()

    artifacts = Path(args.artifacts)
    bid = pd.read_csv(args.bidwesh, encoding="utf-8")
    regional = pd.read_csv(args.regional, encoding="utf-8")

    data = pd.DataFrame(
        {
            "row_id": np.arange(len(bid)),
            "label": pd.to_numeric(bid["hate speech"], errors="coerce").astype("Int64"),
            "text_standard": regional["Standard Bangla"].fillna("").astype(str).map(clean_text),
            "text_chittagong": regional["Chittagong"].fillna("").astype(str).map(clean_text),
            "text_noakhali": regional["Noakhali"].fillna("").astype(str).map(clean_text),
            "text_barishal": regional["Barishal"].fillna("").astype(str).map(clean_text),
        }
    ).dropna(subset=["label"])
    data["label"] = data["label"].astype(int)
    data = data[data["text_standard"].str.strip().ne("")].reset_index(drop=True)

    from sklearn.model_selection import train_test_split

    train_ids, temp_ids = train_test_split(data["row_id"], test_size=0.30, random_state=SEED, stratify=data["label"])
    val_ids, test_ids = train_test_split(
        temp_ids,
        test_size=0.50,
        random_state=SEED,
        stratify=data.set_index("row_id").loc[temp_ids, "label"],
    )
    test_df = data[data["row_id"].isin(test_ids)].reset_index(drop=True)

    import tensorflow as tf
    from tensorflow.keras.preprocessing.sequence import pad_sequences
    from tensorflow.keras.preprocessing.text import Tokenizer

    x_train = data[data["row_id"].isin(train_ids)]["text_standard"].tolist()
    tokenizer = Tokenizer(num_words=20000, oov_token="<OOV>", filters="")
    tokenizer.fit_on_texts(x_train)

    def encode(texts):
        return pad_sequences(tokenizer.texts_to_sequences(texts), maxlen=100, padding="post", truncating="post")

    models = []
    for name in ["CNN", "LSTM", "BiLSTM", "GRU"]:
        path = artifacts / f"{name.lower()}_model.keras"
        if not path.exists():
            print(f"Skipping {name}: {path} not found")
            continue
        model = tf.keras.models.load_model(path)
        predictions = (model.predict(encode(test_df["text_standard"].tolist()), verbose=0).ravel() >= 0.5).astype(int)
        models.append(metric_row(name, test_df["label"].values, predictions))

    bert_dir = artifacts / "banglabert"
    if bert_dir.exists():
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        device = "cuda" if torch.cuda.is_available() else "cpu"
        bert_tokenizer = AutoTokenizer.from_pretrained(bert_dir)
        bert_model = AutoModelForSequenceClassification.from_pretrained(bert_dir).to(device)
        bert_model.eval()
        encoded = bert_tokenizer(
            test_df["text_standard"].tolist(), truncation=True, padding=True, max_length=128, return_tensors="pt"
        )
        with torch.no_grad():
            logits = bert_model(**{k: v.to(device) for k, v in encoded.items()}).logits
        predictions = torch.softmax(logits, dim=1)[:, 1].cpu().numpy()
        predictions = (predictions >= 0.5).astype(int)
        models.append(metric_row("BanglaBERT", test_df["label"].values, predictions))

    dialects = []
    for dialect_name, column in DIALECT_COLUMNS.items():
        texts = test_df[column].fillna("").astype(str).tolist()
        labels = test_df["label"].values
        valid = np.array([bool(t.strip()) for t in texts])
        texts_valid = [t for t, ok in zip(texts, valid) if ok]
        labels_valid = labels[valid]
        if not texts_valid:
            continue

        for name in ["CNN", "LSTM", "BiLSTM", "GRU"]:
            path = artifacts / f"{name.lower()}_model.keras"
            if not path.exists():
                continue
            model = tf.keras.models.load_model(path)
            predictions = (model.predict(encode(texts_valid), verbose=0).ravel() >= 0.5).astype(int)
            row = metric_row(name, labels_valid, predictions)
            row["dialect"] = dialect_name
            dialects.append(row)

        if bert_dir.exists():
            encoded = bert_tokenizer(texts_valid, truncation=True, padding=True, max_length=128, return_tensors="pt")
            with torch.no_grad():
                logits = bert_model(**{k: v.to(device) for k, v in encoded.items()}).logits
            predictions = (torch.softmax(logits, dim=1)[:, 1].cpu().numpy() >= 0.5).astype(int)
            row = metric_row("BanglaBERT", labels_valid, predictions)
            row["dialect"] = dialect_name
            dialects.append(row)

    electra_model = None
    electra_tokenizer = None
    if args.electra_path:
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        device = "cuda" if torch.cuda.is_available() else "cpu"
        electra_tokenizer = AutoTokenizer.from_pretrained(args.electra_path, use_fast=True)
        electra_model = AutoModelForSequenceClassification.from_pretrained(args.electra_path).to(device)
        electra_model.eval()

        encoded = electra_tokenizer(
            test_df["text_standard"].tolist(), truncation=True, padding=True, max_length=128, return_tensors="pt"
        )
        with torch.no_grad():
            logits = electra_model(**{k: v.to(device) for k, v in encoded.items()}).logits
        predictions = (torch.softmax(logits, dim=1)[:, 1].cpu().numpy() >= 0.5).astype(int)
        models.append(metric_row("ELECTRA", test_df["label"].values, predictions))

        for dialect_name, column in DIALECT_COLUMNS.items():
            texts = test_df[column].fillna("").astype(str).tolist()
            labels = test_df["label"].values
            valid = np.array([bool(t.strip()) for t in texts])
            texts_valid = [t for t, ok in zip(texts, valid) if ok]
            labels_valid = labels[valid]
            if not texts_valid:
                continue
            encoded = electra_tokenizer(
                texts_valid, truncation=True, padding=True, max_length=128, return_tensors="pt"
            )
            with torch.no_grad():
                logits = electra_model(**{k: v.to(device) for k, v in encoded.items()}).logits
            predictions = (torch.softmax(logits, dim=1)[:, 1].cpu().numpy() >= 0.5).astype(int)
            row = metric_row("ELECTRA", labels_valid, predictions)
            row["dialect"] = dialect_name
            dialects.append(row)

    payload = {
        "status": "ready",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": {"artifacts": str(artifacts), "notebook_split_seed": SEED},
        "test_set": {
            "size": int(len(test_df)),
            "split": "70/15/15 stratified by original row",
            "seed": SEED,
        },
        "models": models,
        "dialects": dialects,
        "notes": [
            "Scores are computed from the saved models on the held-out Standard Bangla test rows.",
            "Dialect scores use the same held-out rows with dialect text; no retraining.",
            "Confusion matrices use the label order [Non-abusive, Abusive].",
        ],
    }

    output = Path(args.output)
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {output} ({len(models)} models, {len(dialects)} dialect rows)")


if __name__ == "__main__":
    main()
