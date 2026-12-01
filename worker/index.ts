/**
 * Worker của miraigo.vimai.jp: phục vụ bản web tĩnh (out/, Workers Static Assets) và vài đường máy chủ.
 *
 * - /api/content/<videos|stories>/<id>: phần VIP của một gói (scripts/gen-locked.mjs ghi ở /_locked/).
 *   Cần `Authorization: Bearer <Firebase ID token>` của project MiraiGo, và tài khoản có VIP còn hạn trong
 *   bảng web_vip_grants (D1 vimai-cms của vimai.jp, chỉ đọc). VIP gắn với tài khoản, không gắn với máy:
 *   bản iOS sau này dùng chung project Firebase và cùng bảng này.
 * - /_locked/*: không bao giờ trả thẳng.
 * - /__/auth/*, /__/firebase/*: chuyển tiếp trang đăng nhập của Firebase về cùng tên miền app (giống ViBJT),
 *   để đăng nhập Google chạy được trên iOS Safari và trình duyệt chặn cookie bên thứ ba.
 * - /read/<id>, /drive/<id> của truyện ẩn (content/hidden-stories.json): trang đã bị bỏ khỏi out/ để giữ dưới
 *   giới hạn 20.000 tệp; chuyển 301 sang bản thay, hoặc về /books nếu truyện không có bản thay.
 * - /audio/*, /grammar/audio/*: audio nằm ở R2 (bucket miraigo-media, binding MEDIA, key = đường dẫn bỏ "/"),
 *   không nằm trong out/, để giữ bản tĩnh dưới 20.000 tệp. Tải lên bằng scripts/sync-audio-r2.mjs
 *   (luật Việt 01/12/2026: tổng R2 cả tài khoản dưới 9 GB).
 * Còn lại: file tĩnh.
 */
import { HIDDEN_STORIES } from "./hidden.generated.ts";
import { verifyIdTokenOnline } from "./firebase-id-token.ts";

interface D1Like {
  prepare(sql: string): { bind(...values: unknown[]): { first<T>(): Promise<T | null> } };
}

interface R2ObjectLike {
  size: number;
  httpEtag: string;
  range?: { offset?: number; length?: number; suffix?: number };
  httpMetadata?: { contentType?: string };
  body?: ReadableStream;
}
export interface R2Like {
  get(key: string, options?: { range?: Headers; onlyIf?: Headers }): Promise<R2ObjectLike | null>;
}

export interface Env {
  ASSETS: { fetch(req: Request | string): Promise<Response> };
  MEDIA: R2Like;
  DB: D1Like;
  FIREBASE_PROJECT_ID: string;
}

const KINDS = new Set(["videos", "stories"]);
const ID_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", ...extra },
  });
}

/** VIP còn hiệu lực: chưa thu hồi, trọn đời hoặc chưa tới hạn (giống webVipGrantActive ở vimai.jp). */
export function grantActive(row: { revoked_at: string | null; expires_at: string | null } | null, now = Date.now()) {
  if (!row || row.revoked_at) return false;
  if (!row.expires_at) return true;
  return Date.parse(row.expires_at) > now;
}

async function vipOf(env: Env, uid: string) {
  const row = await env.DB.prepare(
    `SELECT revoked_at, expires_at FROM web_vip_grants WHERE app = 'miraigo' AND uid = ?`,
  )
    .bind(uid)
    .first<{ revoked_at: string | null; expires_at: string | null }>();
  return { active: grantActive(row), expiresAt: row?.expires_at ?? null };
}

async function lockedContent(req: Request, env: Env, kind: string, id: string) {
  if (!KINDS.has(kind) || !ID_RE.test(id)) return json({ error: "not_found" }, 404);
  const raw = req.headers.get("authorization") ?? "";
  const token = raw.toLowerCase().startsWith("bearer ") ? raw.slice(7).trim() : "";
  if (!token || !env.FIREBASE_PROJECT_ID) return json({ error: "sign_in" }, 401);
  const verified = await verifyIdTokenOnline(token, env.FIREBASE_PROJECT_ID).catch(() => null);
  if (!verified?.ok) return json({ error: "sign_in" }, 401);
  let vip;
  try {
    vip = await vipOf(env, verified.token.uid);
  } catch (error) {
    console.error("[content] vip lookup failed", error);
    return json({ error: "unavailable" }, 503);
  }
  if (!vip.active) return json({ error: "vip_required" }, 403);
  const file = await env.ASSETS.fetch(new URL(`/_locked/${kind}/${id}.json`, req.url).toString());
  if (!file.ok) return json({ error: "not_found" }, 404);
  return new Response(file.body, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" },
  });
}

async function firebaseHelper(req: Request, env: Env, url: URL) {
  // authDomain của app = tên miền app; trang đăng nhập thật nằm ở <project>.firebaseapp.com
  const target = `https://${env.FIREBASE_PROJECT_ID}.firebaseapp.com${url.pathname}${url.search}`;
  const init: RequestInit = { method: req.method, headers: req.headers, redirect: "manual" };
  if (req.method !== "GET" && req.method !== "HEAD") init.body = req.body;
  return fetch(target, init);
}

/**
 * File prefetch của Next cho trang động có tên chứa "$" (vd /read/<id>/__next.read.$d$id.__PAGE__.txt).
 * Kho file tĩnh chuyển "$" thành "%24" bằng một lần 307; trên miraigo.vimai.jp trình duyệt bị vòng lặp
 * 307 (ERR_TOO_MANY_REDIRECTS) nên mọi prefetch truyện/video hỏng. Ở đây luôn hỏi kho file bằng "%24" và
 * trả thẳng nội dung, trình duyệt không thấy chuyển hướng nào.
 */
