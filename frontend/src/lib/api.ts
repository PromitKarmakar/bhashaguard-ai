import type {
  AnalyzeResponse,
  DatasetRowsResponse,
  DatasetStats,
  HealthResponse,
  MetricsResponse,
  MultiAnalyzeResponse,
  TranslationResponse,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  code: string;
  detail?: string;

  constructor(status: number, message: string, code = "request_failed", detail?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

type FastApiError = { detail: string | { error_code?: string; message?: string; detail?: string } };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "ngrok-skip-browser-warning": "1",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "Could not reach the API. Check that the backend is running and CORS allows this origin.",
      "network_error",
    );
  }

  if (!response.ok) {
    let code = `http_${response.status}`;
    let message = `Request failed with status ${response.status}.`;
    let detail: string | undefined;

    try {
      const body = (await response.json()) as FastApiError;
      if (typeof body.detail === "string") {
        message = body.detail;
      } else if (body.detail && typeof body.detail === "object") {
        code = body.detail.error_code ?? code;
        message = body.detail.message ?? message;
        detail = body.detail.detail;
      }
    } catch {
      // keep default message
    }
    throw new ApiError(response.status, message, code, detail);
  }

  return (await response.json()) as T;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export const api = {
  baseUrl: API_BASE,
  health: () => request<HealthResponse>("/api/health"),
  analyze: (text: string, dialect: string, explain = true) =>
    post<AnalyzeResponse>("/api/analyze", { text, dialect, explain }),
  analyzeMulti: (items: { text: string; dialect: string }[], explain = false) =>
    post<MultiAnalyzeResponse>("/api/analyze/multi", { items, explain }),
  translate: (text: string) => post<TranslationResponse>("/api/translate", { text, target: "en" }),
  metrics: () => request<MetricsResponse>("/api/research/metrics"),
  datasetStats: () => request<DatasetStats>("/api/research/dataset"),
  datasetRows: (params: { offset: number; limit: number; q?: string; label?: number }) => {
    const search = new URLSearchParams({ offset: String(params.offset), limit: String(params.limit) });
    if (params.q) search.set("q", params.q);
    if (params.label !== undefined) search.set("label", String(params.label));
    return request<DatasetRowsResponse>(`/api/dataset/rows?${search.toString()}`);
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

export function isModelLoading(error: unknown): boolean {
  return error instanceof ApiError && (error.code === "model_loading" || error.status === 503);
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatScore(value: number | null | undefined, digits = 3): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return value.toFixed(digits);
}