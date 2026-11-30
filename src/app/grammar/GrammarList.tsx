"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Furigana from "../../components/Furigana";
import { useLang } from "../../components/LangProvider";
import type { FuriganaSegment, JlptLevel } from "../../lib/content-schema";
import { DECK_KEY, useLocalJson, type DeckCard } from "../../lib/store";

interface Row {
  id: string;
  l: JlptLevel;
  p: string;
  pf?: FuriganaSegment[];
  m: string;
  s: number;
}

const LEVELS: JlptLevel[] = ["N5", "N4", "N3", "N2", "N1"];
const LEVEL_COLOR: Record<JlptLevel, string> = { N5: "#2F9E6E", N4: "#2C7BE5", N3: "#8E59D8", N2: "#E08A00", N1: "#D63A3A" };
const EMPTY_DECK: DeckCard[] = [];
const kata2hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const fold = (s: string) => kata2hira(s.normalize("NFKC").toLowerCase()).replace(/[〜～~\s・/]/g, "");

export default function GrammarList({ counts }: { counts: Record<JlptLevel, number> }) {
  const { ui, lang } = useLang();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [level, setLevel] = useState<JlptLevel | "all">("all");
  const [q, setQ] = useState("");
  const deck = useLocalJson<DeckCard[]>(DECK_KEY, EMPTY_DECK);
  const saved = useMemo(() => new Set(deck.filter((c) => c.id.startsWith("g:")).map((c) => c.id.slice(2))), [deck]);

  // Chọn cấp lần trước (tiện mở lại sổ đúng chỗ)
  useEffect(() => {
    try {
      const v = window.localStorage.getItem("vimai-video:grammar-level");
      if (v && (LEVELS as string[]).includes(v)) {
        const t = window.setTimeout(() => setLevel(v as JlptLevel), 0);
        return () => window.clearTimeout(t);
      }
    } catch {
      /* bỏ qua */
    }
  }, []);
  const pickLevel = (l: JlptLevel | "all") => {
    setLevel(l);
    try {
      window.localStorage.setItem("vimai-video:grammar-level", l);
    } catch {
      /* bỏ qua */
    }
  };

  useEffect(() => {
    let off = false;
    fetch(`/grammar/index.${lang}.json`)
      .then((r) => r.json() as Promise<Row[]>)
      .then((x) => !off && setRows(x))
      .catch(() => !off && setRows([]));
    return () => {
      off = true;
    };
  }, [lang]);

  const total = LEVELS.reduce((n, l) => n + counts[l], 0);
  const shown = useMemo(() => {
    if (!rows) return [];
    const k = fold(q.trim());
    return rows.filter((r) => (level === "all" || r.l === level) && (!k || fold(r.p).includes(k) || fold(r.m).includes(k) || (r.pf && fold(r.pf.map((s) => s.reading || s.surface).join("")).includes(k))));
  }, [rows, level, q]);

  return (
    <div className="page">
      <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Link href="/library" aria-label={ui.common.back} style={{ color: "var(--text)", textDecoration: "none", fontSize: 20, width: 32 }}>←</Link>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: "var(--navy)", letterSpacing: "-.02em" }}>{ui.grammar.title}</h1>
      </header>

      <div style={{ marginTop: 14, borderRadius: 18, padding: "16px 16px 14px", color: "#fff", background: "linear-gradient(135deg,#14213D 0%,#1F3864 55%,#2C4F8C 100%)", position: "relative", overflow: "hidden" }}>
        <span aria-hidden lang="ja" style={{ position: "absolute", right: -6, top: -18, fontSize: 96, fontWeight: 900, opacity: 0.08, fontFamily: "'Noto Serif JP', serif" }}>文法</span>
        <div style={{ fontSize: 15, fontWeight: 800 }}>{ui.grammar.heroTitle.replace("{n}", String(total))}</div>
        <div style={{ fontSize: 12.5, color: "#CFDAF0", marginTop: 4, lineHeight: 1.5 }}>{ui.grammar.heroHint}</div>
        <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
          {LEVELS.map((l) => (
            <span key={l} style={{ flex: 1, textAlign: "center", borderRadius: 10, padding: "6px 0", background: "rgba(255,255,255,.1)" }}>
              <span style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#fff" }}>{l}</span>
              <span style={{ display: "block", fontSize: 11, color: "#B9C8E4" }}>{counts[l] || ui.grammar.soon}</span>
            </span>
          ))}
        </div>
      </div>

      <div style={{ position: "relative", marginTop: 14 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" aria-hidden style={{ position: "absolute", left: 12, top: 13 }}>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={ui.grammar.search}
          style={{ width: "100%", height: 44, borderRadius: 12, border: "1px solid var(--border)", padding: "0 14px 0 38px", fontSize: 15, fontFamily: "inherit", background: "#fff" }}
        />
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12, overflowX: "auto", paddingBottom: 2 }}>
        {(["all", ...LEVELS] as const).map((l) => {
          const on = level === l;
          const n = l === "all" ? total : counts[l];
          return (
            <button
              key={l}
              type="button"
              onClick={() => pickLevel(l)}
              style={{
                flexShrink: 0, height: 34, padding: "0 14px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
                border: on ? "1px solid var(--navy)" : "1px solid var(--border)", background: on ? "var(--navy)" : "#fff", color: on ? "#fff" : "var(--text)",
              }}
            >
              {l === "all" ? ui.grammar.all : l} <span style={{ opacity: 0.6, fontWeight: 600 }}>{n}</span>
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 10 }}>
        {rows === null && <p style={{ color: "var(--muted)", fontSize: 14, padding: "16px 0" }}>…</p>}
        {rows && shown.length === 0 && (
          <p style={{ color: "var(--muted)", fontSize: 14, padding: "16px 0", lineHeight: 1.6 }}>
            {level !== "all" && counts[level] === 0 ? ui.grammar.levelSoon.replace("{l}", level) : ui.grammar.empty}
          </p>
        )}
        {shown.map((r, k) => (
          <Link
            key={r.id}
            href={`/grammar/${r.id}`}
            style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 2px", borderBottom: "1px solid var(--border)", textDecoration: "none", color: "inherit" }}
          >
            <span aria-hidden style={{ width: 26, fontSize: 11, fontWeight: 800, color: "var(--muted)", textAlign: "right", flexShrink: 0 }}>{k + 1}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span lang="ja" className="jp" style={{ display: "block", fontSize: 17, fontWeight: 700, lineHeight: 1.8 }}>
                {r.pf ? <Furigana segments={r.pf} /> : r.p}
              </span>
              <span style={{ display: "block", fontSize: 13, color: "var(--muted)", lineHeight: 1.4 }}>{r.m}</span>
            </span>
            <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: "#fff", background: LEVEL_COLOR[r.l], borderRadius: 6, padding: "2px 6px" }}>{r.l}</span>
              {r.s > 0 && <span style={{ fontSize: 11, color: "var(--muted)" }}>🎬 {r.s > 99 ? "99+" : r.s}</span>}
              {saved.has(r.id) && <span style={{ fontSize: 11, color: "#2F9E6E", fontWeight: 700 }}>✓</span>}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
