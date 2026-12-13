# BhashaGuard AI

Bangla Abusive Content Detection with a fine-tuned ELECTRA checkpoint, token-level explanations, regional dialect analysis and a research dashboard built on the BIDWESH dataset.

- **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Recharts
- **Backend:** Python 3.11, FastAPI, PyTorch (CPU), Hugging Face Transformers
- **Deployment:** Vercel (frontend) + Render (backend, private disk recommended)

The application never fabricates predictions, metrics or explanations. The classifier is your trained ELECTRA model, loaded once from a private Hugging Face repository. Research numbers come from your CSV files and from the metrics file exported by your training notebook.

---

## 0. Quick start

```bash
# 1. Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # set HF_REPO_ID and HF_TOKEN
uvicorn app.main:app --port 8000

# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

Open http://localhost:3000, then follow sections 7 and 8 to deploy. If you only read one
thing before deploying: the model ZIP must contain a Hugging Face checkpoint
(`config.json` + weights + tokenizer), and the backend needs at least 2 GB of RAM.

## 1. What the app does

| Feature | Where | How it stays honest |
| --- | --- | --- |
| Bangla text input and analysis | Detector (`/`) | POST `/api/analyze` runs the deployed checkpoint |
| Abusive / Non-abusive prediction with confidence | Detector | Softmax probabilities from the model, labelled as uncalibrated |
| English translation | Detector | Separate POST `/api/translate`; never used by the classifier |
| Explainable AI highlighting | Detector | Leave-one-out token ablation computed per request |
| Model comparison (CNN, LSTM, BiLSTM, GRU, ELECTRA) | `/compare` | Reads `backend/data/metrics.json` exported by your notebook |
| Regional dialect analysis (Standard, Chittagong, Noakhali, Barishal) | `/dataset`, `/research` | Aligned rows from your CSV, scored by the same model |
| Research dashboard (accuracy, precision, recall, F1, confusion matrices) | `/research`, `/compare` | Dataset stats computed from your CSVs; model scores from your export |

### Request flow

```
Browser (Vercel)
   |
   |  POST /api/analyze  { text, dialect, explain }
   v
FastAPI (Render)
   |-- validate text + dialect
   |-- tokenizer -> ELECTRA -> softmax -> label + probabilities
   |-- token ablation: mask each word, re-run, compare probabilities
   v
JSON response -> verdict, bars, highlighted tokens, latency
```

Translation is a separate call and a separate code path. The classification request never includes translated text.

---

## 2. Repository layout

```
bhashaguard-ai/
|-- README.md
|-- .gitignore
|-- backend/
|   |-- app/
|   |   |-- main.py              # FastAPI app, CORS, lifespan
|   |   |-- config.py            # env-driven settings
|   |   |-- model_loader.py      # HF download, unzip, load, inference
|   |   |-- explanation.py       # token ablation
|   |   |-- translation.py       # separate translation provider
|   |   |-- dataset_store.py     # CSV access + stats
|   |   |-- schemas.py           # request/response models
|   |   |-- routers/             # health, analysis, translation, research, dataset
|   |   `-- data/dataset_stats.json
|   |-- data/                    # BIDWESH CSV files (shipped)
|   |-- scripts/
|   |   |-- build_dataset_stats.py
|   |   |-- export_metrics.py
|   |   `-- export_metrics_colab.py
|   |-- requirements.txt
|   |-- render.yaml
|   |-- Dockerfile
|   `-- .env.example
`-- frontend/
    |-- src/app/                 # pages
    |-- src/components/          # UI blocks
    |-- src/lib/                 # API client + types
    |-- package.json
    |-- tailwind.config.ts
    `-- .env.local.example
```

---

## 3. Prerequisites

- Python 3.11+
- Node.js 18.17+ (Node 20 recommended)
- A Hugging Face account
- The trained model archive: `final_abusive_model.zip` (100-500 MB)
- The two CSV files already included in `backend/data/`

---

