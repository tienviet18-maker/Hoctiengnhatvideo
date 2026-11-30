"use client";

import { useEffect } from "react";
import { PROGRESS_KEY } from "../../../lib/store";

/**
 * Trang của một clip cũ đã được thay bằng bản trọn tập: chuyển tiến độ xem sang id mới rồi mở trang mới.
 * Trang là file tĩnh, nên dùng thêm thẻ meta refresh cho trường hợp JavaScript chưa chạy.
 */
export default function RetiredRedirect({ from, to }: { from: string; to: string }) {
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const all = JSON.parse(raw) as Record<string, { updatedAt?: number }>;
        const old = all[from];
        if (old && (!all[to] || (all[to].updatedAt ?? 0) < (old.updatedAt ?? 0))) {
          all[to] = old;
          delete all[from];
          localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
        }
      }
    } catch {
      /* bỏ qua: trình duyệt chặn localStorage */
    }
    window.location.replace(`/watch/${to}`);
  }, [from, to]);
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=/watch/${to}`} />
      <p style={{ padding: 24, color: "#A8B6C8" }}>
        <a href={`/watch/${to}`}>→</a>
      </p>
    </>
  );
}
