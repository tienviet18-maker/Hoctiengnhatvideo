import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "../lib/seo";
import { LangProvider } from "../components/LangProvider";
import DocTitle from "../components/DocTitle";
import { SEARCH_INDEXING } from "../lib/firebase-config";
import TabBar from "../components/TabBar";
import MiniPlayer from "../components/MiniPlayer";
import AccountRoot from "../components/AccountRoot";
import ChunkReload from "../components/ChunkReload";

const bvp = Be_Vietnam_Pro({
  variable: "--font-bvp",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Chưa cho lập chỉ mục thì noindex toàn site (src/lib/firebase-config.ts SEARCH_INDEXING)
  ...(SEARCH_INDEXING ? {} : { robots: { index: false, follow: false } }),
  title: {
    default: "MiraiGo: Xem phim vui, nghe truyện hay",
    template: "%s · MiraiGo",
  },
  description:
    "Xem video, nghe và đọc truyện tiếng Nhật có furigana, bản dịch, giải thích từng câu, đúng cấp độ của bạn. Tiếng Nhật trong tay, giỏi lên mỗi ngày.",
  // Cài lên màn hình chính (iPhone): tên + mở toàn màn hình; manifest ở src/app/manifest.ts
  appleWebApp: { capable: true, title: "MiraiGo", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#133865",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${bvp.variable} h-full`}>
      <body className="min-h-full">
        <LangProvider>
          <AccountRoot />
          <ChunkReload />
          <div className="app-shell">
            {children}
            <Suspense fallback={null}>
              <MiniPlayer />
              <TabBar />
              <DocTitle />
            </Suspense>
          </div>
        </LangProvider>
      </body>
    </html>
  );
}
