"use client";

import { useEffect, useRef, useState } from "react";
import type { FuriganaSegment } from "../lib/content-schema";
import { speechScore, spokenMask } from "../lib/learn";
import { sfx } from "../lib/sfx";
import { useLang } from "./LangProvider";

/* Web Speech API: Chrome, Edge, Safari (iOS 14.5+) có; Firefox chưa. */
interface Rec {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecCtor = new () => Rec;

function recCtor(): RecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Nói theo một câu rồi chấm điểm 0–100. Câu gốc tô xanh chữ nói đúng, đỏ chữ còn thiếu.
 * Không hiện nguyên văn máy nghe được (có thể là kanji trần, trái luật furigana).
 */
export default function SpeakCheck({ ja, furigana, dark }: { ja: string; furigana: FuriganaSegment[]; dark?: boolean }) {
  const { ui } = useLang();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<{ score: number; mask: boolean[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Rec | null>(null);
  const target = furigana.map((s) => s.surface).join("") || ja;

  useEffect(() => {
    const t = window.setTimeout(() => setSupported(!!recCtor()), 0);
    return () => window.clearTimeout(t);
  }, []);
  // Đổi câu: xoá kết quả cũ
  useEffect(() => {
    const t = window.setTimeout(() => {
      setResult(null);
      setError(null);
    }, 0);
    return () => {
      window.clearTimeout(t);
      recRef.current?.abort();
    };
  }, [target]);

  const start = () => {
    const C = recCtor();
    if (!C) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    setError(null);
    setResult(null);
    const rec = new C();
    rec.lang = "ja-JP";
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    rec.continuous = false;
    let got = false;
    rec.onresult = (e) => {
      const alts = e.results[0];
      if (!alts) return;
      let best = { score: -1, heard: "" };
      for (let i = 0; i < alts.length; i++) {
        const heard = alts[i].transcript;
        const score = speechScore(target, furigana, heard);
        if (score > best.score) best = { score, heard };
      }
      got = true;
      setResult({ score: best.score, mask: spokenMask(target, best.heard) });
      if (best.score >= 65) sfx.ok(best.score >= 85 ? 3 : 1);
      else sfx.bad();
    };
    rec.onerror = (e) => {
      setError(e.error === "not-allowed" || e.error === "service-not-allowed" ? ui.learn.micDenied : e.error === "no-speech" ? ui.learn.noHeard : ui.learn.noHeard);
    };
    rec.onend = () => {
      setListening(false);
      if (!got) setError((x) => x ?? ui.learn.noHeard);
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  if (supported === null) return null;
  const fg = dark ? "#E2E8F0" : "var(--text)";
  const muted = dark ? "#A8B6C8" : "var(--muted)";

  if (!supported) {
    return <div style={{ fontSize: 12.5, color: muted, marginTop: 10, lineHeight: 1.5 }}>{ui.learn.noSpeech}</div>;
  }

  // Tô màu theo từng mảnh furigana: mảnh đúng quá nửa số chữ = xanh
  let pos = 0;
  const colored = result
    ? furigana.map((seg, k) => {
        const n = seg.surface.length;
        const hits = result.mask.slice(pos, pos + n).filter(Boolean).length;
        pos += n;
        const ok = hits * 2 >= n;
        const color = ok ? (dark ? "#5CC796" : "#1E7A52") : dark ? "#F0A49B" : "#B91C2B";
        return seg.reading ? (
          <ruby key={k} style={{ color }}>
            {seg.surface}
            <rt>{seg.reading}</rt>
          </ruby>
        ) : (
          <span key={k} style={{ color }}>
            {seg.surface}
          </span>
        );
      })
    : null;
  const s = result?.score ?? 0;
  const ring = s >= 85 ? "#2F9E6E" : s >= 65 ? "#F5C542" : "#E03E2D";
  const msg = s >= 85 ? ui.learn.scoreGreat : s >= 65 ? ui.learn.scoreGood : ui.learn.scoreTry;

  return (
    <div style={{ marginTop: 12 }}>
      <button
        type="button"
        onClick={start}
        style={{
          width: "100%", padding: "13px 0", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: "inherit",
          fontWeight: 800, fontSize: 14, color: "#14213D",
          background: listening ? "#F5C542" : "linear-gradient(90deg,#F5C542,#FFD97A)",
          animation: listening ? "mg-pulse 1s ease-in-out infinite" : undefined,
        }}
      >
        🎤 {listening ? ui.learn.listening : ui.learn.speak}
      </button>
      {error && <div style={{ fontSize: 12.5, color: muted, marginTop: 8 }}>{error}</div>}
      {result && (
        <div style={{ display: "flex", gap: 14, alignItems: "center", marginTop: 12, animation: "mg-pop .35s ease-out" }}>
          <span
            style={{
              width: 64, height: 64, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
              border: `5px solid ${ring}`, fontSize: 20, fontWeight: 900, color: fg,
            }}
          >
            {s}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: fg }}>
              {"★".repeat(s >= 85 ? 3 : s >= 65 ? 2 : s >= 35 ? 1 : 0).padEnd(3, "☆")} {msg}
            </span>
            <span lang="ja" className="jp" style={{ display: "block", fontSize: 16, lineHeight: 2, marginTop: 2 }}>
              {colored}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
