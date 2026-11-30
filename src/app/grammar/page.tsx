import type { Metadata } from "next";
import GrammarList from "./GrammarList";
import { GRAMMAR } from "../../lib/grammar";

export const metadata: Metadata = {
  title: "Sổ ngữ pháp tiếng Nhật N5–N1",
  description: "Sổ tay ngữ pháp tiếng Nhật chia theo cấp N5–N1: nghĩa, cách nối, ví dụ có furigana và giọng đọc, kèm cảnh thật trong truyện và video.",
  alternates: { canonical: "/grammar" },
};

export default function GrammarPage() {
  const counts = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };
  for (const g of GRAMMAR) counts[g.level]++;
  return <GrammarList counts={counts} />;
}
