"use client";

import { useMemo, useState } from "react";
import { useLang } from "../../components/LangProvider";
import Paywall from "../../components/Paywall";
import { FREE_DECK_CARDS } from "../../lib/access";
import { DECKS, type DeckInfo } from "../../lib/decks.generated";
import { addPremadeCards, type DeckCard, type PremadeCard } from "../../lib/store";

const STEP = 10;
type Group = DeckInfo["group"];
const GROUPS: Group[] = ["office", "grammar", "keigo"];
const LEVEL_ORDER = ["N5", "N4", "N3", "N2", "N1"];

/**
 * Mục "Bộ thẻ có sẵn" ở tab Ôn tập: gọn trong một khối. Chọn nhóm bằng chip, mỗi nhóm là một hàng
 * thẻ nhỏ cuộn ngang (tên, thanh tiến độ, nút +10). Bộ hợp cấp của người học đứng đầu, bộ đã thêm hết xuống cuối.
 */
export default function DeckShelf({ deck }: { deck: DeckCard[] }) {
  const { ui, profile } = useLang();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [paywall, setPaywall] = useState(false);
  const L = ui.library;
  const groups = GROUPS.filter((g) => DECKS.some((d) => d.group === g));
  // Mặc định mở nhóm có bộ hợp cấp người học (hồ sơ tải sau lần vẽ đầu, nên tính mỗi lần cho tới khi người dùng tự chọn)
  const [picked, setGroup] = useState<Group | null>(null);
  const group = picked ?? DECKS.find((d) => profile.level && d.level === profile.level)?.group ?? groups[0];

  const added = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of deck) if (c.deckId) m.set(c.deckId, (m.get(c.deckId) ?? 0) + 1);
    return m;
  }, [deck]);
  const groupName = (g: Group) => (g === "office" ? L.deckOffice : g === "keigo" ? L.deckKeigo : L.deckGrammar);
  const range = (g: Group) => {
    const lv = DECKS.filter((d) => d.group === g && d.level).map((d) => d.level as string).sort((a, b) => LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b));
    return lv.length > 1 ? `${lv[0]}–${lv[lv.length - 1]}` : lv[0] ?? "";
  };

  const isDone = (d: DeckInfo) => (added.get(d.id) ?? 0) >= d.count;
  const isFit = (d: DeckInfo) => !!profile.level && d.level === profile.level;
  const rows = DECKS.filter((d) => d.group === group).sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || Number(isFit(b)) - Number(isFit(a)));

  const add = async (d: DeckInfo) => {
    const room = profile.vip ? STEP : Math.min(STEP, FREE_DECK_CARDS - deck.length);
    if (room <= 0) {
      setPaywall(true);
      return;
    }
    setBusy(d.id);
    try {
      const res = await fetch(`/decks/${d.id}.json`);
      const cards: PremadeCard[] = await res.json();
      const n = addPremadeCards(cards, d.id, room);
      setNote(L.addedToday.replace("{n}", String(n)));
    } catch {
      setNote(null);
    } finally {
      setBusy(null);
    }
  };

  if (!DECKS.length) return null;

  return (
    <>
      <h2 style={{ fontSize: 16, fontWeight: 700, margin: "22px 0 4px" }}>{L.decksTitle}</h2>
      <p style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 10 }}>{L.decksHint}</p>
      <div role="tablist" style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
        {groups.map((g) => {
          const on = g === group;
          return (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setGroup(g)}
              style={{
                flexShrink: 0, height: 34, padding: "0 14px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
                border: on ? "1px solid var(--navy)" : "1px solid var(--border)", background: on ? "var(--navy)" : "#fff", color: on ? "#fff" : "var(--text)",
              }}
            >
              {groupName(g)} {range(g) && <span style={{ opacity: 0.65, fontWeight: 600 }}>{range(g)}</span>}
            </button>
          );
        })}
      </div>
      <div key={rows.map((d) => d.id).join()} style={{ display: "flex", gap: 10, overflowX: "auto", margin: "10px -20px 0", padding: "2px 20px 6px", scrollPaddingLeft: 20, scrollSnapType: "x proximity" }}>
        {rows.map((d) => {
          const n = added.get(d.id) ?? 0;
          const done = n >= d.count;
          const fit = !done && !!profile.level && d.level === profile.level;
          return (
            <div key={d.id} className="card" style={{ flex: "0 0 140px", scrollSnapAlign: "start", padding: "10px 12px", display: "flex", flexDirection: "column", gap: 6, opacity: done ? 0.6 : 1, borderColor: fit ? "var(--accent)" : undefined }}>
              {fit && <span style={{ fontSize: 10.5, fontWeight: 800, color: "var(--accent)" }}>★ {L.suggested}</span>}
              <span style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.3 }}>{d.level ?? groupName(d.group)}</span>
              <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{L.deckProgress.replace("{n}", String(n)).replace("{m}", String(d.count))}</span>
              <span style={{ display: "block", height: 3, borderRadius: 2, background: "var(--border)" }}>
                <span style={{ display: "block", height: 3, borderRadius: 2, width: `${Math.round((n / d.count) * 100)}%`, background: "var(--accent)" }} />
              </span>
              <button
                type="button"
                disabled={done || busy === d.id}
                onClick={() => add(d)}
                aria-label={done ? L.deckAllAdded : L.addCards.replace("{n}", String(Math.min(STEP, d.count - n)))}
                style={{
                  marginTop: 2, height: 32, borderRadius: 8, border: "none", fontFamily: "inherit", fontWeight: 800, fontSize: 13,
                  cursor: done ? "default" : "pointer", background: done ? "var(--border)" : "var(--navy)", color: done ? "var(--muted)" : "#fff",
                }}
              >
                {done ? `✓ ${L.deckAllAdded}` : `+${Math.min(STEP, d.count - n)}`}
              </button>
            </div>
          );
        })}
      </div>
      {note && <p role="status" style={{ fontSize: 13, color: "var(--ok)", marginTop: 6, fontWeight: 600 }}>{note}</p>}
      {paywall && <Paywall onClose={() => setPaywall(false)} />}
    </>
  );
}
