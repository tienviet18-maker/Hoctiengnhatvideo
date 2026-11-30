"use client";

import { useEffect, useState } from "react";
import { useLang } from "./LangProvider";

/** Sự kiện Chrome/Edge/Android bắn ra khi trang đủ điều kiện cài (chưa có trong lib.dom). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Giữ sự kiện ở cấp module: nó có thể bắn trước khi trang chủ kịp gắn listener.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone/iPad: không có lời mời cài tự động, phải dùng nút Chia sẻ của Safari. */
function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

const sheet: React.CSSProperties = {
  position: "fixed", inset: 0, background: "rgba(11,18,32,.55)", zIndex: 70,
  display: "flex", alignItems: "flex-end", justifyContent: "center",
};
const panel: React.CSSProperties = {
  background: "#fff", color: "var(--text)", width: "100%", maxWidth: 430,
  borderRadius: "20px 20px 0 0", padding: "22px 20px 28px",
};

const shareIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0A84FF" strokeWidth="2" aria-hidden style={{ verticalAlign: "-3px" }}>
    <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

/** Nút "Cài ứng dụng" ở trang chủ: tự ẩn khi đã cài hoặc trình duyệt không hỗ trợ. */
export default function InstallApp() {
  const { ui } = useLang();
  const t = ui.install;
  const [mode, setMode] = useState<"none" | "prompt" | "ios">("none");
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    const update = () => {
      if (isStandalone()) setMode("none");
      else if (deferred) setMode("prompt");
      else if (isIos()) setMode("ios");
      else setMode("none");
    };
    update();
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);

  if (mode === "none") return null;

  const onClick = async () => {
    if (mode === "ios" || !deferred) {
      setGuide(true);
      return;
    }
    const ev = deferred;
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    if (outcome === "accepted") {
      deferred = null;
      setMode("none");
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
      <button
        type="button"
        onClick={() => void onClick()}
        style={{
          display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 10,
          border: "1px solid var(--border)", background: "var(--card, #fff)", color: "var(--navy)",
          fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap",
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <path d="M12 7v7M9 11l3 3 3-3M10 18h4" />
        </svg>
        {t.button}
      </button>
      {guide && (
        <div style={sheet} onClick={() => setGuide(false)} role="dialog" aria-modal="true" aria-label={t.iosTitle}>
          <div style={panel} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: 19, fontWeight: 800, color: "var(--navy)" }}>{t.iosTitle}</h2>
            <ol style={{ margin: "14px 0 0", paddingLeft: 22, listStyle: "decimal", fontSize: 15, lineHeight: 1.7 }}>
              <li>
                {t.iosStep1}&nbsp;{shareIcon}
              </li>
              <li>{t.iosStep2}</li>
              <li>{t.iosStep3}</li>
            </ol>
            <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 12, lineHeight: 1.5 }}>{t.iosNote}</p>
            <button
              type="button"
              onClick={() => setGuide(false)}
              style={{
                marginTop: 18, width: "100%", minHeight: 48, borderRadius: 12, border: 0, background: "var(--navy)",
                color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
              }}
            >
              {t.ok}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
