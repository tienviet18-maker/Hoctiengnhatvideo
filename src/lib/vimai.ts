/**
 * Hệ sinh thái ViMai hiển thị ở tab Tôi. Logo chép từ vimai.jp/images/products/*.v2.webp
 * vào public/vimai/ (không phụ thuộc domain khác); mỗi thẻ mở trang web của app đó.
 * Danh sách đầy đủ: vimai.jp/products (VIMAI_ALL_URL).
 */
import type { LanguageCode } from "./content-schema";

export type VimaiAppKey =
  | "vicare" | "menkyo" | "vibjt" | "vijpt" | "maimai"
  | "kids" | "kaigo" | "taxi" | "transport" | "seibi";

export interface VimaiApp {
  key: VimaiAppKey;
  name: string;
  icon: string;
  url: string;
}

export const VIMAI_APPS: VimaiApp[] = [
  { key: "vicare", name: "ViCare", icon: "/vimai/vicare.webp", url: "https://vicare.vimai.jp/" },
  { key: "menkyo", name: "ViMai Menkyo", icon: "/vimai/menkyo.webp", url: "https://menkyo.vimai.jp/" },
  { key: "vibjt", name: "ViBJT", icon: "/vimai/vibjt.webp", url: "https://bjt.vimai.jp/" },
  { key: "vijpt", name: "ViJPT", icon: "/vimai/vijpt.webp", url: "https://jpt.vimai.jp/" },
  { key: "maimai", name: "MaiMai", icon: "/vimai/maimai.webp", url: "https://maimai.vimai.jp/" },
  { key: "kids", name: "ViMai Kids", icon: "/vimai/kids.webp", url: "https://kids.vimai.jp/" },
  { key: "kaigo", name: "Tokutei Kaigo", icon: "/vimai/kaigo.webp", url: "https://kaigo.vimai.jp/" },
  { key: "taxi", name: "Tokutei Taxi", icon: "/vimai/taxi.webp", url: "https://tokutei-taxi.vimai.jp/" },
  { key: "transport", name: "Tokutei Transport", icon: "/vimai/transport.webp", url: "https://tokutei-transport.vimai.jp/" },
  { key: "seibi", name: "ViMai Seibi", icon: "/vimai/seibi.webp", url: "https://gino1-seibi.vimai.jp/" },
];

/** Trang liệt kê mọi app ViMai. */
export const VIMAI_ALL_URL = "https://vimai.jp/products";

/** ID app trên App Store (số), điền khi app đã lên store. */
export const APP_STORE_ID: string | null = null;

/**
 * Link "Viết đánh giá" do người dùng chủ động bấm: Apple không giới hạn số lần
 * (khác với SKStoreReviewController, tối đa 3 lần/năm). Xem docs/ux-plan.md mục 5.
 */
export function writeReviewUrl(): string | null {
  return APP_STORE_ID ? `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review` : null;
}

/** Mã ngôn ngữ của MiraiGo -> tiền tố đường dẫn của vimai.jp (tiếng Việt không có tiền tố). */
const VIMAI_LOCALE: Record<LanguageCode, string> = {
  vi: "", en: "en", "zh-Hans": "zh-hans", "zh-Hant": "zh-hant", ko: "ko", tl: "fil",
  ne: "ne", id: "id", pt: "pt-br", my: "my", th: "th", si: "si",
};

/**
 * Trang của vimai.jp theo ngôn ngữ đang chọn. Chính sách bảo mật, điều khoản, hoàn tiền, thông tin người bán
 * và trang hỗ trợ dùng chung cho cả hệ sinh thái (đã nêu tên MiraiGo), giống ViBJT.
 */
export function vimaiUrl(path: "privacy" | "terms" | "refund" | "seller" | "support" | "products", lang: LanguageCode): string {
  const loc = VIMAI_LOCALE[lang] ?? "";
  return `https://vimai.jp/${loc ? `${loc}/` : ""}${path}`;
}
