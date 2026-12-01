import assert from "node:assert/strict";
import { test } from "node:test";
import worker, { grantActive } from "../worker/index.ts";

test("VIP còn hiệu lực: chưa thu hồi và chưa hết hạn", () => {
  const now = Date.parse("2026-11-26T10:00:00Z");
  assert.equal(grantActive(null, now), false);
  assert.equal(grantActive({ revoked_at: null, expires_at: null }, now), true);
  assert.equal(grantActive({ revoked_at: "2026-11-01T00:00:00Z", expires_at: null }, now), false);
  assert.equal(grantActive({ revoked_at: null, expires_at: "2026-11-26T10:00:01Z" }, now), true);
  assert.equal(grantActive({ revoked_at: null, expires_at: "2026-11-26T09:59:59Z" }, now), false);
});

const audioObj = (size: number, range?: { offset?: number; length?: number; suffix?: number }, body = true) => ({
  size,
  httpEtag: '"e1"',
  range,
  httpMetadata: { contentType: "audio/mpeg" },
  body: body ? new Blob(["x".repeat(range?.length ?? size)]).stream() : undefined,
});
const env = {
  ASSETS: { fetch: async () => new Response("asset") },
  MEDIA: {
    get: async (key: string, o?: { range?: Headers; onlyIf?: Headers }) => {
      if (key !== "audio/akazukin/001.mp3" && key !== "grammar/audio/ni-atte.mp3") return null;
      if (o?.onlyIf?.get("if-none-match") === '"e1"') return audioObj(100, undefined, false);
      return o?.range ? audioObj(100, { offset: 10, length: 20 }) : audioObj(100);
    },
  },
  DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) },
  FIREBASE_PROJECT_ID: "miraigo-vimai",
};

test("không bao giờ trả thẳng /_locked, nội dung VIP cần đăng nhập", async () => {
  const get = (p: string, h: Record<string, string> = {}) =>
    worker.fetch(new Request(`https://miraigo.vimai.jp${p}`, { headers: h }), env as never);
  assert.equal((await get("/_locked/videos/x.json")).status, 404);
  assert.equal((await get("/api/content/videos/x")).status, 401);
  assert.equal((await get("/api/content/videos/x", { authorization: "Bearer a.b.c" })).status, 401);
  assert.equal((await get("/api/content/secrets/x")).status, 404);
  assert.equal((await get("/api/content/videos/..%2Fetc")).status, 404);
  assert.equal(await (await get("/watch/x")).text(), "asset");
});

test("file prefetch có $ trong tên: luôn hỏi kho file bằng %24 và trả thẳng 200, không chuyển hướng", async () => {
  const seen: string[] = [];
  const assets = {
    fetch: async (r: Request | string) => {
      const u = new URL(typeof r === "string" ? r : r.url);
      seen.push(u.pathname);
      return u.pathname.includes("$")
        ? new Response(null, { status: 307, headers: { location: u.pathname.replaceAll("$", "%24") } })
        : new Response("seg");
    },
  };
  for (const p of ["/read/a/__next.read.$d$id.__PAGE__.txt?_rsc=1", "/read/a/__next.read.%24d%24id.__PAGE__.txt?_rsc=1"]) {
    seen.length = 0;
    const res = await worker.fetch(new Request(`https://miraigo.vimai.jp${p}`), { ...env, ASSETS: assets } as never);
    assert.equal(res.status, 200);
    assert.equal(await res.text(), "seg");
    assert.deepEqual(seen, ["/read/a/__next.read.%24d%24id.__PAGE__.txt"]);
  }
});

test("truyện ẩn: link cũ chuyển sang bản thay hoặc về /books", async () => {
  const get = (p: string) => worker.fetch(new Request(`https://miraigo.vimai.jp${p}`), env as never);
  let r = await get("/read/akazukin");
  assert.equal(r.status, 301);
  assert.equal(r.headers.get("location"), "https://miraigo.vimai.jp/read/world-akazukin");
  r = await get("/drive/akazukin.txt?_rsc=1");
  assert.equal(r.headers.get("location"), "https://miraigo.vimai.jp/drive/world-akazukin.txt?_rsc=1");
  r = await get("/read/a-christmas-carol");
  assert.equal(r.headers.get("location"), "https://miraigo.vimai.jp/books");
  assert.equal((await get("/read/a-christmas-carol/__next._tree.txt")).status, 404);
  assert.equal(await (await get("/read/world-akazukin")).text(), "asset");
});

test("audio đọc từ R2: 200, Range 206, ETag 304, key lạ 404", async () => {
  const get = (p: string, h: Record<string, string> = {}, method = "GET") =>
    worker.fetch(new Request(`https://miraigo.vimai.jp${p}`, { headers: h, method }), env as never);
  let r = await get("/audio/akazukin/001.mp3");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "audio/mpeg");
  assert.equal(r.headers.get("content-length"), "100");
  r = await get("/audio/akazukin/001.mp3", { range: "bytes=10-29" });
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("content-range"), "bytes 10-29/100");
  assert.equal(r.headers.get("content-length"), "20");
  assert.equal((await get("/audio/akazukin/001.mp3", { "if-none-match": '"e1"' })).status, 304);
  assert.equal((await get("/grammar/audio/ni-atte.mp3")).status, 200);
  assert.equal(await (await get("/audio/nope/001.mp3")).text(), "asset");
  assert.equal((await get("/audio/_manifest.json")).status, 404);
  assert.equal((await get("/audio/a%2F..%2F..%2Fx.mp3")).status, 404);
  assert.equal((await get("/audio/akazukin/001.mp3", {}, "POST")).status, 405);
});

test("bản tĩnh trả 200 cả tệp khi có Range: tự cắt thành 206", async () => {
  const { rangeFromFull } = await import("../worker/index.ts");
  const full = () => new Response("0123456789", { status: 200, headers: { "content-type": "audio/mpeg" } });
  const req = (r?: string) => new Request("https://x/audio/a/1.mp3", { headers: r ? { range: r } : {} });
  let r = await rangeFromFull(req("bytes=2-4"), full());
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("content-range"), "bytes 2-4/10");
  assert.equal(await r.text(), "234");
  r = await rangeFromFull(req("bytes=7-"), full());
  assert.equal(await r.text(), "789");
  r = await rangeFromFull(req("bytes=-3"), full());
  assert.equal(await r.text(), "789");
  assert.equal((await rangeFromFull(req("bytes=20-"), full())).status, 416);
  assert.equal((await rangeFromFull(req(), full())).status, 200);
});
