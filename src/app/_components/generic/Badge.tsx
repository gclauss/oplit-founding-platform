type BadgeTone = "green" | "amber" | "red" | "rule" | "neutral";

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: BadgeTone }) {
  const cls = tone === "neutral" ? "badge" : `badge ${tone}`;
  return <span className={cls}>{children}</span>;
}

/** Maps a 0..1 confidence to a tone + label. */
export function confidenceTone(confidence: number): BadgeTone {
  if (confidence >= 0.8) return "green";
  if (confidence >= 0.6) return "amber";
  return "red";
}
