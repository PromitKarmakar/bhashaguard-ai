"use client";

import type { AnalyzeResponse } from "@/lib/types";
import { Badge, ConfidenceBar } from "./ui";
import { TokenHighlights } from "./TokenHighlights";
import { TranslationCard } from "./TranslationCard";

export function ResultView({ result }: { result: AnalyzeResponse }) {
  const abusive = result.prediction.label === "Abusive";
  const abusivePct = result.prediction.abusive_probability;
  const nonAbusivePct = result.prediction.non_abusive_probability;

  return (
    <div className="space-y-4">
      <div
        className={`overflow-hidden rounded-2xl border p-5 sm:p-6 ${
          abusive ? "border-rose-500/30 bg-rose-500/[0.07]" : "border-emerald-500/30 bg-emerald-500/[0.06]"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Verdict</p>
            <h2 className={`mt-2 text-3xl font-semibold tracking-tight ${abusive ? "text-rose-300" : "text-emerald-300"}`}>
              {result.prediction.label}
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate-400">
              {abusive
                ? "The model assigns a higher probability to the Abusive class for this text."
                : "The model assigns a higher probability to the Non-abusive class for this text."}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Confidence</p>
            <p className={`font-mono text-2xl ${abusive ? "text-rose-300" : "text-emerald-300"}`}>
              {(result.prediction.confidence * 100).toFixed(2)}%
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <ConfidenceBar value={abusivePct} tone="rose" label="Abusive probability" />
          <ConfidenceBar value={nonAbusivePct} tone="emerald" label="Non-abusive probability" />
        </div>
      </div>

      <div className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Why this verdict</h3>
            <p className="mt-1 text-xs text-slate-500">
              Leave-one-out token ablation on the deployed model. Hover a word for its delta.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/70" />
              Pushes abusive
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-blue/70" />
              Pushes non-abusive
            </span>
          </div>
        </div>

        {result.explanation ? (
          <>
            <div className="mt-4 rounded-xl border border-white/10 bg-navy-950/50 p-4">
              <TokenHighlights text={result.text} tokens={result.explanation.tokens} />
            </div>
            {result.explanation.truncated && (
              <p className="mt-2 text-xs text-amber-300/80">
                Only the first {result.explanation.explained_words} words were explained to keep the request fast.
              </p>
            )}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {result.explanation.top.slice(0, 6).map((token) => (
                <div
                  key={`${token.start}-${token.word}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2"
                >
                  <span className="bengali-text text-sm text-slate-200">{token.word}</span>
                  <span
                    className={`font-mono text-xs ${
                      token.direction === "abusive" ? "text-rose-300" : "text-brand-blue"
                    }`}
                  >
                    {token.delta > 0 ? "+" : ""}
                    {token.delta.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-400">Explanation was skipped for this request.</p>
        )}
      </div>

      <TranslationCard text={result.text} />

      <div className="panel">
        <h3 className="text-sm font-semibold text-white">Run details</h3>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <MetaItem label="Dialect tag" value={result.dialect} />
          <MetaItem label="Model" value={result.meta.model} mono />
          <MetaItem label="Latency" value={`${result.meta.latency_ms} ms`} />
          <MetaItem label="Max tokens" value={String(result.meta.max_length)} />
          <MetaItem label="Model format" value={result.meta.model_format} />
          <MetaItem label="Device" value={result.meta.device} />
        </dl>
        <div className="mt-4 space-y-1.5 border-t border-white/10 pt-4">
          {result.notes.map((note) => (
            <p key={note} className="flex gap-2 text-[11px] leading-5 text-slate-500">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-cyan/60" />
              {note}
            </p>
          ))}
        </div>
        <div className="mt-3">
          <Badge tone="slate">Softmax output, not calibrated certainty</Badge>
        </div>
      </div>
    </div>
  );
}

function MetaItem({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className={`${mono ? "font-mono" : ""} truncate text-slate-200`}>{value}</dd>
    </div>
  );
}
