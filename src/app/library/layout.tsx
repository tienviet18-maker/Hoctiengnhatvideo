import type { Metadata } from "next";
import type { ReactNode } from "react";

// Trang /library là client component nên canonical đặt ở layout của đoạn này.
export const metadata: Metadata = { alternates: { canonical: "/library" } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
