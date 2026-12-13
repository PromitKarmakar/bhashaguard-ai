"use client";

import type { ExplanationToken } from "@/lib/types";

export function TokenHighlights({ text, tokens }: { text: string; tokens: ExplanationToken[] }) {
  if (!tokens.length) {
    return <p className="bengali-text text-lg text-slate-300">{text}</p>;
  }

  const sorted = [...tokens].sort((a, b) => a.start - b.start);
  const segments: { text: string; token?: ExplanationToken }[] = [];
  let cursor = 0;

  for (const token of sorted) {
    if (token.start > cursor) {
      segments.push({ text: text.slice(cursor, token.start) });
    }
    segments.push({ text: text.slice(token.start, token.end), token });
    cursor = Math.max(cursor, token.end);
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return (
    <p className="bengali-text text-lg leading-10 text-slate-200">
      {segments.map((segment, index) => {
        if (!segment.token) {
          return <span key={index}>{segment.text}</span>;
        }
        const abusive = segment.token.direction === "abusive";
        const intensity = Math.min(0.85, 0.12 + segment.token.weight * 1.6);
        const background = abusive
          ? `rgba(244, 63, 94, ${intensity})`
          : `rgba(59, 130, 246, ${intensity})`;
        return (
          <span
            key={index}
            title={`${segment.token.word} - ${abusive ? "pushes towards Abusive" : "pushes towards Non-abusive"} (delta ${segment.token.delta.toFixed(4)})`}
            style={{
              background,
              borderRadius: 6,
              padding: "1px 3px",
              boxDecorationBreak: "clone",
              WebkitBoxDecorationBreak: "clone",
              cursor: "help",
            }}
          >
            {segment.text}
          </span>
        );
      })}
    </p>
  );
}
