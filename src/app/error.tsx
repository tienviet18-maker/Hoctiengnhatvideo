"use client";

import { useState } from "react";
import { useLang } from "../components/LangProvider";
import { isChunkError, reloadOnceForChunkError } from "../lib/chunk-reload";

/** Lỗi trong trang: bản cũ sau deploy thì tự tải lại; lỗi khác thì cho nút thử lại. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  const { ui } = useLang();
  // Chỉ chạy một lần khi khung lỗi hiện (error boundary chỉ render ở trình duyệt)
  const [reloading] = useState(() => reloadOnceForChunkError(error));
  if (reloading) return null;
  return (
    <main style={{ padding: "48px 20px", textAlign: "center" }}>
      <h1 style={{ fontSize: 18, fontWeight: 800, color: "var(--navy)" }}>{ui.common.loadError}</h1>
      <button
        type="button"
        className="btn-primary"
        style={{ marginTop: 16, maxWidth: 240 }}
        onClick={() => (isChunkError(error) ? window.location.reload() : reset())}
      >
        {ui.common.reload}
      </button>
    </main>
  );
}
