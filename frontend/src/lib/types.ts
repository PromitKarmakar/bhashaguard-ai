export type Prediction = {
  label: "Abusive" | "Non-abusive" | string;
  predicted_index: number;
  abusive_probability: number;
  non_abusive_probability: number;
  confidence: number;
  probabilities: Record<string, number>;
};

export type ExplanationToken = {
  word: string;
  start: number;
  end: number;
  delta: number;
  direction: "abusive" | "non-abusive";
  weight: number;
};

export type Explanation = {
  method: string;
  method_code: string;
  base_probability: number | null;
  mask_token: string | null;
  word_count: number;
  explained_words: number;
  truncated: boolean;
  tokens: ExplanationToken[];
  top: ExplanationToken[];
  note: string;
};

export type AnalyzeMeta = {
  model: string;
  model_format: string;
  source: string;
  latency_ms: number;
  max_length: number;
  device: string;
  label_map: Record<string, string>;
};

export type AnalyzeResponse = {
  text: string;
  dialect: string;
  prediction: Prediction;
  explanation: Explanation | null;
  meta: AnalyzeMeta;
  notes: string[];
};

export type MultiAnalyzeItem = {
  text: string;
  dialect: string;
  prediction: Prediction;
};

export type MultiAnalyzeResponse = {
  items: MultiAnalyzeItem[];
  latency_ms: number;
  meta: AnalyzeMeta;
};

export type TranslationResponse = {
  text: string;
  translation: string;
  source_lang: string;
  target_lang: string;
  provider: string;
  cached: boolean;
  note: string;
};

export type ModelStatus = {
  loaded: boolean;
  loading: boolean;
  error: string | null;
  loaded_at: string | null;
  load_seconds: number | null;
  model_name: string;
  model_format: string;
  source: string;
  labels: Record<string, string>;
  abusive_index: number;
  device: string;
};

export type HealthResponse = {
  status: string;
  service: string;
  version: string;
  environment: string;
  model: ModelStatus;
  dataset: { loaded: boolean; rows: number; error: string | null };
  dialects: string[];
};

export type ConfusionMatrix = number[][];

export type ModelMetric = {
  name: string;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  train_seconds?: number | null;
  inference_seconds?: number | null;
  confusion_matrix?: ConfusionMatrix | null;
  confusion_matrix_labels?: string[];
  confusion_matrix_note?: string;
};

export type DialectMetric = {
  model: string;
  dialect: string;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  confusion_matrix?: ConfusionMatrix | null;
};

export type MetricsResponse = {
  status: "ready" | "pending" | "invalid";
  message?: string;
  generated_at?: string;
  source?: Record<string, unknown>;
  test_set?: { size?: number; split?: string; seed?: number };
  models: ModelMetric[];
  dialects: DialectMetric[];
  notes?: string[];
  required_files?: string[];
};

export type DatasetSample = {
  text: string;
  label: string;
  label_value: number;
  type?: string | null;
  target?: string | null;
};

export type DatasetStats = {
  status?: string;
  generated_at?: string;
  rows: number;
  classes: { label: string; value: number; count: number; pct: number }[];
  text_stats: {
    mean_chars: number;
    median_chars: number;
    p95_chars: number;
    max_chars: number;
    mean_words: number;
  };
  targets: { name: string; count: number }[];
  types: { name: string; count: number }[];
  dialects: {
    name: string;
    non_empty: number;
    missing: number;
    mean_chars: number;
    mean_words: number;
    identical_to_standard: number;
    identical_pct: number;
    mean_token_overlap: number | null;
    median_token_overlap: number | null;
  }[];
  samples: { abusive: DatasetSample[]; non_abusive: DatasetSample[] };
  notes?: string[];
};

export type DatasetRow = {
  row_id: number;
  standard: string;
  dialects: Record<string, string>;
  label: string;
  label_value: number;
  type: string | null;
  target: string | null;
};

export type DatasetRowsResponse = {
  items: DatasetRow[];
  total: number;
  offset: number;
  limit: number;
};

export type ApiErrorPayload = {
  error_code?: string;
  message?: string;
  detail?: string;
};