## 4. Prepare the model archive

The loader expects a Hugging Face transformers checkpoint inside the ZIP:

```
final_abusive_model.zip
`-- final_abusive_model/
    |-- config.json
    |-- model.safetensors        (or pytorch_model.bin)
    |-- tokenizer.json
    |-- tokenizer_config.json
    |-- special_tokens_map.json
    `-- vocab.txt / spiece.model / sentencepiece.bpe.model (as applicable)
```

If your training notebook saved the model with `save_pretrained`, you already have this layout. Zip the **folder**, not the parent directory:

```bash
cd /path/to/parent
zip -r final_abusive_model.zip final_abusive_model
```

### If your ZIP contains a Keras model

A Keras `.keras` or SavedModel export cannot be loaded by this backend, and the Keras text tokenizer is not portable. Re-export from the training environment:

```python
from transformers import AutoModelForSequenceClassification, AutoTokenizer

model.save_pretrained("final_abusive_model")
tokenizer.save_pretrained("final_abusive_model")
```

Then zip that folder. This is a format conversion, not retraining: the weights are unchanged.

### Tokenizer fallback

If the archive has weights but no tokenizer files, set:

```
MODEL_TOKENIZER_FALLBACK=csebuetnlp/banglabert
```

Use the exact tokenizer you trained with. Do not guess: a different vocabulary silently changes every prediction.

---

## 5. Upload to a private Hugging Face repository

1. Create a private model repository, for example `your-username/bhashaguard-electra`.
2. Upload `final_abusive_model.zip` (web UI or `huggingface-cli upload`).
3. Create an access token with **read** access to that repository.
4. Keep the token out of git. Put it in Render's environment variables as `HF_TOKEN`.

Test the download locally before deploying:

```bash
pip install "huggingface_hub==0.24.6"
python -c "from huggingface_hub import hf_hub_download; print(hf_hub_download(repo_id='your-username/bhashaguard-electra', filename='final_abusive_model.zip', token='hf_...'))"
```

The backend downloads the archive once, extracts it to `MODEL_CACHE_DIR` and keeps the model in memory. Requests never trigger training.

---

## 6. Run locally

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # fill in HF_REPO_ID and HF_TOKEN
uvicorn app.main:app --reload --port 8000
```

Open http://localhost:8000/docs for the interactive API. The first request downloads the model; subsequent starts reuse `model_cache/` if the archive signature matches.

### Frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local # keep http://localhost:8000
npm run dev
```

Open http://localhost:3000.

### Regenerate dataset statistics (optional)

The file `backend/app/data/dataset_stats.json` is already generated from your CSVs. If the CSVs change:

```bash
python backend/scripts/build_dataset_stats.py
```

---

## 7. Deploy the backend on Render

### Option A: Blueprint (recommended)

1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint** and select the repository.
3. Render reads `backend/render.yaml` (root directory `backend`).
4. Set the secret values when prompted: `HF_REPO_ID`, `HF_TOKEN`, `CORS_ORIGINS`.
5. Deploy. The health check uses `/api/health`.

The blueprint uses a **Standard** plan and a 5 GB disk mounted at `/var/data`:

- ELECTRA-base in float32 needs roughly 1 GB of RAM. The 512 MB free tier is not enough.
- The disk keeps the extracted checkpoint between deploys, which removes the download delay on restart.
- If you remove the disk, set `MODEL_CACHE_DIR=/tmp/bhashaguard-model`; the model will download again on every cold start.

### Option B: Manual web service

