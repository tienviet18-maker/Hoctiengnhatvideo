import type { Metadata } from "next";
import type { ReactNode } from "react";

// Trang /onboarding là client component nên canonical đặt ở layout của đoạn này.
export const metadata: Metadata = { alternates: { canonical: "/onboarding" } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
