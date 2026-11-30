"use client";

import Link from "next/link";

import { useEffect, useMemo, useState } from "react";
import DeckShelf from "./DeckShelf";
import ScenePlay from "../../components/ScenePlay";
import { useWordStatus } from "../../lib/use-learn";
import Furigana from "../../components/Furigana";
import { alignWord, hasKanji } from "../../lib/furigana";
import type { FuriganaSegment } from "../../lib/content-schema";
import { useLang } from "../../components/LangProvider";
import { pickText } from "../../lib/i18n";
import {
  ACTIVITY_KEY,
  DECK_KEY,
  refreshPremadeCards,
  reviewCard,
  useLocalJson,
  type DayActivity,
  type DeckCard,
  type PremadeCard,
} from "../../lib/store";

/** Câu tiếng Nhật luôn có furigana: dùng mảnh có sẵn, nếu chưa có thì hiện chữ trần. */
function Jp({ text, f }: { text: string; f?: FuriganaSegment[] }) {
  return f ? <Furigana segments={f} /> : <>{text}</>;
}

function Ring({ pct, size = 74, stroke = 7 }: { pct: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, pct));
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke}
        strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - clamped)}
      />
    </svg>
  );
}

const GOALS = { videos: 1, stories: 1, minutes: 5 };
const EMPTY_ACTIVITY: Record<string, DayActivity> = {};
const EMPTY_DECK: DeckCard[] = [];

function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

type Extra = { r: string; ex: { ja: string; t: Record<string, string>; f?: FuriganaSegment[] }; aw?: string; ae?: string };

function play(id?: string) {
  if (!id) return;
  void new Audio(`/audio/bjt/${id}.mp3`).play().catch(() => {});
}