| Setting | Value |
| --- | --- |
| Runtime | Python 3 |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1` |
| Health check path | `/api/health` |
| Root directory | `backend` (if deploying the monorepo) |

Environment variables:

| Variable | Required | Example / default |
| --- | --- | --- |
| `HF_REPO_ID` | Yes | `your-username/bhashaguard-electra` |
| `HF_MODEL_FILENAME` | No | `final_abusive_model.zip` |
| `HF_TOKEN` | Yes (private repo) | `hf_...` |
| `MODEL_CACHE_DIR` | No | `/var/data/model` |
| `MODEL_MAX_LENGTH` | No | `128` |
| `MODEL_DTYPE` | No | `float32` |
| `MODEL_NUM_THREADS` | No | `2` |
| `LABEL_1_IS_ABUSIVE` | No | `true` (verify against your training code) |
| `TRANSLATION_PROVIDER` | No | `google` |
| `CORS_ORIGINS` | No | `https://your-app.vercel.app` or `*` |

### Cold start behaviour

Startup is non-blocking: the API answers `/api/health` immediately and loads the model in the background. `/api/analyze` waits up to 90 seconds for the load, and returns HTTP 503 with `model_loading` if it is still not ready. The frontend retries automatically.

---

## 8. Deploy the frontend on Vercel

1. Push the repository to GitHub.
2. In Vercel, **Add New Project** and import the repository.
3. Set **Root Directory** to `frontend`.
4. Add the environment variable:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `https://bhashaguard-api.onrender.com` (no trailing slash) |

5. Deploy.

`NEXT_PUBLIC_*` variables are inlined at build time. If you change the backend URL, redeploy the frontend.

The backend default `CORS_ORIGINS=*` works because the API does not use cookies. For a locked-down deployment, set `CORS_ORIGINS` to the exact Vercel origin(s), comma-separated.

---

## 9. Research metrics

The dataset statistics (3,061 rows, class balance, target/type counts, dialect divergence) are computed from your CSVs and are always available. **Model scores are not in the CSVs**, so they must come from your notebook run.

### Option A: export from the saved models (recommended, includes confusion matrices)

Run this inside the Colab notebook after training, with the artifacts in `/content/bangla_abusive_artifacts`:

```python
!python export_metrics_colab.py \
    --artifacts /content/bangla_abusive_artifacts \
    --bidwesh "/content/BIDWESH Dataset.csv" \
    --regional "/content/Regional Translated Texts.csv" \
    --electra-path /content/final_abusive_model \
    --output /content/metrics.json
```

`--electra-path` is optional: point it at the extracted ELECTRA folder (the same checkpoint you zip for
the backend) to add an ELECTRA row and ELECTRA dialect scores to the comparison. Omit it if you evaluate
ELECTRA in a separate notebook cell.

Download `metrics.json` and place it at `backend/data/metrics.json`. The script reproduces the notebook's 70/15/15 split (seed 42), evaluates every saved model and writes accuracy, precision, recall, F1, confusion matrices and dialect scores.

### Option B: export from the notebook's result CSVs (no confusion matrices)

```bash
python backend/scripts/export_metrics.py \
  --comparison model_comparison_results.csv \
  --dialects dialect_robustness_results.csv \
  --output backend/data/metrics.json
```

The dashboard then shows the metric scores and marks confusion matrices as unavailable.

Until `metrics.json` exists, `/compare` and the dialect section of `/research` show a setup panel instead of numbers. This is intentional: no placeholder metrics are ever displayed.

---

## 10. API reference

Base URL: your Render service.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Model load state, dataset state, dialect list |
| `POST` | `/api/analyze` | `{ text, dialect?, explain? }` -> label, probabilities, explanation |
| `POST` | `/api/analyze/multi` | Up to 12 texts, used for the four-dialect comparison |
| `POST` | `/api/translate` | `{ text, target? }` -> English translation |
| `GET` | `/api/research/metrics` | Exported metrics or a pending state |
| `GET` | `/api/research/dataset` | Dataset statistics from the CSVs |
| `GET` | `/api/dataset/rows` | `?offset=&limit=&q=&label=` paginated aligned rows |
| `GET` | `/api/dataset/rows/{row_id}` | One row with all four dialect versions |
| `GET` | `/docs` | OpenAPI documentation |

### Example

```bash
curl -X POST https://your-api.onrender.com/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"তুমি খুব খারাপ মানুষ।","dialect":"Standard Bangla","explain":true}'
```

