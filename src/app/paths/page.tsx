import type { Metadata } from "next";
import PathsClient from "./PathsClient";

export const metadata: Metadata = { title: "Lộ trình học", alternates: { canonical: "/paths" } };

export default function PathsPage() {
  return <PathsClient />;
}
