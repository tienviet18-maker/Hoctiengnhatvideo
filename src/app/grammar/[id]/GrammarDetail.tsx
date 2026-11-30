"use client";

import Link from "next/link";
import Furigana from "../../../components/Furigana";
import ScenePlay, { playClip } from "../../../components/ScenePlay";
import { useLang } from "../../../components/LangProvider";
import { useDocTitle } from "../../../components/DocTitle";
import type { FuriganaSegment, JlptLevel } from "../../../lib/content-schema";
import type { GrammarEntry } from "../../../lib/grammar";
import { pickText } from "../../../lib/i18n";
import { slimTranslations, type Scene } from "../../../lib/learn";
import { DECK_KEY, loadDeck, saveDeck, useLocalJson, type DeckCard } from "../../../lib/store";
import { FREE_DECK_CARDS } from "../../../lib/access";

const LEVEL_COLOR: Record<JlptLevel, string> = { N5: "#2F9E6E", N4: "#2C7BE5", N3: "#8E59D8", N2: "#E08A00", N1: "#D63A3A" };
const EMPTY_DECK: DeckCard[] = [];
type Brief = { id: string; pattern: string; pf?: FuriganaSegment[] };

const box: React.CSSProperties = { background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 14px", marginTop: 12 };
const label: React.CSSProperties = { fontSize: 11.5, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--muted)" };

export default function GrammarDetail({ g, nav }: { g: GrammarEntry; nav: { prev?: Brief; next?: Brief; index?: number; total?: number } }) {
  const { ui, lang, profile } = useLang();
  useDocTitle(g.pattern);
  const deck = useLocalJson<DeckCard[]>(DECK_KEY, EMPTY_DECK);
  const cardId = `g:${g.id}`;
  const saved = deck.some((c) => c.id === cardId);
  const full = !saved && !profile.vip && deck.length >= FREE_DECK_CARDS;
  const freeScenes = g.scenes.filter((s) => !s.vip && s.ja) as (Scene & { lv: JlptLevel })[];
  const more = Math.max(0, g.sceneTotal - freeScenes.length);

  const save = () => {
    if (saved || full) return;
    const d = loadDeck();
    const ex = g.ex[0];
    d.push({
      id: cardId, word: g.pattern, reading: "", meanings: g.m, level: g.level, sourceId: "grammar",
      due: Date.now(), interval: 0, ease: 2.5, reps: 0, kind: "grammar",
      ...(g.pf ? { wordFuri: g.pf } : {}),
      example: { ja: ex.ja, t: slimTranslations(ex.t, lang), f: ex.f },
      ...(freeScenes[0] ? { scene: { ...freeScenes[0], t: slimTranslations(freeScenes[0].t ?? {}, lang) } } : {}),
    });
    saveDeck(d);
  };

  // Lời giải thích có chen chữ Nhật: mọi kanji đều có furigana
  const rich = (text: string) =>
    (text.includes("⟦") ? text.split(/⟦(.+?)⟧/) : text.split(/([\u3040-\u30ff\u4e00-\u9fff々〜～ー（）]+)/)).map((part, k) =>
      g.jf?.[part] ? <span key={k} lang="ja" className="jp"><Furigana segments={g.jf[part]} /></span> : part,
    );

  const jp = (f: FuriganaSegment[] | undefined, text: string) => (f ? <Furigana segments={f} /> : text);

  return (
    <div className="page" style={{ paddingBottom: 40 }}>
      <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Link href="/grammar" aria-label={ui.common.back} style={{ color: "var(--text)", textDecoration: "none", fontSize: 20, width: 32 }}>←</Link>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}>{ui.grammar.title}</span>
        {nav.index && <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--muted)" }}>{g.level} · {nav.index}/{nav.total}</span>}
      </header>

      <div style={{ marginTop: 14, borderRadius: 18, padding: "18px 16px", background: "linear-gradient(135deg,#FFF8E6 0%,#FDEFEF 100%)", border: "1px solid #F2DFB5" }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: "#fff", background: LEVEL_COLOR[g.level], borderRadius: 6, padding: "3px 8px" }}>{g.level}</span>
        <h1 lang="ja" className="jp" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.7, marginTop: 6, color: "#14213D" }}>{jp(g.pf, g.pattern)}</h1>
        <div style={{ fontSize: 17, fontWeight: 700, color: "var(--navy)" }}>{pickText(g.m, lang)}</div>
        {g.conn && (
          <div style={{ marginTop: 12, background: "#fff", borderRadius: 10, padding: "8px 12px", border: "1px dashed #E8C98A" }}>
            <span style={label}>{ui.grammar.conn}</span>
            <div lang="ja" className="jp" style={{ fontSize: 16, fontWeight: 700, marginTop: 2, lineHeight: 1.8 }}>{jp(g.cf, g.conn)}</div>
          </div>
        )}
        <button
          type="button"
          onClick={save}
          disabled={saved}
          style={{ marginTop: 12, width: "100%", height: 44, borderRadius: 12, border: 0, cursor: saved ? "default" : "pointer", fontFamily: "inherit", fontWeight: 800, fontSize: 14, background: saved ? "#2F9E6E" : "var(--navy)", color: "#fff" }}
        >
          {saved ? `✓ ${ui.grammar.saved}` : full ? ui.vip.deckFull.replace("{n}", String(FREE_DECK_CARDS)) : `＋ ${ui.grammar.save}`}
        </button>
      </div>

      <div style={box}>
        <div style={label}>{ui.grammar.explain}</div>
        <p style={{ fontSize: 15, lineHeight: 2, marginTop: 4 }}>{rich(pickText(g.e, lang))}</p>
      </div>

      <h2 style={{ fontSize: 16, fontWeight: 800, margin: "20px 0 0" }}>{ui.grammar.examples}</h2>
      {g.ex.map((x, k) => (
        <div key={k} style={{ ...box, display: "flex", gap: 12, alignItems: "flex-start" }}>
          <button
            type="button"
            aria-label={ui.grammar.play}
            disabled={!x.audio}
            onClick={() => x.audio && playClip(x.audio)}
            style={{ width: 40, height: 40, borderRadius: "50%", border: 0, background: x.audio ? "var(--navy)" : "var(--border)", color: "#fff", cursor: x.audio ? "pointer" : "default", flexShrink: 0, marginTop: 4, display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff" aria-hidden><path d="M8 5.5v13l11-6.5z" /></svg>
          </button>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span lang="ja" className="jp" style={{ display: "block", fontSize: 18, lineHeight: 2 }}><Furigana segments={x.f} /></span>
            <span style={{ display: "block", fontSize: 14, color: "var(--muted)", lineHeight: 1.5 }}>{pickText(x.t, lang)}</span>
          </span>
        </div>
      ))}

      {g.n && pickText(g.n, lang) && (
        <div style={{ ...box, background: "#FFF6F5", borderColor: "#F4C7C2" }}>
          <div style={{ ...label, color: "#B91C2B" }}>⚠ {ui.grammar.note}</div>
          <p style={{ fontSize: 14.5, lineHeight: 2, marginTop: 4 }}>{rich(pickText(g.n, lang))}</p>
        </div>
      )}

      <h2 style={{ fontSize: 16, fontWeight: 800, margin: "22px 0 0" }}>🎬 {ui.grammar.realScenes}</h2>
      <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{ui.grammar.realScenesHint}</p>
      {freeScenes.length === 0 && more === 0 && <p style={{ fontSize: 13.5, color: "var(--muted)", marginTop: 8, lineHeight: 1.6 }}>{ui.grammar.noScenes}</p>}
      {freeScenes.map((s) => (
        <ScenePlay key={`${s.id}:${s.i}`} scene={s} word="" />
      ))}
      {more > 0 && (
        <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 10 }}>{ui.grammar.moreScenes.replace("{n}", String(more))}</p>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
        {nav.prev ? (
          <Link href={`/grammar/${nav.prev.id}`} className="card" style={{ flex: 1, textDecoration: "none", color: "inherit", padding: "10px 12px" }}>
            <span style={{ display: "block", fontSize: 11.5, color: "var(--muted)" }}>← {ui.grammar.prev}</span>
            <span lang="ja" className="jp" style={{ display: "block", fontSize: 15, fontWeight: 700, lineHeight: 1.8 }}>{jp(nav.prev.pf, nav.prev.pattern)}</span>
          </Link>
        ) : <span style={{ flex: 1 }} />}
        {nav.next ? (
          <Link href={`/grammar/${nav.next.id}`} className="card" style={{ flex: 1, textDecoration: "none", color: "inherit", padding: "10px 12px", textAlign: "right" }}>
            <span style={{ display: "block", fontSize: 11.5, color: "var(--muted)" }}>{ui.grammar.next} →</span>
            <span lang="ja" className="jp" style={{ display: "block", fontSize: 15, fontWeight: 700, lineHeight: 1.8 }}>{jp(nav.next.pf, nav.next.pattern)}</span>
          </Link>
        ) : <span style={{ flex: 1 }} />}
      </div>
    </div>
  );
}
