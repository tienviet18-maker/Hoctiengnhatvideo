import type { MetadataRoute } from "next";

// Web app manifest để Chrome/Android/Edge cho "Cài ứng dụng" và iPhone "Thêm vào MH chính"
// có tên + biểu tượng đúng, mở toàn màn hình như app.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MiraiGo: Học tiếng Nhật",
    short_name: "MiraiGo",
    description: "Xem phim vui, nghe truyện hay. Tiếng Nhật trong tay, giỏi lên mỗi ngày.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#133865",
    lang: "vi",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
