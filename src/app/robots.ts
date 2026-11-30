import type { MetadataRoute } from "next";
import { SEARCH_INDEXING } from "../lib/firebase-config";
import { SITE_URL } from "../lib/seo";

export const dynamic = "force-static";

/** Chưa cho lập chỉ mục thì chặn mọi máy tìm kiếm; bật SEARCH_INDEXING thì mở và trỏ tới sitemap. */
export default function robots(): MetadataRoute.Robots {
  return SEARCH_INDEXING
    ? { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/_locked/"] }, sitemap: `${SITE_URL}/sitemap.xml` }
    : { rules: { userAgent: "*", disallow: "/" } };
}
