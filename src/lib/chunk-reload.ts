/**
 * Sau mỗi lần deploy, tab đang mở vẫn trỏ tới file JS của bản cũ (đã bị xoá), nên chuyển trang
 * báo ChunkLoadError. Gặp lỗi đó thì tải lại trang một lần (nhớ thời điểm trong sessionStorage
 * để không lặp vô hạn nếu lỗi thật).
 */
const KEY = "mg-chunk-reload";

export function isChunkError(e: unknown): boolean {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? "");
  return /ChunkLoadError|Loading (CSS )?chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg);
}

/** true nếu đã gọi tải lại. */
export function reloadOnceForChunkError(e: unknown): boolean {
  if (typeof window === "undefined" || !isChunkError(e)) return false;
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
