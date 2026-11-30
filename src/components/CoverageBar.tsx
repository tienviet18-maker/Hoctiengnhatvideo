"use client";

import { useLang } from "./LangProvider";

/** "Đã biết 12/40 từ của bài này": thanh xanh (đã biết) + vàng (đang học), kèm chú thích màu. */
export default function CoverageBar({ total, known, learning, pct, dark }: { total: number; known: number; learning: number; pct: number; dark?: boolean }) {
  const { ui } = useLang();
  if (!total) return null;
  const muted = dark ? "#A8B6C8" : "var(--muted)";
  return (
    <div style={{ margin: "4px 0 10px", padding: "10px 12px", borderRadius: 12, background: dark ? "var(--stage2)" : "#F7F9FC", border: dark ? "1px solid var(--stage-border)" : "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 13, fontWeight: 700, color: dark ? "#F1F5F9" : "var(--text)" }}>
        <span style={{ flex: 1, minWidth: 0 }}>{ui.learn.coverage.replace("{k}", String(known)).replace("{n}", String(total))}</span>
        <span style={{ color: pct >= 80 ? "#2F9E6E" : dark ? "#F5C542" : "var(--navy)", fontWeight: 900 }}>{pct}%</span>
      </div>
      <div style={{ display: "flex", height: 6, borderRadius: 99, overflow: "hidden", background: dark ? "rgba(255,255,255,.1)" : "var(--border)", marginTop: 6 }}>
        <span style={{ width: `${(known / total) * 100}%`, background: "#2F9E6E" }} />
        <span style={{ width: `${(learning / total) * 100}%`, background: "#F5C542" }} />
      </div>
      <div style={{ fontSize: 11.5, color: muted, marginTop: 5 }}>{ui.learn.coverageHint}</div>
    </div>
  );
}
