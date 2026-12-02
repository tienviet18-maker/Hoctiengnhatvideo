#!/usr/bin/env node
/**
 * Đồng bộ public/audio và public/grammar/audio lên R2 (bucket miraigo-media, key = đường dẫn web
 * bỏ "/": audio/..., grammar/audio/...). Worker phục vụ hai đường này từ bucket, còn out/ không chứa
 * audio nữa (scripts/prune-out.mjs), để bản tĩnh dưới 20.000 tệp.
 *
 * LUẬT (Việt 01/12/2026): tổng R2 của CẢ TÀI KHOẢN luôn DƯỚI 9 GB (R2 miễn phí 10 GB).
 * Trước khi tải, script cộng dung lượng các bucket khác (wrangler r2 bucket info) với bộ audio sẽ
 * nằm trên miraigo-media; chạm 9 GB hoặc không đọc được dung lượng thì dừng, không tải gì.
 *
 * - Bỏ qua audio của truyện ẩn (content/hidden-stories.json).
 * - Chỉ tải tệp mới hoặc đã đổi (so md5 với _manifest.json trên bucket), xoá tệp không còn dùng.
 * - Ghi lại _manifest.json sau mỗi 200 tệp, nên chạy lại sau khi bị ngắt sẽ tiếp tục.
 *
 * Chạy trên máy đã `wrangler login`: npm run audio:sync   (thêm --dry để chỉ xem kế hoạch)
 * Biến WRANGLER: lệnh wrangler muốn dùng (mặc định "npx --yes wrangler@4").
 */
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFileSync, readdirSync, statSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(root, "public");
const ROOTS = ["audio", "grammar/audio"];
const BUCKET = "miraigo-media";
const MANIFEST = "_manifest.json";
export const MAX_BYTES = 9 * 1000 ** 3; // 9 GB, luật của Việt
const CONCURRENCY = 8;
const DRY = process.argv.includes("--dry");
const [wBin, ...wArgs] = (process.env.WRANGLER || "npx --yes wrangler@4").split(" ");
const wrangler = (...args) => run(wBin, [...wArgs, ...args], { cwd: root, maxBuffer: 64 * 1024 * 1024 });

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".mp3")) out.push(p);
  }
  return out;
}

/** Bộ audio muốn có trên bucket: key -> { path, size, md5 }. */
export function localSet() {
  const hidden = JSON.parse(readFileSync(join(root, "content", "hidden-stories.json"), "utf8"));
  const skip = new Set(Object.keys(hidden).filter((id) => !id.startsWith("_")));
  const files = new Map();
  for (const r of ROOTS) {
    for (const p of walk(join(PUBLIC, r))) {
      const key = relative(PUBLIC, p).split(sep).join("/");
      const parts = key.split("/");
      if (parts[0] === "audio" && skip.has(parts[1])) continue;
      const buf = readFileSync(p);
      files.set(key, { path: p, size: buf.length, md5: createHash("md5").update(buf).digest("hex") });
    }
  }
  return files;
}

const UNIT = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
/** "bucket_size: 1.09 GB" trong kết quả `wrangler r2 bucket info` -> số byte (làm tròn lên theo 1024). */
export function parseBucketSize(text) {
  const m = /bucket_size:\s*([\d.,]+)\s*([KMGT]?i?B)\b/i.exec(text);
  if (!m) return null;
  const unit = m[2].toUpperCase().replace("I", "");
  return Number(m[1].replace(/,/g, "")) * (UNIT[unit] ?? NaN);
}

/** Tên bucket trong kết quả `wrangler r2 bucket list`. */
export function parseBucketNames(text) {
  return [...String(text).matchAll(/^\s*name:\s*(\S+)/gm)].map((m) => m[1]);
}

/**
 * Dung lượng các bucket R2 khác trong tài khoản (luật 9 GB tính cả tài khoản).
 * Đóng chặt khi lỗi: danh sách phải có chính bucket miraigo-media (nếu không, kết quả `bucket list`
 * bị cụt/lỗi và có thể sót bucket khác, như lần 02/12 đếm thiếu vimai-studio-media thành 0).
 */
