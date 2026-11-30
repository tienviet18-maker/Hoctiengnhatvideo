/**
 * Chạy sau gen-locked (postbuild). Cloudflare Workers gói miễn phí chỉ nhận tối đa
 * 20.000 tệp tĩnh mỗi lần deploy, nên:
 *  1. Bỏ audio của các truyện đã ẩn (content/hidden-stories.json) khỏi out/audio/.
 *     Truyện ẩn đã có bản v2 thay thế; link cũ vẫn mở được chữ, chỉ không còn audio.
 *  2. Đếm tổng số tệp trong out/ và dừng build nếu vượt ngưỡng an toàn, để lỗi hiện
 *     ngay ở bước build thay vì lúc wrangler deploy.
 * Hướng lâu dài: chuyển public/audio sang R2 (xem docs/engineering-standard.md).
 */
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const LIMIT = 20000;
const SAFE = 19500;

const hidden = JSON.parse(readFileSync(join(root, "content", "hidden-stories.json"), "utf8"));
let removed = 0;
for (const id of Object.keys(hidden)) {
  if (id.startsWith("_")) continue;
  const dir = join(out, "audio", id);
  if (!existsSync(dir)) continue;
  removed += readdirSync(dir).length;
  rmSync(dir, { recursive: true, force: true });
}

const count = (d) => {
  let n = 0;
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    n += statSync(p).isDirectory() ? count(p) : 1;
  }
  return n;
};
const total = count(out);
console.log(`prune-out: bỏ ${removed} tệp audio của truyện ẩn; out/ còn ${total} tệp (giới hạn ${LIMIT})`);
if (total > SAFE) {
  console.error(`prune-out: ${total} tệp vượt ngưỡng an toàn ${SAFE}; Cloudflare sẽ từ chối deploy khi quá ${LIMIT}.`);
  process.exit(1);
}
