"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLang } from "./LangProvider";
import { LANGUAGE_CODES, LANGUAGE_NAMES } from "../lib/i18n";
import type { LanguageCode } from "../lib/content-schema";

/** Nhãn ngắn trên nút ở màn hẹp (dưới 400px): chỉ quả địa cầu + mã. */
const SHORT: Record<LanguageCode, string> = {
  vi: "VI",
  en: "EN",
  "zh-Hans": "简",
  "zh-Hant": "繁",
  ko: "KO",
  tl: "FIL",
  ne: "NE",
  id: "ID",
  pt: "PT",
  my: "MY",
  th: "TH",
  si: "SI",
};

const optionRow: CSSProperties = {
  display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 46, color: "var(--text)",
  fontSize: 15, border: 0, fontFamily: "inherit", textAlign: "left", cursor: "pointer",
};

/** Danh sách đủ mọi ngôn ngữ giao diện; dùng chung cho trang chủ và tab Tôi. */
export function LanguageOptions({ onPicked, padX = 20 }: { onPicked?: () => void; padX?: number }) {
  const { lang, updateProfile } = useLang();
  return (
    <>
      {LANGUAGE_CODES.map((code) => (
        <button
          key={code}
          type="button"
          role="menuitemradio"
          aria-checked={code === lang}
          lang={code}
          onClick={() => {
            updateProfile({ lang: code });
            onPicked?.();
          }}
          style={{
            ...optionRow,
            padding: `0 ${padX}px`,
            fontWeight: code === lang ? 700 : 500,
            background: code === lang ? "#EAF0F8" : "transparent",
          }}
        >
          {LANGUAGE_NAMES[code]}
          {code === lang && <span style={{ marginLeft: "auto", color: "var(--navy)", fontWeight: 800 }}>✓</span>}
        </button>
      ))}
    </>
  );
}

function Globe() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
    </svg>
  );
}

/**
 * Nút chọn ngôn ngữ ở đầu trang chủ, cạnh nút đăng nhập (kiểu vimai.jp:
 * viền tròn, quả địa cầu + tên ngôn ngữ, bấm mở danh sách thả xuống).
 */
export default function HeaderLanguage() {
  const { ui, lang } = useLang();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} style={{ position: "relative", flexShrink: 0 }}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${ui.profile.language}: ${LANGUAGE_NAMES[lang]}`}
        onClick={() => setOpen((v) => !v)}
        style={{
          height: 34, padding: "0 12px", borderRadius: 999, border: "1px solid var(--navy)", background: "#fff",
          color: "var(--navy)", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit",
          display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
        }}
      >
        <Globe />
        <span className="lang-full">{LANGUAGE_NAMES[lang]}</span>
        <span className="lang-short">{SHORT[lang]}</span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={ui.profile.language}
          style={{
            position: "absolute", top: 40, right: 0, zIndex: 70, width: 220, maxHeight: "min(70vh, 560px)", overflowY: "auto",
            background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: "6px 0",
            boxShadow: "0 12px 32px rgba(11,18,32,.16)",
          }}
        >
          <LanguageOptions padX={16} onPicked={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