async function otherBucketsBytes() {
  const { stdout } = await wrangler("r2", "bucket", "list");
  const all = parseBucketNames(stdout);
  if (!all.includes(BUCKET)) throw new Error(`danh sách bucket không có ${BUCKET} (kết quả wrangler r2 bucket list lỗi hoặc cụt)`);
  const names = all.filter((n) => n !== BUCKET);
  let sum = 0;
  for (const n of names) {
    const { stdout: info } = await wrangler("r2", "bucket", "info", n);
    const size = parseBucketSize(info);
    if (size == null || Number.isNaN(size)) throw new Error(`không đọc được dung lượng bucket ${n}`);
    console.log(`audio:sync: bucket ${n}: ${(size / 1000 ** 3).toFixed(2)} GB`);
    sum += size;
  }
  return sum;
}

async function remoteManifest() {
  try {
    const { stdout } = await wrangler("r2", "object", "get", `${BUCKET}/${MANIFEST}`, "--remote", "--pipe");
    return JSON.parse(stdout);
  } catch {
    return {};
  }
}

const tmp = mkdtempSync(join(tmpdir(), "audio-r2-"));
async function saveManifest(manifest) {
  const f = join(tmp, MANIFEST);
  writeFileSync(f, JSON.stringify(manifest));
  await wrangler("r2", "object", "put", `${BUCKET}/${MANIFEST}`, `--file=${f}`, "--content-type=application/json", "--remote");
}

async function pool(items, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

async function main() {
  const want = localSet();
  const mine = [...want.values()].reduce((a, f) => a + f.size, 0);
  const gb = (n) => (n / 1000 ** 3).toFixed(2);
  let others;
  try {
    others = await otherBucketsBytes();
  } catch (e) {
    console.error(`audio:sync: DỪNG. ${e.message}; không kiểm được luật 9 GB nên không tải gì.`);
    process.exit(1);
  }
  const total = mine + others;
  console.log(`audio:sync: ${want.size} tệp audio ${gb(mine)} GB + bucket khác ${gb(others)} GB = ${gb(total)} GB (giới hạn ${gb(MAX_BYTES)} GB)`);
  if (total >= MAX_BYTES) {
    console.error(`audio:sync: DỪNG. ${gb(total)} GB chạm luật dưới 9 GB của Việt; không tải gì.`);
    process.exit(1);
  }
  if (total >= 0.9 * MAX_BYTES) console.warn("audio:sync: cảnh báo, đã quá 90% hạn 9 GB.");

  const manifest = await remoteManifest();
  const upload = [...want].filter(([k, f]) => manifest[k]?.md5 !== f.md5).map(([k]) => k);
  const remove = Object.keys(manifest).filter((k) => !want.has(k));
  console.log(`audio:sync: tải ${upload.length} tệp, xoá ${remove.length} tệp cũ`);
  if (DRY) return;

  let done = 0;
  await pool(remove, async (k) => {
    await wrangler("r2", "object", "delete", `${BUCKET}/${k}`, "--remote");
    delete manifest[k];
  });
  await pool(upload, async (k) => {
    const f = want.get(k);
    await wrangler("r2", "object", "put", `${BUCKET}/${k}`, `--file=${f.path}`, "--content-type=audio/mpeg", "--remote");
    manifest[k] = { md5: f.md5, size: f.size };
    if (++done % 200 === 0) {
      await saveManifest(manifest);
      console.log(`audio:sync: ${done}/${upload.length}`);
    }
  });
  await saveManifest(manifest);
  console.log(`audio:sync: xong. ${BUCKET} có ${Object.keys(manifest).length} tệp, ${gb(mine)} GB; cả tài khoản ${gb(total)} GB / 9 GB (bucket khác ${gb(others)} GB).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
