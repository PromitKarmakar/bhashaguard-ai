"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { TranslationResponse } from "@/lib/types";
import { Spinner } from "./ui";

export function TranslationCard({
  text,
  disabled,
}: {
  text: string;
  disabled?: boolean;
}) {
  const [translation, setTranslation] = useState<TranslationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleTranslate() {
    setLoading(true);
    setError(null);
    try {
      setTranslation(await api.translate(text));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white">English translation</h3>
          <p className="mt-1 text-xs text-slate-500">
            Separate service. The classifier never sees this translation.
          </p>
        </div>
        <button
          type="button"
          onClick={handleTranslate}
          disabled={disabled || loading || !text.trim()}
          className="inline-flex items-center gap-2 rounded-lg border border-brand-purple/40 bg-brand-purple/10 px-3 py-2 text-xs font-medium text-brand-purple transition hover:bg-brand-purple/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? <Spinner className="h-3.5 w-3.5" /> : <TranslateIcon />}
          {loading ? "Translating" : "Translate to English"}
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {translation && (
        <div className="mt-3 rounded-xl border border-white/10 bg-navy-950/60 p-4">
          <p className="text-base leading-7 text-slate-100">{translation.translation}</p>
          <p className="mt-2 text-[11px] text-slate-500">
            Provider: {translation.provider}
            {translation.cached ? " (cached)" : ""} - translation may be imperfect for dialect text.
          </p>
        </div>
      )}
    </div>
  );
}

function TranslateIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
      <path d="M4 5h8M8 3v2c0 4-2 7-4 8m2-5c1 3 4 5 6 5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 20l4-9 4 9m-6.7-3h5.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
