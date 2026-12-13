"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage, formatPercent, formatScore } from "@/lib/api";
import type { MetricsResponse } from "@/lib/types";
import { ModelBarChart } from "./ModelBarChart";
import { ConfusionMatrixView } from "./ConfusionMatrixView";
import { EmptyState, Spinner } from "./ui";

export function ComparisonView() {
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .metrics()
      .then((data) => active && setMetrics(data))
      .catch((err) => active && setError(errorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="panel flex items-center justify-center gap-3 py-20 text-sm text-slate-400">
        <Spinner /> Loading evaluation results...
      </div>
    );
  }

  if (error) {
    return <EmptyState title="Could not load results" description={error} />;
  }

  if (!metrics || metrics.status !== "ready" || metrics.models.length === 0) {
    return (
      <EmptyState
        title="Evaluation results not uploaded yet"
        description={
          <div className="space-y-3 text-left">
            <p>
              The dashboard only displays numbers produced by your training run. To populate it, run the
              notebook evaluation and export the results:
            </p>
            <pre className="overflow-x-auto rounded-lg border border-white/10 bg-navy-950 p-3 font-mono text-[11px] leading-5 text-brand-cyan">
{`python backend/scripts/export_metrics.py \\
  --comparison model_comparison_results.csv \\
  --dialects dialect_robustness_results.csv \\
  --output backend/data/metrics.json`}
            </pre>
            <p className="text-xs text-slate-500">
              Confusion matrices need the saved models; use backend/scripts/export_metrics_colab.py inside
              Colab for the full export.
            </p>
          </div>
        }
      />
    );
  }

  const best = [...metrics.models].sort((a, b) => (b.f1 ?? 0) - (a.f1 ?? 0))[0];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Best F1" value={formatScore(best.f1)} hint={best.name} />
        <SummaryCard
          label="Models compared"
          value={String(metrics.models.length)}
          hint={metrics.models.map((model) => model.name).join(", ")}
        />
        <SummaryCard label="Test rows" value={String(metrics.test_set?.size ?? "-")} hint={metrics.test_set?.split ?? "held-out split"} />
        <SummaryCard label="Best accuracy" value={formatPercent(best.accuracy)} hint={best.name} />
      </div>

      <div className="panel">
        <h2 className="text-base font-semibold text-white">Metric comparison</h2>
        <p className="mt-1 text-xs text-slate-500">
          Accuracy, precision, recall and F1 on the same held-out Standard Bangla test rows.
        </p>
        <div className="mt-4">
          <ModelBarChart models={metrics.models} />
        </div>
      </div>

      <div className="panel">
        <h2 className="text-base font-semibold text-white">Full results table</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-4 font-medium">Model</th>
                <th className="py-2 pr-4 font-medium">Accuracy</th>
                <th className="py-2 pr-4 font-medium">Precision</th>
                <th className="py-2 pr-4 font-medium">Recall</th>
                <th className="py-2 pr-4 font-medium">F1</th>
                <th className="py-2 font-medium">Train time</th>
              </tr>
            </thead>
            <tbody>
              {metrics.models.map((model) => (
                <tr key={model.name} className="border-b border-white/5">
                  <td className="py-2.5 pr-4 font-medium text-slate-100">{model.name}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{formatPercent(model.accuracy, 2)}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{formatScore(model.precision, 4)}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{formatScore(model.recall, 4)}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{formatScore(model.f1, 4)}</td>
                  <td className="py-2.5 font-mono text-xs text-slate-500">
                    {model.train_seconds ? `${model.train_seconds.toFixed(1)}s` : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          Values are copied from your exported metrics.json. They are not recalculated in the browser.
        </p>
      </div>

      <div>
        <h2 className="text-base font-semibold text-white">Confusion matrices</h2>
        <p className="mt-1 text-xs text-slate-500">
          Rows are actual labels, columns are predicted labels. Label order: Non-abusive, Abusive.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {metrics.models.map((model) =>
            model.confusion_matrix ? (
              <ConfusionMatrixView key={model.name} title={model.name} matrix={model.confusion_matrix} />
            ) : (
              <div key={model.name} className="panel">
                <h3 className="text-sm font-semibold text-white">{model.name}</h3>
                <p className="mt-2 text-xs text-slate-500">
                  {model.confusion_matrix_note ?? "Confusion matrix not available in this export."}
                </p>
              </div>
            ),
          )}
        </div>
      </div>

      <div className="panel">
        <h2 className="text-base font-semibold text-white">Notes</h2>
        <ul className="mt-3 space-y-2">
          {(metrics.notes ?? []).map((note) => (
            <li key={note} className="flex gap-2 text-xs leading-5 text-slate-400">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-cyan/60" />
              {note}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-slate-500">
          Missing a model? The comparison expects CNN, LSTM, BiLSTM, GRU and ELECTRA rows in metrics.json.
          See the{" "}
          <Link href="/about" className="text-brand-blue hover:underline">
            methodology notes
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="panel">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 font-mono text-2xl font-semibold text-white">{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