Response shape (abbreviated):

```json
{
  "text": "তুমি খুব খারাপ মানুষ।",
  "dialect": "Standard Bangla",
  "prediction": {
    "label": "Abusive",
    "abusive_probability": 0.98,
    "non_abusive_probability": 0.02,
    "confidence": 0.98
  },
  "explanation": {
    "method": "leave-one-out token ablation",
    "tokens": [{"word": "খারাপ", "delta": 0.41, "direction": "abusive", "weight": 0.62}]
  },
  "meta": {"latency_ms": 180, "model": "final_abusive_model"}
}
```

---

## 11. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `401` / `403` from `hf_hub_download` | Missing or wrong token, or the repo is private | Recreate a read token, confirm `HF_REPO_ID`, redeploy |
| `No transformers config.json found` | ZIP contains a Keras export | Re-export with `save_pretrained` (section 4) |
| `The model archive has no tokenizer files` | Weights-only ZIP | Set `MODEL_TOKENIZER_FALLBACK` to the training tokenizer |
| `503 model_loading` | First request during a cold start | Wait 1-3 minutes; the UI retries automatically |
| Render build runs out of memory | Free tier is 512 MB | Use the Standard plan (2 GB) |
| Render build is very slow | Downloading the CPU torch wheel | Expected on first deploy; later builds use the cache |
| `CORS` errors in the browser console | Origin not allowed | Set `CORS_ORIGINS` to the Vercel domain or `*` |
| Translation returns `502` | Provider unreachable or disabled | Classification still works; retry later or configure LibreTranslate |
| `/compare` shows setup instructions | `metrics.json` missing | Export it (section 9) and redeploy |
| Every prediction looks random | Wrong label mapping | Check `LABEL_1_IS_ABUSIVE` and the model config's `id2label` |

### Verifying the label mapping

The loader reads `id2label` from `config.json` and picks the index whose label contains "abusive", "hate", "offensive", etc. If the config only has `LABEL_0` / `LABEL_1`, it falls back to `LABEL_1_IS_ABUSIVE` (default `true`). Confirm this matches your training script; an inverted flag flips every verdict.

---

## 12. Security and operational notes

- Treat the model ZIP and the Hugging Face token as private. The token belongs in Render's environment variables, never in git.
- The API has no authentication. It is intended as a research demo. Put it behind a gateway or add API keys before exposing it publicly.
- Set `CORS_ORIGINS` to your Vercel domain in production.
- Render's free tier redeploys and sleeps; the model download makes cold starts slow. A paid plan with a disk is the intended setup.
- Translation uses an external provider (`deep-translator` with Google by default). Disable it with `TRANSLATION_PROVIDER=none` if the deployment must not call third-party services.

---

## 13. Research limitations

- The dataset has 3,061 rows and is domain-specific. Scores may not generalize to other Bangla sources.
- The model was trained on Standard Bangla. Dialect inputs are scored as-is; the dialect page measures robustness, not dialect-specific training.
- Softmax confidence is not calibrated.
- Token ablation is a local sensitivity measure, not a causal explanation of intent.
- Translation quality varies and is weakest for dialect text.
- A single train/validation/test split can be unstable. Multi-seed or cross-validation evaluation is recommended for publication.

---

## 14. Scripts and artefacts

| File | Purpose |
| --- | --- |
| `backend/scripts/build_dataset_stats.py` | Recompute `dataset_stats.json` from the CSVs |
| `backend/scripts/export_metrics.py` | Convert notebook result CSVs into `metrics.json` |
| `backend/scripts/export_metrics_colab.py` | Full export from saved models, with confusion matrices |
| `backend/app/data/dataset_stats.json` | Generated dataset statistics used by the dashboard |
| `backend/data/bidwesh_dataset.csv` | BIDWESH rows and labels |
| `backend/data/regional_texts.csv` | Aligned Standard/Chittagong/Noakhali/Barishal text |
