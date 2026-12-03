import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";

/**
 * Mọi trang (page.tsx) phải tự khai báo canonical: ở chính page.tsx, hoặc ở layout.tsx của đoạn đó
 * khi page là client component. Thiếu là Search Console báo "Trang trùng lặp, người dùng chưa chọn
 * trang chính tắc". Layout gốc KHÔNG được đặt canonical (trang quên khai báo sẽ thừa hưởng trang chủ).
 */
const APP = "src/app";

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return pages(full);
    return name === "page.tsx" ? [full] : [];
  });
}

const declaresCanonical = (src: string) => /canonical|detailMetadata\(/.test(src);

test("root layout sets no canonical", () => {
  assert.ok(!/canonical/.test(readFileSync(join(APP, "layout.tsx"), "utf8")));
});

test("every page declares its own canonical (page or its segment layout), or is noindex", () => {
  const missing: string[] = [];
  for (const file of pages(APP)) {
    const src = readFileSync(file, "utf8");
    const layout = join(dirname(file), "layout.tsx");
    const layoutSrc = dirname(file) !== APP && existsSync(layout) ? readFileSync(layout, "utf8") : "";
    if (declaresCanonical(src) || declaresCanonical(layoutSrc) || /index:\s*false/.test(src)) continue;
    missing.push(relative(APP, file));
  }
  assert.deepEqual(missing, []);
});
