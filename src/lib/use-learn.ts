"use client";
/** Hook dùng chung: trạng thái từng từ (mới / đang học / đã biết) theo bộ thẻ + dấu "đã biết". */
import { useCallback, useMemo } from "react";
import type { VocabItem } from "./content-schema";
import { statusOf, wordKey, type WordStatus } from "./learn";
import { DECK_KEY, KNOWN_KEY, useLocalJson, type DeckCard } from "./store";

const EMPTY_DECK: DeckCard[] = [];
const EMPTY_KNOWN: Record<string, number> = {};

export function useWordStatus() {
  const deck = useLocalJson<DeckCard[]>(DECK_KEY, EMPTY_DECK);
  const known = useLocalJson<Record<string, number>>(KNOWN_KEY, EMPTY_KNOWN);
  const deckMap = useMemo(() => new Map(deck.map((c) => [wordKey(c.word, c.reading), c])), [deck]);
  const status = useCallback(
    (v: Pick<VocabItem, "word" | "reading">): WordStatus => statusOf(wordKey(v.word, v.reading), known, deckMap),
    [known, deckMap],
  );
  /** Tổng số từ đã biết (dấu tay + thẻ đã thuộc), mỗi từ một lần */
  const knownTotal = useMemo(() => {
    const keys = new Set(Object.entries(known).filter(([, t]) => t > 0).map(([k]) => k));
    for (const [k] of deckMap) if (statusOf(k, {}, deckMap) === "known") keys.add(k);
    return keys.size;
  }, [known, deckMap]);
  return { status, knownTotal, deck, known };
}
