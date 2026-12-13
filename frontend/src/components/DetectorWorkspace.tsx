"use client";

import { useEffect, useMemo, useState } from "react";
import { api, errorMessage, isModelLoading } from "@/lib/api";
import type { AnalyzeResponse, DatasetStats, HealthResponse } from "@/lib/types";
import { ResultView } from "./ResultView";
import { Spinner } from "./ui";

const DIALECTS = ["Standard Bangla", "Chittagong", "Noakhali", "Barishal"];

export function DetectorWorkspace() {
  const [text, setText] = useState("");
  const [dialect, setDialect] = useState("Standard Bangla");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modelState, setModelState] = useState<"unknown" | "loading" | "ready" | "error">("unknown");
  const [stats, setStats] = useState<DatasetStats | null>(null);

  useEffect(() => {
    let active = true;
    api
      .health()
      .then((health: HealthResponse) => {
        if (!active) return;
        setModelState(health.model.loaded ? "ready" : health.model.error ? "error" : "loading");
      })
      .catch(() => active && setModelState("error"));
    api
      .datasetStats()
      .then((data) => active && setStats(data))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const samples = useMemo(() => {
    if (!stats) return [];
    return [...stats.samples.abusive, ...stats.samples.non_abusive];
  }, [stats]);

  async function handleAnalyze(attempt = 0) {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Enter some Bangla text to analyze.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await api.analyze(trimmed, dialect, true);
      setResult(response);
      setModelState("ready");
    } catch (err) {
      if (isModelLoading(err) && attempt < 2) {
        window.setTimeout(() => handleAnalyze(attempt + 1), 8000);
        setError("The model is still loading after a cold start. Retrying automatically...");
        setLoading(false);
        return;
      }
      setError(errorMessage(err));
      if (isModelLoading(err)) setModelState("loading");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
      <div className="panel flex h-fit flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Analyze Bangla text</h2>
            <p className="mt-1 text-xs text-slate-500">
              The fine-tuned ELECTRA checkpoint runs on the backend. Nothing is simulated.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] ${
              modelState === "ready"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : modelState === "loading"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                  : modelState === "error"
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                    : "border-white/10 bg-white/5 text-slate-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                modelState === "ready"
                  ? "bg-emerald-400"
                  : modelState === "loading"
                    ? "bg-amber-400"
                    : modelState === "error"
                      ? "bg-rose-400"
                      : "bg-slate-500"
              }`}
            />
            {modelState === "ready"
              ? "Model ready"
              : modelState === "loading"
                ? "Model loading"
                : modelState === "error"
                  ? "Model unavailable"
                  : "Checking model"}
          </span>
        </div>

        <label htmlFor="bangla-input" className="mt-5 text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
          Bangla text
        </label>
        <textarea
          id="bangla-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={6}
          maxLength={2000}
          placeholder="এখানে বাংলা লিখুন..."
          className="bengali-text mt-2 w-full resize-none rounded-xl border border-white/10 bg-navy-950/60 p-4 text-lg text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-brand-blue/60 focus:ring-2 focus:ring-brand-blue/20"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {DIALECTS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setDialect(item)}
                className={`rounded-full border px-3 py-1.5 text-xs transition ${
                  dialect === item
                    ? "border-brand-blue/50 bg-brand-blue/15 text-brand-blue"
                    : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] text-slate-600">{text.length}/2000</span>
        </div>

        <p className="mt-3 text-[11px] leading-5 text-slate-500">
          Dialect is an input tag for your analysis. The model was trained on Standard Bangla; dialect text is
          scored as-is, which is exactly what the dialect robustness study measures.
        </p>

        {samples.length > 0 && (
          <div className="mt-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">
              Try a dataset sample
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {samples.slice(0, 4).map((sample) => (
                <button
                  key={sample.text}
                  type="button"
                  onClick={() => {
                    setText(sample.text);
                    setResult(null);
                  }}
                  className="max-w-full truncate rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-brand-purple/40 hover:text-white"
                  title={sample.text}
                >
                  {sample.label}: {sample.text}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleAnalyze()}
            disabled={loading || !text.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-blue to-brand-purple px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? <Spinner /> : <AnalyzeIcon />}
            {loading ? "Analyzing" : "Analyze text"}
          </button>
          <button
            type="button"
            onClick={() => {
              setText("");
              setResult(null);
              setError(null);
            }}
            className="rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-400 transition hover:border-white/20 hover:text-white"
          >
            Clear
          </button>
          {modelState === "loading" && (
            <span className="text-xs text-amber-300/80">
              Cold start: the checkpoint downloads and loads once, then stays in memory.
            </span>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}
      </div>

      <div>
        {result ? (
          <ResultView result={result} />
        ) : (
          <div className="panel flex h-full min-h-[420px] flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/5">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-7 w-7 text-brand-cyan">
                <path d="M9 11l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12 3l7 4v5c0 4-3 7-7 9-4-2-7-5-7-9V7l7-4z" strokeLinejoin="round" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white">Result panel</h3>
            <p className="max-w-sm text-sm leading-6 text-slate-400">
              Enter text and run an analysis to see the verdict, class probabilities, token-level explanation and
              an optional English translation.
            </p>
            <div className="mt-2 grid w-full max-w-sm gap-2 text-left">
              {["Verdict with confidence percentages", "Influential-word highlighting", "Separate English translation"].map(
                (item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-purple" />
                    {item}
                  </div>
                ),
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AnalyzeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4-4" strokeLinecap="round" />
    </svg>
  );
}
