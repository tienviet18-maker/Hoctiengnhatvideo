"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { FuriganaSegment, Translations, VocabItem } from "../lib/content-schema";
import { pickText } from "../lib/i18n";
import { alignWord } from "../lib/furigana";
import { chunkSentence, clozeSplit, roundPoints, wordKey, type Scene } from "../lib/learn";
import { addToDeck, GAMES_KEY, loadDeck, saveGameScore, useLocalJson } from "../lib/store";
import { FREE_DECK_CARDS } from "../lib/access";
import { sfx } from "../lib/sfx";
import Furigana from "./Furigana";
import { useLang } from "./LangProvider";

export interface GameLine {
  ja: string;
  f: FuriganaSegment[];
  t: Translations;
  vocab: VocabItem[];
}

type Round =
  | { kind: "listen"; line: number; options: { text: string; ok: boolean }[] }
  | { kind: "cloze"; line: number; word: VocabItem; before: FuriganaSegment[]; after: FuriganaSegment[]; options: VocabItem[] }
  | { kind: "match"; pairs: { v: VocabItem; line: number }[]; right: number[] }
  | { kind: "order"; line: number; chunks: FuriganaSegment[][]; shuffled: number[] };

const LIMIT_MS: Record<Round["kind"], number> = { listen: 15000, cloze: 15000, match: 30000, order: 30000 };
const ROUNDS = 8;

function shuffle<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const text = (f: FuriganaSegment[]) => f.map((s) => s.surface).join("");

/** Dựng các lượt chơi từ câu của bài. Trả [] khi bài quá ít dữ liệu để chơi. */
export function buildRounds(lines: GameLine[], lang: Parameters<typeof pickText>[1], canListen: boolean): Round[] {
  const pool: { v: VocabItem; line: number }[] = [];
  const seen = new Set<string>();
  lines.forEach((l, line) => {
    for (const v of l.vocab) {
      const k = wordKey(v.word, v.reading);
      if (seen.has(k) || !pickText(v.meanings, lang)) continue;
      seen.add(k);
      pool.push({ v, line });
    }
  });
  const withTr = lines.map((l, i) => ({ i, tr: pickText(l.t, lang) })).filter((x) => x.tr && lines[x.i].ja.length >= 4);

  const listen = (): Round | null => {
    if (!canListen || withTr.length < 3) return null;
    const [a, b, c] = shuffle(withTr);
    if (a.tr === b.tr || a.tr === c.tr || b.tr === c.tr) return null;
    return { kind: "listen", line: a.i, options: shuffle([{ text: a.tr, ok: true }, { text: b.tr, ok: false }, { text: c.tr, ok: false }]) };
  };
  const cloze = (): Round | null => {
    for (const p of shuffle(pool)) {
      const split = clozeSplit(lines[p.line].f, p.v.word);
      if (!split || p.v.word.length < 1) continue;
      const others = shuffle(pool.filter((o) => o.v.word !== p.v.word && pickText(o.v.meanings, lang) !== pickText(p.v.meanings, lang))).slice(0, 3);
      if (others.length < 2) return null;
      return { kind: "cloze", line: p.line, word: p.v, ...split, options: shuffle([p.v, ...others.map((o) => o.v)]) };
    }
    return null;
  };
  const match = (): Round | null => {
    const picks: { v: VocabItem; line: number }[] = [];
    const means = new Set<string>();
    for (const p of shuffle(pool)) {
      const m = pickText(p.v.meanings, lang);
      if (means.has(m)) continue;
      means.add(m);
      picks.push(p);
      if (picks.length === 4) break;
    }
    if (picks.length < 4) return null;
    return { kind: "match", pairs: picks, right: shuffle([0, 1, 2, 3]) };
  };
  const order = (): Round | null => {
    for (const i of shuffle(lines.map((_, k) => k))) {
      const l = lines[i];
      if (l.ja.length > 40) continue;
      const chunks = chunkSentence(l.f, 6, l.vocab.map((v) => v.word));
      if (chunks.length < 3) continue;
      let shuffled = shuffle(chunks.map((_, k) => k));
      if (shuffled.every((x, k) => x === k)) shuffled = [...shuffled.slice(1), shuffled[0]];
      return { kind: "order", line: i, chunks, shuffled };
    }
    return null;
  };

  const plan = [listen, cloze, match, order, cloze, listen, order, match, cloze, listen, order];
  const out: Round[] = [];
  const usedLines = new Set<string>();
  for (const make of plan) {
    if (out.length >= ROUNDS) break;
    // Thử vài lần để tránh lặp đúng một câu/một từ
    for (let tries = 0; tries < 4; tries++) {
      const r = make();
      if (!r) break;
      const key = r.kind === "match" ? `m${tries}${out.length}` : r.kind === "cloze" ? `c${r.word.word}` : `${r.kind}${r.line}`;
      if (usedLines.has(key)) continue;
      usedLines.add(key);
      out.push(r);
      break;
    }
  }
  return out.length >= 4 ? out : [];
}

