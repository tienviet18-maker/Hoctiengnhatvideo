/**
 * Chạy sau gen-locked (postbuild). Cloudflare Workers gói miễn phí chỉ nhận tối đa
 * 20.000 tệp tĩnh mỗi lần deploy, nên:
 *  1. Bỏ audio của các truyện đã ẩn (content/hidden-stories.json) khỏi out/audio/.
 *     Truyện ẩn đã có bản v2 thay thế; link cũ vẫn mở được chữ, chỉ không còn audio.
 *  2. Bỏ trang /read/<id> và /drive/<id> của truyện ẩn (mỗi truyện ~10 tệp html + prefetch).
 *     Worker chuyển link cũ sang bản thay thế (worker/hidden.generated.ts, ghi lại ở đây
 *     mỗi lần build cho khớp content/hidden-stories.json), hoặc về /books nếu không có bản thay.
 *  3. Đếm tổng số tệp trong out/ và dừng build nếu vượt ngưỡng an toàn, để lỗi hiện
 *     ngay ở bước build thay vì lúc wrangler deploy.
 * Hướng lâu dài: chuyển public/audio sang R2 (xem docs/engineering-standard.md).
 */
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const LIMIT = 20000;
const SAFE = 19500;

const hidden = JSON.parse(readFileSync(join(root, "content", "hidden-stories.json"), "utf8"));
const ids = Object.keys(hidden).filter((id) => !id.startsWith("_"));
let removed = 0;
let pages = 0;
const countDir = (d) => (existsSync(d) ? readdirSync(d).length : 0);
for (const id of ids) {
  const dir = join(out, "audio", id);
  removed += countDir(dir);
  rmSync(dir, { recursive: true, force: true });
  for (const section of ["read", "drive"]) {
    const base = join(out, section, id);
    pages += countDir(base);
    rmSync(base, { recursive: true, force: true });
    for (const ext of [".html", ".txt"]) {
      if (existsSync(base + ext)) {
        rmSync(base + ext);
        pages++;
      }
    }
  }
}
writeFileSync(join(root, "worker", "hidden.generated.ts"), renderHidden(hidden));

const count = (d) => {
  let n = 0;
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    n += statSync(p).isDirectory() ? count(p) : 1;
  }
  return n;
};
const total = count(out);
console.log(`prune-out: bỏ ${removed} tệp audio + ${pages} tệp trang của ${ids.length} truyện ẩn; out/ còn ${total} tệp (giới hạn ${LIMIT})`);
if (total > SAFE) {
  console.error(`prune-out: ${total} tệp vượt ngưỡng an toàn ${SAFE}; Cloudflare sẽ từ chối deploy khi quá ${LIMIT}.`);
  process.exit(1);
}

/** Bảng id truyện ẩn -> bản thay (null = về /books) cho worker. */
export function renderHidden(map) {
  const rows = Object.entries(map)
    .filter(([id]) => !id.startsWith("_"))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, to]) => `  ${JSON.stringify(id)}: ${to == null ? "null" : JSON.stringify(to)},`);
  return `// Tự sinh bởi scripts/prune-out.mjs từ content/hidden-stories.json. Không sửa tay.\nexport const HIDDEN_STORIES: Record<string, string | null> = {\n${rows.join("\n")}\n};\n`;
}
