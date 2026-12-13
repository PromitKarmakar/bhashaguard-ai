"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { DatasetRow, MultiAnalyzeResponse } from "@/lib/types";
import { Badge, ConfidenceBar, EmptyState, Spinner } from "./ui";

const DIALECT_ORDER = ["Standard Bangla", "Chittagong", "Noakhali", "Barishal"];

export function DatasetExplorer() {
  const [rows, setRows] = useState<DatasetRow[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [query, setQuery] = useState("");
  const [label, setLabel] = useState<"" | "0" | "1">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<DatasetRow | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [multi, setMulti] = useState<MultiAnalyzeResponse | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const initialLoad = useRef(false);

  const limit = 10;

  useEffect(() => {
    if (initialLoad.current) return;
    initialLoad.current = true;
    load(0, "", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load(nextOffset: number, nextQuery = query, nextLabel = label) {
    setLoading(true);
    setError(null);
    try {
      const data = await api.datasetRows({
        offset: nextOffset,
        limit,
        q: nextQuery || undefined,
        label: nextLabel === "" ? undefined : Number(nextLabel),
      });
      setRows(data.items);
      setTotal(data.total);
      setOffset(nextOffset);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function analyzeRow(row: DatasetRow) {
    setSelected(row);
    setMulti(null);
    setAnalyzeError(null);
    setAnalyzing(true);
    try {
      const items = DIALECT_ORDER.map((dialect) => ({
        text: row.dialects[dialect] || row.standard,
        dialect,
      })).filter((item) => item.text.trim());
      const response = await api.analyzeMulti(items);
      setMulti(response);
    } catch (err) {
      setAnalyzeError(errorMessage(err));
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="panel">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") load(0);
            }}
            placeholder="Search Bangla text..."
            className="bengali-text w-full rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2 text-sm outline-none focus:border-brand-blue/60"
          />
          <select
            value={label}
            onChange={(event) => {
              const value = event.target.value as "" | "0" | "1";
              setLabel(value);
              load(0, query, value);
            }}
            className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-slate-300 outline-none"
          >
            <option value="">All labels</option>
            <option value="1">Abusive</option>
            <option value="0">Non-abusive</option>
          </select>
          <button
            type="button"
            onClick={() => load(0)}
            className="rounded-lg bg-brand-blue px-4 py-2 text-sm font-medium text-white transition hover:brightness-110"
          >
            Search
          </button>
        </div>

        <p className="mt-3 text-[11px] text-slate-500">
          Content warning: this is an abusive-language research dataset. Rows are shown unedited.
        </p>

        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3 font-medium">ID</th>
                <th className="py-2 pr-3 font-medium">Standard Bangla</th>
                <th className="py-2 pr-3 font-medium">Label</th>
                <th className="py-2 font-medium">Type</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.row_id}
                  onClick={() => analyzeRow(row)}
                  className="cursor-pointer border-b border-white/5 transition hover:bg-white/[0.04]"
                >
                  <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">{row.row_id}</td>
                  <td className="bengali-text max-w-md py-2.5 pr-3 text-slate-200">
                    <span className="line-clamp-2">{row.standard}</span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <Badge tone={row.label_value === 1 ? "rose" : "emerald"}>{row.label}</Badge>
                  </td>
                  <td className="py-2.5 text-xs text-slate-400">{row.type ?? "-"}</td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                    No rows match this search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => load(Math.max(0, offset - limit))}
            disabled={loading || offset === 0}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-slate-500">
            {loading ? <Spinner className="h-3 w-3" /> : `${offset + 1}-${Math.min(offset + limit, total)} of ${total}`}
          </span>
          <button
            type="button"
            onClick={() => load(offset + limit)}
            disabled={loading || offset + limit >= total}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      <div className="panel h-fit">
        {!selected ? (
          <EmptyState
            title="Select a row"
            description="Click any dataset row to inspect its four aligned dialect versions and run the model on each one. This is a real cross-dialect comparison using the same held-out text."
          />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Row {selected.row_id}</p>
                <h3 className="mt-1 text-base font-semibold text-white">Aligned dialect versions</h3>
              </div>
              <Badge tone={selected.label_value === 1 ? "rose" : "emerald"}>{selected.label}</Badge>
            </div>

            <div className="space-y-3">
              {DIALECT_ORDER.map((dialect) => (
                <div key={dialect} className="rounded-xl border border-white/10 bg-navy-950/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-brand-cyan">{dialect}</span>
                    <span className="text-[10px] text-slate-600">
                      {selected.dialects[dialect]?.length ?? 0} chars
                    </span>
                  </div>
                  <p className="bengali-text mt-1 text-sm leading-7 text-slate-200">
                    {selected.dialects[dialect] || "-"}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => analyzeRow(selected)}
              disabled={analyzing}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-blue to-brand-purple px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {analyzing ? <Spinner /> : <CompareIcon />}
              {analyzing ? "Scoring four dialects" : "Analyze all four dialects"}
            </button>

            {analyzeError && <p className="text-xs text-rose-300">{analyzeError}</p>}

            {multi && (
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Model output per dialect
                </h4>
                {multi.items.map((item) => (
                  <div key={item.dialect} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-300">{item.dialect}</span>
                      <Badge tone={item.prediction.label === "Abusive" ? "rose" : "emerald"}>
                        {item.prediction.label}
                      </Badge>
                    </div>
                    <div className="mt-2">
                      <ConfidenceBar value={item.prediction.abusive_probability} tone="rose" label="Abusive" />
                    </div>
                    <div className="mt-2">
                      <ConfidenceBar
                        value={item.prediction.non_abusive_probability}
                        tone="emerald"
                        label="Non-abusive"
                      />
                    </div>
                  </div>
                ))}
                <p className="text-[11px] leading-5 text-slate-500">
                  Latency {multi.latency_ms} ms - same model, four text variants, no retraining.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function CompareIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <path d="M8 7h12m0 0-3-3m3 3-3 3M16 17H4m0 0 3 3m-3-3 3-3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
