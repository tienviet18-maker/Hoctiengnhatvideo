import type { MetadataRoute } from "next";
import { SEARCH_INDEXING } from "../lib/firebase-config";
import { SITE_URL } from "../lib/seo";
import { STORY_INDEX, VIDEO_INDEX } from "../lib/catalog.generated";
import { PATHS } from "../lib/paths";

export const dynamic = "force-static";

/**
 * Danh sách trang cho máy tìm kiếm: trang chính, mọi video, mọi truyện đang hiện (truyện ẩn
 * đã noindex nên không đưa vào), các lộ trình. Khi chưa cho lập chỉ mục thì để trống.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SEARCH_INDEXING) return [];
  const page = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "weekly",
    priority,
  });
  return [
    page("/", 1),
    page("/video", 0.9),
    page("/books", 0.8),
    page("/paths", 0.8),
    ...PATHS.map((p) => page(`/paths/${p.id}`, 0.6)),
    ...VIDEO_INDEX.map((v) => page(`/watch/${v.id}`, 0.7)),
    ...STORY_INDEX.filter((s) => !s.hidden).map((s) => page(`/read/${s.id}`, 0.7)),
  ];
}
