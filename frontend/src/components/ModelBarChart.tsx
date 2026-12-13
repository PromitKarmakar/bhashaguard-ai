"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ModelMetric } from "@/lib/types";

const colors = ["#3B82F6", "#8B5CF6", "#22D3EE", "#F472B6"];

export function ModelBarChart({ models }: { models: ModelMetric[] }) {
  const data = models.map((model) => ({
    name: model.name,
    Accuracy: model.accuracy ?? 0,
    Precision: model.precision ?? 0,
    Recall: model.recall ?? 0,
    F1: model.f1 ?? 0,
  }));

  const metrics = ["Accuracy", "Precision", "Recall", "F1"];

  return (
    <div className="h-[340px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
          <XAxis dataKey="name" stroke="#94a3b8" tick={{ fill: "#94a3b8", fontSize: 12 }} />
          <YAxis domain={[0, 1]} stroke="#94a3b8" tick={{ fill: "#94a3b8", fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            contentStyle={{
              background: "#0C1329",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 12,
              color: "#e2e8f0",
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {metrics.map((metric, index) => (
            <Bar key={metric} dataKey={metric} fill={colors[index]} radius={[4, 4, 0, 0]} maxBarSize={26} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