export default function LibraryPage() {
  const { ui, lang } = useLang();
  const deck = useLocalJson<DeckCard[]>(DECK_KEY, EMPTY_DECK);
  const activity = useLocalJson<Record<string, DayActivity>>(ACTIVITY_KEY, EMPTY_ACTIVITY);
  const [gradedIds, setGradedIds] = useState<string[]>([]);
  const { knownTotal } = useWordStatus();
  const [flipped, setFlipped] = useState(false);
  const [allSaved, setAllSaved] = useState(false);
  const [q, setQ] = useState("");
  // Từ đã lưu: mặc định chỉ 3 từ mới nhất; "Xem tất cả" mở cả danh sách kèm ô tìm
  const savedShown = useMemo(() => {
    const newest = [...deck].reverse();
    if (!allSaved) return newest.slice(0, 3);
    const k = q.trim().toLowerCase();
    return k ? newest.filter((c) => c.word.includes(k) || c.reading.includes(k) || Object.values(c.meanings).some((m) => m?.toLowerCase().includes(k))) : newest;
  }, [deck, allSaved, q]);
  const [now, setNow] = useState(0);
  // Câu ví dụ + giọng đọc cho từ tự lưu từ truyện/video (public/decks/extras.json), tải khi cần
  const [extras, setExtras] = useState<Record<string, Extra> | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setNow(Date.now()), 0);
    const iv = window.setInterval(() => setNow(Date.now()), 30000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, []);
  // Vừa thêm thẻ (bộ có sẵn, lưu từ): cập nhật "bây giờ" ngay để thẻ mới đến hạn hiện liền, không chờ 30 giây
  useEffect(() => {
    const t = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(t);
  }, [deck.length]);

  const today = now
    ? activity[dayKey(new Date(now))] ?? { videos: 0, stories: 0, minutes: 0 }
    : { videos: 0, stories: 0, minutes: 0 };

  const streak = useMemo(() => {
    if (!now) return 0;
    const has = (ts: number) => {
      const a = activity[dayKey(new Date(ts))];
      return !!a && a.videos + a.stories + a.minutes > 0;
    };
    let n = 0;
    let cursor = now;
    if (!has(cursor)) cursor -= DAY_MS;
    while (has(cursor)) {
      n += 1;
      cursor -= DAY_MS;
    }
    return n;
  }, [activity, now]);

  const queue = useMemo(() => {
    if (!now) return [];
    return deck
      .filter((c) => c.due <= now && !gradedIds.includes(c.id))
      .sort((a, b) => a.due - b.due);
  }, [deck, gradedIds, now]);

  const dueTotal = useMemo(() => {
    if (!now) return 0;
    return deck.filter((c) => c.due <= now).length;
  }, [deck, now]);

  const current = queue[0];
  const needExtras = !!current && !current.example && extras === null;
  useEffect(() => {
    if (!needExtras) return;
    let off = false;
    fetch("/decks/extras.json")
      .then((r) => r.json())
      .then((x) => !off && setExtras(x))
      .catch(() => !off && setExtras({}));
    return () => {
      off = true;
    };
  }, [needExtras]);
  // Thẻ soạn sẵn lưu trước khi có furigana: tải lại bộ gốc một lần để bổ sung (giữ tiến độ ôn)
  const staleDecks = useMemo(
    () => [...new Set(deck.filter((c) => c.deckId && c.example && !c.example.f).map((c) => c.deckId as string))].join(","),
    [deck],
  );
  useEffect(() => {
    if (!staleDecks) return;
    for (const id of staleDecks.split(","))
      fetch(`/decks/${id}.json`)
        .then((r) => r.json() as Promise<PremadeCard[]>)
        .then((cards) => refreshPremadeCards(cards))
        .catch(() => {});
  }, [staleDecks]);
  const extra = current && !current.example ? extras?.[current.word] : undefined;
  const example = current?.example ?? (extra && extra.r === current?.reading ? extra.ex : undefined);
  const aw = current?.aw ?? (example ? extra?.aw : undefined);
  const ae = current?.ae ?? (example ? extra?.ae : undefined);
  const grade = (g: "again" | "good") => {
    if (!current) return;
    reviewCard(current.id, g);
    setGradedIds((ids) => [...ids, current.id]);
    setFlipped(false);
  };

  const goalItems = [
    { label: ui.library.goalVideos, value: today.videos, goal: GOALS.videos },
    { label: ui.library.goalStories, value: today.stories, goal: GOALS.stories },
    { label: ui.library.goalMinutes, value: today.minutes, goal: GOALS.minutes },
  ];

  return (
    <div className="page">
      <header style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--accent)" }} />
        <h1 style={{ fontSize: 20, fontWeight: 800, color: "var(--navy)", letterSpacing: "-.02em" }}>
          {ui.tabs.library}
        </h1>
        <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: "var(--navy)", background: "#EAF0F8", padding: "5px 10px", borderRadius: 999 }}>
          {ui.library.streak}: {streak} {ui.library.days}
        </span>
      </header>

      <h2 style={{ fontSize: 16, fontWeight: 700, margin: "18px 0 10px" }}>
        {ui.library.reviewToday} · {dueTotal} {ui.library.dueCards}
      </h2>
      {current ? (
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <span lang="ja" className="jp" style={{ fontSize: 26, fontWeight: 700 }}>
              <Furigana segments={current.wordFuri ?? alignWord(current.word, current.reading)} />
            </span>
            {!hasKanji(current.word) && current.reading && current.reading !== current.word && (
              <span className="jp" style={{ fontSize: 14, color: "var(--muted)" }}>{current.reading}</span>
            )}
            {/* Thẻ kính ngữ: cấp chỉ là ước lượng theo BJT, không hiện để khỏi gây hiểu nhầm (行く không phải từ N3) */}
            {current.kind !== "keigo" && <span className="lvl" style={{ marginLeft: "auto" }}>{current.level}</span>}
          </div>
          {flipped ? (
            <>
              <div style={{ fontSize: 16, marginTop: 12 }}>{pickText(current.meanings, lang)}</div>
              {current.form && (
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>
                  {ui.library.form}: <span lang="ja" className="jp" style={{ color: "var(--text)" }}><Jp text={current.form} f={current.formFuri} /></span>
                </div>
              )}
              {current.keigoMap && (
                <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 10, fontSize: 14 }}>
                  <tbody>
                    {([
                      [ui.library.keigoPlain, current.keigoMap.plain, current.keigoFuri?.plain],
                      [ui.library.keigoTeinei, current.keigoMap.teinei, current.keigoFuri?.teinei],
                      [ui.library.keigoSonkei, current.keigoMap.sonkei, current.keigoFuri?.sonkei],
                      [ui.library.keigoKenjou, current.keigoMap.kenjou, current.keigoFuri?.kenjou],
                    ] as [string, string, FuriganaSegment[] | undefined][]).map(([k, v, f]) => (
                      <tr key={k} style={{ borderTop: "1px solid var(--border)" }}>
                        <td style={{ padding: "6px 8px 6px 0", color: "var(--muted)", fontSize: 12, whiteSpace: "nowrap" }}>{k}</td>
                        <td lang="ja" className="jp" style={{ padding: "6px 0", fontWeight: 600 }}><Jp text={v} f={f} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {example && (
                <div style={{ marginTop: 12, background: "#F7F9FC", borderRadius: 10, padding: "10px 12px" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>{ui.library.example}</div>
                  <div lang="ja" className="jp" style={{ fontSize: 15, marginTop: 2, lineHeight: 1.9 }}><Jp text={example.ja} f={example.f} /></div>
                  <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{pickText(example.t, lang)}</div>
                </div>
              )}
              {current.scene && <ScenePlay key={current.id} scene={current.scene} word={current.word} />}
              {(aw || ae) && (
                <div style={{ display: "flex", gap: 16, marginTop: 10, fontSize: 13, fontWeight: 600 }}>
                  {aw && <button type="button" className="link-btn" onClick={() => play(aw)}>▶ {ui.library.playWord}</button>}
                  {ae && <button type="button" className="link-btn" onClick={() => play(ae)}>▶ {ui.library.playExample}</button>}
                </div>
              )}
              <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                <button type="button" onClick={() => grade("again")} style={{ flex: 1, padding: "12px 0", borderRadius: 10, border: "1px solid var(--accent)", background: "#fff", color: "var(--accent)", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                  {ui.library.again}
                </button>
                <button type="button" onClick={() => grade("good")} style={{ flex: 1, padding: "12px 0", borderRadius: 10, border: "none", background: "var(--navy)", color: "#fff", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                  {ui.library.good}
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="btn-primary" style={{ marginTop: 16 }} onClick={() => setFlipped(true)}>
              {ui.library.showMeaning}
            </button>
          )}
          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 12, textAlign: "center" }}>
            {gradedIds.length + 1} / {gradedIds.length + queue.length}
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 16, fontSize: 14, color: "var(--muted)", lineHeight: 1.6 }}>
          {ui.library.noDueCards}
        </div>
      )}

      <Link href="/grammar" className="card" style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "inherit" }}>
        <span aria-hidden lang="ja" style={{ width: 40, height: 40, borderRadius: 10, background: "var(--navy)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, flexShrink: 0, fontFamily: "'Noto Serif JP', serif" }}>文法</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{ui.grammar.entry}</span>
          <span style={{ display: "block", fontSize: 12, color: "var(--muted)", marginTop: 2, lineHeight: 1.4 }}>{ui.grammar.entryHint}</span>
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
      </Link>
      <h2 style={{ fontSize: 16, fontWeight: 700, margin: "22px 0 0" }}>{ui.library.todayGoal}</h2>
      <div className="card" style={{ marginTop: 12, display: "flex", padding: "10px 6px" }}>
        {goalItems.map((g) => (
          <div key={g.label} style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, justifyContent: "center", minWidth: 0 }}>
            <span style={{ position: "relative", flexShrink: 0 }}>
              <Ring pct={g.value / g.goal} size={40} stroke={5} />
              <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 11, color: "var(--navy)" }}>
                {g.value}/{g.goal}
              </span>
            </span>
            <span style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.25 }}>{g.label}</span>
          </div>
        ))}
      </div>
      {knownTotal > 0 && (
        <div className="card" style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 12, padding: "12px 14px" }}>
          <span aria-hidden style={{ fontSize: 26 }}>🌱</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 15, fontWeight: 800, color: "var(--navy)" }}>{ui.learn.knownTotal.replace("{n}", String(knownTotal))}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{ui.learn.knownTotalHint}</span>
          </span>
        </div>
      )}

      <DeckShelf deck={deck} />

      <h2 style={{ fontSize: 16, fontWeight: 700, margin: "22px 0 8px" }}>
        {ui.library.savedWords} ({deck.length})
      </h2>
      {deck.length === 0 && <p style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.5 }}>{ui.library.savedEmpty}</p>}
      {allSaved && deck.length > 3 && (
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={ui.library.searchSaved}
          style={{ width: "100%", height: 40, borderRadius: 10, border: "1px solid var(--border)", padding: "0 12px", fontSize: 14, fontFamily: "inherit", background: "#fff", margin: "4px 0 6px" }}
        />
      )}
      {savedShown.map((c) => (
        <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
          <span lang="ja" className="jp" style={{ fontWeight: 700, fontSize: 16 }}><Furigana segments={c.wordFuri ?? alignWord(c.word, c.reading)} /></span>
          {!hasKanji(c.word) && c.reading !== c.word && <span className="jp" style={{ fontSize: 12, color: "var(--muted)" }}>{c.reading}</span>}
          <span style={{ fontSize: 14, color: "var(--muted)", marginLeft: "auto", textAlign: "right" }}>{pickText(c.meanings, lang)}</span>
        </div>
      ))}
      {deck.length > 3 && (
        <button type="button" className="link-btn" onClick={() => { setAllSaved((v) => !v); setQ(""); }} style={{ marginTop: 10, fontSize: 14, fontWeight: 700 }}>
          {allSaved ? ui.library.collapse : `${ui.library.seeAll} (${deck.length}) →`}
        </button>
      )}
    </div>
  );
}