/** Có đủ dữ liệu để mở thử thách không (dùng ở trang cha để ẩn/hiện thẻ mời chơi). */
export function canPlay(lines: GameLine[]): boolean {
  const words = new Set(lines.flatMap((l) => l.vocab.map((v) => v.word)));
  return lines.length >= 3 && words.size >= 4;
}

function Word({ v }: { v: VocabItem }) {
  return <Furigana segments={alignWord(v.word, v.reading)} />;
}

export default function QuickGame({
  id,
  lines,
  playLine,
  sceneOf,
  onClose,
  overlay,
}: {
  id: string;
  lines: GameLine[];
  /** Phát audio câu thứ i (truyện: đoạn audio; video: tua video tới câu đó) */
  playLine?: (i: number) => void;
  /** Cảnh gốc của câu i, để lưu kèm thẻ ôn từ sai */
  sceneOf?: (i: number) => Scene;
  onClose: () => void;
  /** true: phủ toàn màn (trang truyện); false: nằm dưới video */
  overlay?: boolean;
}) {
  const { ui, lang, profile } = useLang();
  const [rounds, setRounds] = useState<Round[]>(() => buildRounds(lines, lang, !!playLine));
  const [ri, setRi] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [feedback, setFeedback] = useState<null | { ok: boolean; pts: number; timeUp?: boolean }>(null);
  const [missed, setMissed] = useState<{ v: VocabItem; line: number }[]>([]);
  const [done, setDone] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const [savedMissed, setSavedMissed] = useState(false);
  // Lượt hiện tại
  const [picked, setPicked] = useState<number | null>(null);
  const [orderAns, setOrderAns] = useState<number[]>([]);
  const [matchLeft, setMatchLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [matchErr, setMatchErr] = useState(0);
  const [shake, setShake] = useState<string | null>(null);
  const [left, setLeft] = useState(1);
  const startRef = useRef(0);
  const bests = useLocalJson<Record<string, number>>(GAMES_KEY, {});
  const best = bests[id] ?? 0;

  const round = rounds[ri];
  const limit = round ? LIMIT_MS[round.kind] : 1;

  // Bắt đầu lượt: đặt giờ, tự phát câu cho lượt nghe/xếp câu
  useEffect(() => {
    if (!round || done) return;
    startRef.current = Date.now();
    const t = window.setTimeout(() => {
      setLeft(1);
      setPicked(null);
      setOrderAns([]);
      setMatchLeft(null);
      setMatched([]);
      setMatchErr(0);
    }, 0);
    return () => window.clearTimeout(t);
  }, [ri, round, done]);

  // Đồng hồ: hết giờ là tính sai
  useEffect(() => {
    if (!round || feedback || done) return;
    const iv = window.setInterval(() => {
      const frac = 1 - (Date.now() - startRef.current) / limit;
      setLeft(Math.max(0, frac));
      if (frac <= 0) {
        window.clearInterval(iv);
        finishRound(false, true);
      }
    }, 100);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ri, feedback, done, round, limit]);

  const addMissed = (items: { v: VocabItem; line: number }[]) =>
    setMissed((m) => {
      const have = new Set(m.map((x) => wordKey(x.v.word, x.v.reading)));
      return [...m, ...items.filter((x) => !have.has(wordKey(x.v.word, x.v.reading)))];
    });

  function finishRound(ok: boolean, timeUp = false) {
    if (feedback) return;
    const msLeft = Math.max(0, limit - (Date.now() - startRef.current));
    const nextCombo = ok ? combo + 1 : 0;
    const pts = ok ? roundPoints(msLeft, limit, nextCombo) : 0;
    setCombo(nextCombo);
    setBestCombo((b) => Math.max(b, nextCombo));
    if (ok) {
      setCorrect((c) => c + 1);
      setScore((s) => s + pts);
      sfx.ok(nextCombo);
    } else {
      sfx.bad();
      if (round?.kind === "cloze") addMissed([{ v: round.word, line: round.line }]);
      if (round?.kind === "listen" || round?.kind === "order") addMissed(lines[round.line].vocab.slice(0, 2).map((v) => ({ v, line: round.line })));
    }
    setFeedback({ ok, pts, timeUp });
  }

  const next = () => {
    setFeedback(null);
    if (ri + 1 >= rounds.length) {
      setDone(true);
      setNewBest(saveGameScore(id, score));
      sfx.finish();
    } else setRi(ri + 1);
  };

  // Đúng thì tự sang lượt sau; sai thì chờ người chơi đọc đáp án
  useEffect(() => {
    if (!feedback?.ok) return;
    const t = window.setTimeout(next, 1300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedback]);

  const restart = () => {
    setRounds(buildRounds(lines, lang, !!playLine));
    setRi(0);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setCorrect(0);
    setMissed([]);
    setDone(false);
    setNewBest(false);
    setSavedMissed(false);
    setFeedback(null);
  };

  const saveMissed = () => {
    let room = profile.vip ? Infinity : FREE_DECK_CARDS - loadDeck().length;
    for (const m of missed) {
      if (room <= 0) break;
      if (addToDeck(m.v, id, sceneOf?.(m.line))) room--;
    }
    setSavedMissed(true);
  };

  /* ---------- Giao diện ---------- */
  const stage: CSSProperties = overlay
    ? { position: "fixed", inset: 0, zIndex: 70, background: "linear-gradient(180deg,#14213D 0%,#1F3864 100%)", overflowY: "auto" }
    : { background: "linear-gradient(180deg,#14213D 0%,#1A2B4F 100%)", borderRadius: 16, margin: "8px 16px 16px", border: "1px solid var(--stage-border)" };
  const inner: CSSProperties = { maxWidth: 430, margin: "0 auto", padding: overlay ? "16px 18px calc(24px + env(safe-area-inset-bottom))" : "14px 14px 18px", color: "#F1F5F9" };
  const tile = (state: "idle" | "ok" | "bad" | "sel" | "dim"): CSSProperties => ({
    width: "100%", textAlign: "left", padding: "12px 14px", borderRadius: 14, fontFamily: "inherit", fontSize: 15, lineHeight: 1.45,
    cursor: state === "dim" ? "default" : "pointer", transition: "transform .12s, background .15s",
    border: `2px solid ${state === "ok" ? "#2F9E6E" : state === "bad" ? "#E03E2D" : state === "sel" ? "#F5C542" : "rgba(255,255,255,.14)"}`,
    background: state === "ok" ? "rgba(47,158,110,.25)" : state === "bad" ? "rgba(224,62,45,.2)" : state === "sel" ? "rgba(245,197,66,.18)" : "rgba(255,255,255,.06)",
    color: "#F1F5F9", opacity: state === "dim" ? 0.35 : 1,
  });
  const primary: CSSProperties = { flex: 1, height: 48, borderRadius: 12, border: 0, background: "#F5C542", color: "#14213D", fontWeight: 800, fontSize: 15, cursor: "pointer", fontFamily: "inherit" };
  const ghost: CSSProperties = { flex: 1, height: 48, borderRadius: 12, border: "1px solid rgba(255,255,255,.25)", background: "transparent", color: "#F1F5F9", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" };

  if (!rounds.length) return null;

  if (done) {
    const acc = correct / rounds.length;
    const stars = acc >= 0.9 ? 3 : acc >= 0.6 ? 2 : 1;
    return (
      <div className="on-dark" style={stage}>
        <div style={{ ...inner, position: "relative", overflow: "hidden", textAlign: "center" }}>
          {stars >= 2 && <Confetti />}
          <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".08em", color: "#B9C8E4", textTransform: "uppercase", marginTop: 8 }}>{ui.game.finish}</div>
          <div style={{ fontSize: 40, letterSpacing: 6, marginTop: 6, animation: "mg-pop .5s ease-out" }}>
            {"★".repeat(stars)}
            <span style={{ opacity: 0.25 }}>{"★".repeat(3 - stars)}</span>
          </div>
          <div style={{ fontSize: 46, fontWeight: 900, color: "#F5C542", lineHeight: 1.1, animation: "mg-pop .6s ease-out" }}>{score}</div>
          {newBest && <div style={{ display: "inline-block", marginTop: 6, fontSize: 12, fontWeight: 800, background: "#E03E2D", borderRadius: 99, padding: "3px 10px" }}>{ui.game.newBest}</div>}
          <div style={{ display: "flex", justifyContent: "center", gap: 18, marginTop: 12, fontSize: 13, color: "#CBD5E1" }}>
            <span>{ui.game.accuracy.replace("{k}", String(correct)).replace("{n}", String(rounds.length))}</span>
            {bestCombo >= 2 && <span>🔥 {ui.game.combo.replace("{n}", String(bestCombo))}</span>}
            {!newBest && best > 0 && <span>{ui.game.best.replace("{n}", String(Math.max(best, score)))}</span>}
          </div>
          {missed.length > 0 && (
            <div style={{ textAlign: "left", marginTop: 18, background: "rgba(255,255,255,.06)", borderRadius: 14, padding: "12px 14px" }}>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>{ui.game.missed}</div>
              {missed.slice(0, 8).map((m) => (
                <div key={wordKey(m.v.word, m.v.reading)} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "4px 0" }}>
                  <span lang="ja" className="jp" style={{ fontSize: 16, fontWeight: 700 }}><Word v={m.v} /></span>
                  <span style={{ fontSize: 13, color: "#CBD5E1", marginLeft: "auto", textAlign: "right" }}>{pickText(m.v.meanings, lang)}</span>
                </div>
              ))}
              <button type="button" disabled={savedMissed} onClick={saveMissed} style={{ ...primary, width: "100%", marginTop: 10, flex: "none", background: savedMissed ? "#2F9E6E" : "#F5C542", color: savedMissed ? "#fff" : "#14213D" }}>
                {savedMissed ? `✓ ${ui.game.savedMissed}` : ui.game.saveMissed.replace("{n}", String(Math.min(8, missed.length)))}
              </button>
            </div>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button type="button" style={ghost} onClick={onClose}>{ui.game.close}</button>
            <button type="button" style={primary} onClick={restart}>↻ {ui.game.again}</button>
          </div>
        </div>
      </div>
    );
  }

  const prompt =
    round.kind === "listen" ? ui.game.listenQ : round.kind === "cloze" ? ui.game.clozeQ : round.kind === "match" ? ui.game.matchQ : ui.game.orderQ;
  const line = "line" in round ? lines[round.line] : null;

  let body: ReactNode = null;
  if (round.kind === "listen") {
    body = (
      <>
        <button type="button" onClick={() => playLine?.(round.line)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, margin: "6px auto 16px", width: 88, height: 88, borderRadius: "50%", border: 0, background: "#fff", cursor: "pointer", boxShadow: "0 0 0 8px rgba(255,255,255,.08)", animation: picked === null && !feedback ? "mg-pulse 1.4s ease-in-out infinite" : undefined }} aria-label={ui.game.replay}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="#14213D" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" /></svg>
        </button>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {round.options.map((o, k) => {
            const st = feedback ? (o.ok ? "ok" : picked === k ? "bad" : "dim") : "idle";
            return (
              <button key={k} type="button" disabled={!!feedback} style={{ ...tile(st), animation: st === "bad" ? "mg-shake .35s" : undefined }}
                onClick={() => { setPicked(k); finishRound(o.ok); }}>
                {o.text}
              </button>
            );
          })}
        </div>
      </>
    );
  } else if (round.kind === "cloze") {
    body = (
      <>
        <div lang="ja" className="jp" style={{ fontSize: 19, lineHeight: 2.2, background: "rgba(255,255,255,.06)", borderRadius: 14, padding: "10px 14px", marginBottom: 14 }}>
          <Furigana segments={round.before} />
          <span style={{ display: "inline-block", minWidth: 64, margin: "0 4px", padding: "0 6px", borderBottom: "3px solid #F5C542", color: feedback ? (feedback.ok ? "#7BD8AE" : "#F5C542") : "transparent", textAlign: "center" }}>
            {feedback ? <Word v={round.word} /> : "？"}
          </span>
          <Furigana segments={round.after} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {round.options.map((v, k) => {
            const ok = v.word === round.word.word;
            const st = feedback ? (ok ? "ok" : picked === k ? "bad" : "dim") : "idle";
            return (
              <button key={k} type="button" disabled={!!feedback} lang="ja" className="jp" style={{ ...tile(st), textAlign: "center", fontSize: 18, lineHeight: 1.9, animation: st === "bad" ? "mg-shake .35s" : undefined }}
                onClick={() => { setPicked(k); finishRound(ok); if (ok) playLine?.(round.line); }}>
                <Word v={v} />
              </button>
            );
          })}
        </div>
      </>
    );
  } else if (round.kind === "match") {
    const tapRight = (pi: number) => {
      if (feedback || matchLeft === null || matched.includes(pi)) return;
      if (pi === matchLeft) {
        const m = [...matched, pi];
        setMatched(m);
        setMatchLeft(null);
        sfx.tap();
        if (m.length === round.pairs.length) finishRound(matchErr <= 1);
      } else {
        setMatchErr((e) => e + 1);
        setShake(`r${pi}`);
        sfx.bad();
        addMissed([round.pairs[matchLeft]]);
        window.setTimeout(() => setShake(null), 400);
      }
    };
    body = (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: 10 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {round.pairs.map((p, k) => (
            <button key={k} type="button" disabled={!!feedback || matched.includes(k)} lang="ja" className="jp"
              style={{ ...tile(matched.includes(k) ? "ok" : matchLeft === k ? "sel" : "idle"), textAlign: "center", fontSize: 18, lineHeight: 1.9, minHeight: 60 }}
              onClick={() => { setMatchLeft(k); sfx.tap(); }}>
              <Word v={p.v} />
            </button>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {round.right.map((pi) => (
            <button key={pi} type="button" disabled={!!feedback || matched.includes(pi)}
              style={{ ...tile(matched.includes(pi) ? "ok" : "idle"), fontSize: 13.5, minHeight: 60, animation: shake === `r${pi}` ? "mg-shake .35s" : undefined }}
              onClick={() => tapRight(pi)}>
              {pickText(round.pairs[pi].v.meanings, lang)}
            </button>
          ))}
        </div>
      </div>
    );
  } else if (round.kind === "order") {
    const place = (k: number) => {
      if (feedback || orderAns.includes(k)) return;
      const a = [...orderAns, k];
      setOrderAns(a);
      sfx.tap();
      if (a.length === round.chunks.length) {
        const ok = a.map((x) => text(round.chunks[x])).join("") === round.chunks.map(text).join("");
        finishRound(ok);
        playLine?.(round.line);
      }
    };
    body = (
      <>
        {playLine && (
          <button type="button" onClick={() => playLine(round.line)} style={{ ...ghost, flex: "none", height: 40, padding: "0 16px", marginBottom: 12 }}>
            ▶ {ui.game.replay}
          </button>
        )}
        {pickText(line?.t, lang) && <div style={{ fontSize: 13.5, color: "#B9C8E4", marginBottom: 10 }}>“{pickText(line?.t, lang)}”</div>}
        <div style={{ minHeight: 64, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: "8px 10px", borderRadius: 14, border: `2px dashed ${feedback ? (feedback.ok ? "#2F9E6E" : "#E03E2D") : "rgba(255,255,255,.25)"}`, marginBottom: 14 }}>
          {orderAns.map((k, pos) => (
            <button key={k} type="button" lang="ja" className="jp" disabled={!!feedback}
              onClick={() => setOrderAns(orderAns.filter((_, p) => p !== pos))}
              style={{ ...tile("sel"), width: "auto", padding: "4px 10px", fontSize: 17, lineHeight: 1.9, animation: "mg-pop .2s ease-out" }}>
              <Furigana segments={round.chunks[k]} />
            </button>
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {round.shuffled.map((k) => (
            <button key={k} type="button" lang="ja" className="jp" disabled={!!feedback || orderAns.includes(k)}
              onClick={() => place(k)}
              style={{ ...tile(orderAns.includes(k) ? "dim" : "idle"), width: "auto", padding: "4px 10px", fontSize: 17, lineHeight: 1.9 }}>
              <Furigana segments={round.chunks[k]} />
            </button>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="on-dark" style={stage}>
      <div style={inner}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" onClick={onClose} aria-label={ui.game.close} style={{ width: 36, height: 36, borderRadius: "50%", border: "1px solid rgba(255,255,255,.2)", background: "transparent", color: "#F1F5F9", fontSize: 18, cursor: "pointer" }}>×</button>
          <div style={{ flex: 1, display: "flex", gap: 4 }}>
            {rounds.map((_, k) => (
              <span key={k} style={{ flex: 1, height: 6, borderRadius: 99, background: k < ri ? "#F5C542" : k === ri ? "rgba(245,197,66,.55)" : "rgba(255,255,255,.12)" }} />
            ))}
          </div>
          <span style={{ position: "relative", fontWeight: 900, fontSize: 18, color: "#F5C542", minWidth: 48, textAlign: "right" }}>
            {score}
            {feedback?.ok && (
              <span key={ri} style={{ position: "absolute", right: 0, top: 26, fontSize: 13, color: "#7BD8AE", animation: "mg-float 1s ease-out forwards" }}>+{feedback.pts}</span>
            )}
          </span>
        </div>
        <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,.1)", marginTop: 10, overflow: "hidden" }}>
          <div style={{ height: 4, width: `${left * 100}%`, background: left > 0.35 ? "#7BD8AE" : "#E03E2D", transition: "width .1s linear" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "14px 0 12px" }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>{prompt}</span>
          {combo >= 2 && (
            <span key={combo} style={{ fontSize: 13, fontWeight: 900, color: "#14213D", background: "#F5C542", borderRadius: 99, padding: "3px 10px", animation: "mg-pop .3s ease-out" }}>
              🔥 {ui.game.combo.replace("{n}", String(combo))}
            </span>
          )}
        </div>
        {body}
        {feedback && (
          <div style={{ marginTop: 16, borderRadius: 14, padding: "12px 14px", background: feedback.ok ? "rgba(47,158,110,.18)" : "rgba(224,62,45,.16)", border: `1px solid ${feedback.ok ? "#2F9E6E" : "#E03E2D"}`, animation: "mg-pop .3s ease-out" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: feedback.ok ? "#7BD8AE" : "#F0A49B" }}>
              {feedback.ok ? `✓ ${ui.game.correct}` : feedback.timeUp ? `⏱ ${ui.game.timeUp}` : `✗ ${ui.game.wrong}`}
            </div>
            {line && (
              <>
                <div lang="ja" className="jp" style={{ fontSize: 16, lineHeight: 2, marginTop: 4 }}><Furigana segments={line.f} /></div>
                <div style={{ fontSize: 13, color: "#CBD5E1" }}>{pickText(line.t, lang)}</div>
              </>
            )}
            {round.kind === "match" && !feedback.ok && (
              <div style={{ marginTop: 4 }}>
                {round.pairs.map((p, k) => (
                  <div key={k} style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: 13 }}>
                    <span lang="ja" className="jp" style={{ fontSize: 15, fontWeight: 700 }}><Word v={p.v} /></span>
                    <span style={{ color: "#CBD5E1" }}>{pickText(p.v.meanings, lang)}</span>
                  </div>
                ))}
              </div>
            )}
            {!feedback.ok && (
              <button type="button" style={{ ...primary, width: "100%", marginTop: 12, flex: "none" }} onClick={next}>
                {ui.common.next} →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Pháo giấy nhẹ khi đạt 2–3 sao. */
function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 7) * 0.12,
        color: ["#F5C542", "#E03E2D", "#7BD8AE", "#8FB0D8", "#fff"][i % 5],
        size: 6 + (i % 3) * 3,
      })),
    [],
  );
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {bits.map((b, i) => (
        <span key={i} style={{ position: "absolute", top: 0, left: `${b.left}%`, width: b.size, height: b.size * 0.5, background: b.color, borderRadius: 2, animation: `mg-confetti 1.8s ${b.delay}s ease-in forwards`, opacity: 0 }} />
      ))}
    </div>
  );
}

/** Thẻ mời chơi đặt trong trang (sau truyện / dưới video). */
export function GameInvite({ id, onPlay, locked, dark }: { id: string; onPlay: () => void; locked?: boolean; dark?: boolean }) {
  const { ui } = useLang();
  const bests = useLocalJson<Record<string, number>>(GAMES_KEY, {});
  const best = bests[id] ?? 0;
  return (
    <button
      type="button"
      onClick={onPlay}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 14, textAlign: "left", cursor: "pointer", fontFamily: "inherit",
        padding: "14px 16px", borderRadius: 16, border: dark ? "1px solid var(--stage-border)" : 0, color: "#fff",
        background: "linear-gradient(120deg,#1F3864 0%,#2C4F8C 60%,#E03E2D 140%)", boxShadow: "0 6px 18px rgba(20,33,61,.25)",
      }}
    >
      <span aria-hidden style={{ width: 48, height: 48, borderRadius: 14, background: "rgba(255,255,255,.14)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, flexShrink: 0 }}>🎮</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: 800 }}>{ui.game.title}</span>
        <span style={{ display: "block", fontSize: 12.5, color: "#CFDAF0", marginTop: 2, lineHeight: 1.4 }}>
          {locked ? ui.game.locked : ui.game.subtitle}
          {best > 0 && !locked ? ` · ${ui.game.best.replace("{n}", String(best))}` : ""}
        </span>
      </span>
      <span style={{ fontSize: 13, fontWeight: 800, background: "#F5C542", color: "#14213D", borderRadius: 10, padding: "8px 12px", flexShrink: 0 }}>
        {locked ? "VIP" : ui.game.play}
      </span>
    </button>
  );
}
