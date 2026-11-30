import type { Metadata } from "next";
import NotFoundBody from "./NotFoundBody";

export const metadata: Metadata = { title: "404", robots: { index: false } };

/** Trang 404 (out/404.html): theo ngôn ngữ người dùng đã chọn, có nút về trang chủ. */
export default function NotFound() {
  return <NotFoundBody />;
}