export async function segmentFile(req: Request, env: Env, url: URL): Promise<Response> {
  const canonical = new URL(url.toString());
  canonical.pathname = url.pathname.replaceAll("$", "%24");
  let res = await env.ASSETS.fetch(new Request(canonical.toString(), { method: req.method, headers: req.headers }));
  const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
  if (loc) {
    const next = new URL(loc, canonical);
    if (next.pathname !== canonical.pathname) res = await env.ASSETS.fetch(new Request(next.toString(), { method: req.method, headers: req.headers }));
  }
  return res;
}

/** Link cũ tới truyện ẩn: đổi id sang bản thay (giữ phần đuôi .txt/prefetch), hoặc về /books. */
export function hiddenRedirect(url: URL): Response | null {
  const m = /^\/(read|drive)\/([^/.]+)((?:\.html|\.txt|\/.*)?)$/.exec(url.pathname);
  if (!m || !Object.hasOwn(HIDDEN_STORIES, m[2])) return null;
  const to = HIDDEN_STORIES[m[2]];
  const page = m[3] === "" || m[3] === "/" || m[3] === ".html";
  if (to) return Response.redirect(`${url.origin}/${m[1]}/${to}${page ? "" : m[3]}${url.search}`, 301);
  if (page) return Response.redirect(`${url.origin}/books`, 301);
  return new Response("Not found", { status: 404 });
}

const AUDIO_KEY_RE = /^(audio|grammar\/audio)(\/[a-z0-9][a-z0-9._-]*)+\.mp3$/i;

/** Đường audio nằm ở R2 (cùng danh sách với scripts/sync-audio-r2.mjs). */
export const isMediaPath = (path: string) => path.startsWith("/audio/") || path.startsWith("/grammar/audio/");

/** /audio/... và /grammar/audio/...: đọc từ R2, hỗ trợ Range (trình duyệt tua audio) và If-None-Match. */
export async function audioFile(req: Request, env: Env, path: string): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  let key: string;
  try {
    key = decodeURIComponent(path.slice(1));
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if (!AUDIO_KEY_RE.test(key) || key.includes("..")) return new Response("Not found", { status: 404 });
  const wantsRange = req.headers.has("range");
  const obj = await env.MEDIA.get(key, { range: wantsRange ? req.headers : undefined, onlyIf: req.headers });
  // Chưa có trên R2 (đang tải dần): thử bản tĩnh, nếu bản dựng còn giữ audio (KEEP_AUDIO=1)
  if (!obj) return rangeFromFull(req, await env.ASSETS.fetch(req));
  const headers = new Headers({
    "content-type": obj.httpMetadata?.contentType || "audio/mpeg",
    etag: obj.httpEtag,
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=604800",
  });
  // onlyIf không khớp (ETag trùng): R2 trả object không có body
  if (!obj.body) return new Response(null, { status: 304, headers });
  let status = 200;
  let length = obj.size;
  if (wantsRange && obj.range) {
    const r = obj.range;
    const offset = r.suffix !== undefined ? Math.max(0, obj.size - r.suffix) : (r.offset ?? 0);
    length = r.suffix !== undefined ? obj.size - offset : (r.length ?? obj.size - offset);
    headers.set("content-range", `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    status = 206;
  }
  headers.set("content-length", String(length));
  return new Response(req.method === "HEAD" ? null : obj.body, { status, headers });
}

/**
 * Static Assets bỏ qua Range khi tệp đã nằm trong cache biên (trả 200 cả tệp), nên audio không tua được.
 * Có Range mà nhận 200: tự cắt đoạn và trả 206.
 */
export async function rangeFromFull(req: Request, res: Response): Promise<Response> {
  const range = req.headers.get("range");
  if (!range || res.status !== 200) return res;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (m[1] === "" && m[2] === "")) return res;
  const buf = new Uint8Array(await res.arrayBuffer());
  const size = buf.length;
  let start: number;
  let end: number;
  if (m[1] === "") {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  const headers = new Headers(res.headers);
  headers.set("accept-ranges", "bytes");
  if (start >= size || start > end) {
    headers.set("content-range", `bytes */${size}`);
    headers.delete("content-length");
    return new Response(null, { status: 416, headers });
  }
  headers.set("content-range", `bytes ${start}-${end}/${size}`);
  headers.set("content-length", String(end - start + 1));
  return new Response(req.method === "HEAD" ? null : buf.slice(start, end + 1), { status: 206, headers });
}

const worker = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    if (path.startsWith("/_locked/")) return new Response("Not found", { status: 404 });
    if (path.startsWith("/__/auth/") || path.startsWith("/__/firebase/")) return firebaseHelper(req, env, url);
    const m = /^\/api\/content\/([a-z]+)\/([^/]+)$/.exec(path);
    if (m) {
      if (req.method !== "GET") return json({ error: "method" }, 405);
      return lockedContent(req, env, m[1], m[2]);
    }
    if (isMediaPath(path)) return audioFile(req, env, path);
    if (path.startsWith("/api/")) return json({ error: "not_found" }, 404);
    const moved = hiddenRedirect(url);
    if (moved) return moved;
    if (path.includes("/__next.") && (path.includes("$") || path.includes("%24"))) return segmentFile(req, env, url);
    return env.ASSETS.fetch(req);
  },
};

export default worker;
