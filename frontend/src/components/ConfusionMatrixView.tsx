"use client";

export function ConfusionMatrixView({
  title,
  matrix,
  labels = ["Non-abusive", "Abusive"],
}: {
  title: string;
  matrix: number[][];
  labels?: string[];
}) {
  const flat = matrix.flat();
  const max = Math.max(...flat, 1);

  return (
    <div className="panel">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <div className="mt-3 overflow-hidden rounded-xl border border-white/10">
        <div className="grid grid-cols-[90px_1fr_1fr] bg-white/[0.04] text-[11px] text-slate-400">
          <div className="px-3 py-2" />
          {labels.map((label) => (
            <div key={label} className="px-3 py-2 text-center font-medium">
              {label}
            </div>
          ))}
        </div>
        {matrix.map((row, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-[90px_1fr_1fr] border-t border-white/5 text-sm">
            <div className="flex items-center px-3 py-2 text-[11px] text-slate-400">{labels[rowIndex]}</div>
            {row.map((value, colIndex) => {
              const correct = rowIndex === colIndex;
              const intensity = Math.min(0.85, 0.08 + (value / max) * 0.75);
              return (
                <div
                  key={colIndex}
                  className="m-1 rounded-lg py-3 text-center font-mono text-base"
                  style={{
                    background: correct
                      ? `rgba(52, 211, 153, ${intensity})`
                      : `rgba(244, 63, 94, ${intensity * 0.9})`,
                    color: intensity > 0.45 ? "#05070F" : "#e2e8f0",
                  }}
                  title={`${labels[rowIndex]} actual, ${labels[colIndex]} predicted: ${value}`}
                >
                  {value}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Correct predictions sit on the diagonal. Green cells are correct, red cells are errors.
      </p>
    </div>
  );
}
