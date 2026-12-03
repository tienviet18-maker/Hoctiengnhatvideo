import type { Metadata } from "next";
import HomeClient from "./HomeClient";

// Canonical riêng cho trang chủ (Search Console: "Trang trùng lặp, người dùng chưa chọn trang chính tắc").
// Không đặt canonical ở layout gốc: trang con nào quên khai báo sẽ thừa hưởng canonical trang chủ.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function HomePage() {
  return <HomeClient />;
}
