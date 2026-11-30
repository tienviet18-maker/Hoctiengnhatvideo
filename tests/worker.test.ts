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

const env = {
  ASSETS: { fetch: async () => new Response("asset") },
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
