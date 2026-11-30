/**
 * Sổ ngữ pháp (dữ liệu dựng bởi scripts/grammar/build.mjs từ content/grammar/src/*.txt).
 * File này chỉ dùng phía máy chủ (trang tĩnh): mỗi trang chỉ mang dữ liệu của đúng một mẫu.
 */
import type { FuriganaSegment, JlptLevel, Translations } from "./content-schema";
import type { Scene } from "./learn";
import built from "../../content/grammar/built.json";

export interface GrammarScene extends Partial<Scene> {
  kind: "video" | "story";
  id: string;
  i: number;
  lv: JlptLevel;
  /** Bài VIP: chỉ có id, không có chữ */
  vip?: true;
}

export interface GrammarEntry {
  id: string;
  level: JlptLevel;
  pattern: string;
  pf?: FuriganaSegment[];
  conn: string;
  cf?: FuriganaSegment[];
  m: Translations;
  e: Translations;
  n?: Translations;
  /** Furigana cho cụm chữ Nhật chen trong m/e/n (khoá = cụm chữ) */
  jf?: Record<string, FuriganaSegment[]>;
  ex: { ja: string; f: FuriganaSegment[]; t: Translations; audio?: string }[];
  scenes: GrammarScene[];
  sceneTotal: number;
}

export const GRAMMAR = built as unknown as GrammarEntry[];

export function getGrammar(id: string): GrammarEntry | undefined {
  return GRAMMAR.find((g) => g.id === id);
}

/** Mẫu trước/sau trong cùng cấp (để lướt liền mạch như lật sổ). */
export function neighbors(id: string) {
  const g = getGrammar(id);
  if (!g) return {};
  const same = GRAMMAR.filter((x) => x.level === g.level);
  const k = same.findIndex((x) => x.id === id);
  const brief = (x?: GrammarEntry) => (x ? { id: x.id, pattern: x.pattern, pf: x.pf } : undefined);
  return { prev: brief(same[k - 1]), next: brief(same[k + 1]), index: k + 1, total: same.length };
}
