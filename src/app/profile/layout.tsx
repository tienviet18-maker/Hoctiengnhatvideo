import type { Metadata } from "next";
import type { ReactNode } from "react";

// Trang /profile là client component nên canonical đặt ở layout của đoạn này.
export const metadata: Metadata = { alternates: { canonical: "/profile" } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
