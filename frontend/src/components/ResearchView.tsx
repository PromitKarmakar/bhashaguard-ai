"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, errorMessage, formatPercent, formatScore } from "@/lib/api";
import type { DatasetStats, MetricsResponse } from "@/lib/types";
import { ConfusionMatrixView } from "./ConfusionMatrixView";
import { EmptyState, Spinner } from "./ui";

const DIALECT_COLORS: Record<string, string> = {
  "Standard Bangla": "#3B82F6",
  Chittagong: "#8B5CF6",
  Noakhali: "#22D3EE",
  Barishal: "#F472B6",
};

export function ResearchView() {
  const [stats, setStats] = useState<DatasetStats | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.datasetStats(), api.metrics()])
      .then(([statsData, metricsData]) => {
        if (!active) return;
        setStats(statsData);
        setMetrics(metricsData);
      })
      .catch((err) => active && setError(errorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="panel flex items-center justify-center gap-3 py-20 text-sm text-slate-400">
        <Spinner /> Loading dataset statistics...
      </div>
    );
  }

  if (error || !stats) {
    return <EmptyState title="Dataset unavailable" description={error ?? "No dataset statistics returned."} />;
  }

  const classData = stats.classes.map((item) => ({
    name: item.label,
    value: item.count,
    pct: item.pct,
  }));

  const targetData = stats.targets.map((item) => ({ name: item.name, count: item.count }));
  const typeData = stats.types.slice(0, 8).map((item) => ({ name: item.name, count: item.count }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total rows" value={stats.rows.toLocaleString()} hint="Aligned across four dialect columns" />
        <StatCard
          label="Abusive share"
          value={formatPercent((stats.classes.find((c) => c.value === 1)?.count ?? 0) / stats.rows)}
          hint={`${stats.classes.find((c) => c.value === 1)?.count ?? 0} labelled rows`}
        />
        <StatCard label="Mean length" value={`${stats.text_stats.mean_chars} chars`} hint={`${stats.text_stats.mean_words} words on average`} />
        <StatCard label="Max length" value={`${stats.text_stats.max_chars} chars`} hint={`95th percentile: ${stats.text_stats.p95_chars}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="panel">
          <h2 className="text-base font-semibold text-white">Class distribution</h2>
          <p className="mt-1 text-xs text-slate-500">Binary label from the BIDWESH hate speech column.</p>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={classData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {classData.map((entry) => (
                    <Cell key={entry.name} fill={entry.name === "Abusive" ? "#F43F5E" : "#34D399"} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "#0C1329",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {classData.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="text-slate-400">{item.name}</span>
                <span className="font-mono text-slate-200">
                  {item.value.toLocaleString()} ({item.pct.toFixed(2)}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <h2 className="text-base font-semibold text-white">Abuse targets</h2>
          <p className="mt-1 text-xs text-slate-500">
            Populated for abusive rows only. An individual target dominates the dataset.
          </p>
          <div className="mt-3 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={targetData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={118}
                  stroke="#94a3b8"
                  tick={{ fill: "#cbd5e1", fontSize: 11 }}
                  tickFormatter={(value: string) => value.replace(/_/g, " / ")}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{
                    background: "#0C1329",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#8B5CF6" radius={[0, 4, 4, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="panel">
        <h2 className="text-base font-semibold text-white">Abuse type distribution</h2>
        <p className="mt-1 text-xs text-slate-500">Top eight type labels; the long tail is omitted from the chart.</p>
        <div className="mt-3 h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={typeData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" horizontal={false} />
              <XAxis type="number" stroke="#94a3b8" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="name"
                width={170}
                stroke="#94a3b8"
                tick={{ fill: "#cbd5e1", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
                contentStyle={{
                  background: "#0C1329",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="count" fill="#3B82F6" radius={[0, 4, 4, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel">
        <h2 className="text-base font-semibold text-white">Dialect coverage and divergence</h2>
        <p className="mt-1 text-xs text-slate-500">
          Token overlap is the mean Jaccard similarity between Standard Bangla and each dialect row. Lower values
          mean the dialect wording differs more from the standard text.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.dialects.map((dialect) => (
            <div key={dialect.name} className="rounded-xl border border-white/10 bg-navy-950/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-200">{dialect.name}</span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: DIALECT_COLORS[dialect.name] ?? "#64748b" }}
                />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-white">
                {dialect.mean_token_overlap !== null ? `${(dialect.mean_token_overlap * 100).toFixed(1)}%` : "-"}
              </p>
              <p className="text-[11px] text-slate-500">mean token overlap</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(dialect.mean_token_overlap ?? 0) * 100}%`,
                    background: DIALECT_COLORS[dialect.name] ?? "#64748b",
                  }}
                />
              </div>
              <div className="mt-3 space-y-1 text-[11px] text-slate-500">
                <div className="flex justify-between">
                  <span>Rows</span>
                  <span className="font-mono text-slate-300">{dialect.non_empty}</span>
                </div>
                <div className="flex justify-between">
                  <span>Mean chars</span>
                  <span className="font-mono text-slate-300">{dialect.mean_chars}</span>
                </div>
                <div className="flex justify-between">
                  <span>Identical to standard</span>
                  <span className="font-mono text-slate-300">{dialect.identical_pct}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <DialectMetrics metrics={metrics} />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel">
          <h2 className="text-base font-semibold text-white">Best model confusion matrix</h2>
          <p className="mt-1 text-xs text-slate-500">Held-out Standard Bangla test rows.</p>
          <div className="mt-3">
            <BestConfusion metrics={metrics} />
          </div>
        </div>
        <div className="panel">
          <h2 className="text-base font-semibold text-white">Methodology</h2>
          <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-400">
            <li>- Split: 70/15/15 stratified by original row, seed 42. Dialect variants of one row never cross splits.</li>
            <li>- Training text: Standard Bangla. Evaluation: held-out Standard Bangla plus dialect variants of the same rows.</li>
            <li>- Metrics: accuracy, precision, recall, F1 (binary, positive class = Abusive).</li>
            <li>- Explanations: leave-one-out token ablation on the deployed checkpoint, not attention rollout.</li>
            <li>- Translation: external service, called separately, never used for classification.</li>
          </ul>
          <div className="mt-4">
            <Link
              href="/compare"
              className="text-xs font-medium text-brand-blue hover:underline"
            >
              Open the full model comparison
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="panel">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 font-mono text-2xl font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function BestConfusion({ metrics }: { metrics: MetricsResponse | null }) {
  const best = metrics?.models?.length
    ? [...metrics.models].sort((a, b) => (b.f1 ?? 0) - (a.f1 ?? 0))[0]
    : null;
  if (!best || !best.confusion_matrix) {
    return (
      <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-500">
        {metrics?.status === "pending"
          ? "Upload metrics.json to display the confusion matrix."
          : "This export does not include a confusion matrix."}
      </div>
    );
  }
  return <ConfusionMatrixView title={best.name} matrix={best.confusion_matrix} />;
}

function DialectMetrics({ metrics }: { metrics: MetricsResponse | null }) {
  if (!metrics || metrics.status !== "ready" || !metrics.dialects?.length) {
    return (
      <div className="panel">
        <h2 className="text-base font-semibold text-white">Cross-dialect robustness</h2>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          Dialect scores appear after metrics.json is uploaded. They evaluate the same held-out rows with dialect
          text and no retraining.
        </p>
      </div>
    );
  }

  const dialects = ["Standard Bangla", "Chittagong", "Noakhali", "Barishal"];
  const models = Array.from(new Set(metrics.dialects.map((d) => d.model)));
  const data = dialects.map((dialect) => {
    const row: Record<string, string | number> = { dialect };
    for (const model of models) {
      const match = metrics.dialects.find((d) => d.dialect === dialect && d.model === model);
      row[model] = match?.f1 ?? 0;
    }
    return row;
  });

  return (
    <div className="panel">
      <h2 className="text-base font-semibold text-white">Cross-dialect robustness</h2>
      <p className="mt-1 text-xs text-slate-500">
        F1 on the same held-out rows after replacing Standard Bangla with each dialect. No retraining.
      </p>
      <div className="mt-4 h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
            <XAxis dataKey="dialect" stroke="#94a3b8" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <YAxis domain={[0, 1]} stroke="#94a3b8" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
              contentStyle={{
                background: "#0C1329",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 12,
                fontSize: 12,
              }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {models.map((model, index) => (
              <Bar
                key={model}
                dataKey={model}
                fill={["#3B82F6", "#8B5CF6", "#22D3EE", "#F472B6", "#F59E0B"][index % 5]}
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-slate-500">
              <th className="py-2 pr-3 font-medium">Dialect</th>
              {models.map((model) => (
                <th key={model} className="py-2 pr-3 font-medium">
                  {model} F1
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dialects.map((dialect) => (
              <tr key={dialect} className="border-b border-white/5">
                <td className="py-2 pr-3 text-slate-300">{dialect}</td>
                {models.map((model) => {
                  const match = metrics.dialects.find((d) => d.dialect === dialect && d.model === model);
                  return (
                    <td key={model} className="py-2 pr-3 font-mono text-slate-400">
                      {formatScore(match?.f1, 3)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Accuracy for each dialect is also available in metrics.json; this chart uses F1 for comparability.
      </p>
    </div>
  );
}
