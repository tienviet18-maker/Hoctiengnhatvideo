/**
 * Phần "học" chạy ngầm sau giải trí: từ đã biết, cảnh gốc của thẻ ôn, chấm điểm nói, dựng mini game.
 * Hàm thuần (không đụng localStorage, không import lúc chạy) để test bằng `npm test`.
 */
import type { FuriganaSegment, Translations, VocabItem } from "./content-schema";

/* ---------- Trạng thái từ: mới / đang học / đã biết ---------- */

export type WordStatus = "new" | "learning" | "known";

/** Khóa của một từ trong bộ "từ đã biết" và trong bộ thẻ. */
export const wordKey = (word: string, reading: string) => `${word}|${reading}`;

/** Thẻ ôn có khoảng cách từ ngần này ngày trở lên thì coi như đã thuộc. */
export const MASTERED_DAYS = 21;

export function statusOf(
  key: string,
  known: Record<string, number>,
  deck: ReadonlyMap<string, { interval: number }>,
): WordStatus {
  if ((known[key] ?? 0) > 0) return "known";
  const card = deck.get(key);
  if (!card) return "new";
  return card.interval >= MASTERED_DAYS ? "known" : "learning";
}

/** Đếm từ của một tập/chương theo trạng thái (mỗi từ tính một lần). */
export function coverage(vocab: VocabItem[], status: (v: VocabItem) => WordStatus) {
  const seen = new Set<string>();
  let known = 0;
  let learning = 0;
  for (const v of vocab) {
    const k = wordKey(v.word, v.reading);
    if (seen.has(k)) continue;
    seen.add(k);
    const s = status(v);
    if (s === "known") known++;
    else if (s === "learning") learning++;
  }
  const total = seen.size;
  return { total, known, learning, pct: total ? Math.round((known / total) * 100) : 0 };
}

/* ---------- Cảnh gốc của thẻ ôn ---------- */

/** Câu nơi người dùng gặp từ: chép lại lúc lưu, nên ôn được cả khi nội dung là VIP hay đã đổi. */
export interface Scene {
  kind: "video" | "story";
  /** id gói */
  id: string;
  /** Chỉ số câu trong gói */
  i: number;
  ja: string;
  f: FuriganaSegment[];
  /** Bản dịch: chỉ giữ ngôn ngữ đang dùng + en cho nhẹ bộ nhớ */
  t: Translations;
  /** Video: mã YouTube + giây bắt đầu/kết thúc của câu */
  yt?: string;
  s?: number;
  e?: number;
  /** Truyện: audio của câu (file riêng hoặc `chapter.mp3#t=a,b`) */
  audio?: string;
  /** Tên bài (ngôn ngữ đang dùng + en) */
  title?: Translations;
}

export function slimTranslations(t: Translations, lang: string): Translations {
  const out: Translations = {};
  for (const k of [lang, "en"] as (keyof Translations)[]) if (t[k]) out[k] = t[k];
  return out;
}

/** Đoạn [a, b] giây trong đường dẫn media fragment `...#t=a,b`. */
export function fragmentRange(audio: string): { src: string; start: number; end: number | null } {
  const m = audio.match(/^(.*)#t=([\d.]+)(?:,([\d.]+))?$/);
  if (!m) return { src: audio, start: 0, end: null };
  return { src: m[1], start: Number(m[2]), end: m[3] ? Number(m[3]) : null };
}

/* ---------- Chấm điểm nói (shadowing) ---------- */

const PUNCT = /[\s　。、！？!?,.・「」『』（）()【】…―\-~〜♪"'“”]/g;
const kata2hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** Số viết bằng chữ số rộng/hẹp coi như nhau. */
const narrow = (s: string) => s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

export function normalizeSpeech(s: string): string {
  return kata2hira(narrow(s)).replace(PUNCT, "").toLowerCase();
}

/** Cách đọc cả câu bằng kana, ghép từ furigana. */
export function readingOf(f: FuriganaSegment[]): string {
  return f.map((x) => x.reading || x.surface).join("");
}

/** Dãy con chung dài nhất: trả về mảng đánh dấu ký tự nào của `a` khớp với `b`. */
export function lcsMask(a: string, b: string): boolean[] {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const mask = new Array(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      mask[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return mask;
}

function similarity(target: string, heard: string): number {
  if (!target) return 0;
  const hit = lcsMask(target, heard).filter(Boolean).length;
  // Phạt nói thừa nhiều: chia cho độ dài lớn hơn
  return hit / Math.max(target.length, heard.length);
}

/**
 * Điểm 0–100 cho câu nhận dạng được so với câu gốc. Máy nhận dạng có thể trả kanji hay kana,
 * nên so với cả mặt chữ lẫn cách đọc và lấy điểm cao hơn.
 */
export function speechScore(ja: string, f: FuriganaSegment[], heard: string): number {
  const h = normalizeSpeech(heard);
  if (!h) return 0;
  const a = similarity(normalizeSpeech(ja), h);
  const b = similarity(normalizeSpeech(readingOf(f)), h);
  return Math.round(Math.max(a, b) * 100);
}

/** Ký tự nào của câu gốc (mặt chữ, giữ dấu câu) đã nói đúng: để tô xanh/đỏ từng chữ. */
export function spokenMask(ja: string, heard: string): boolean[] {
  const h = normalizeSpeech(heard);
  const chars = [...ja];
  const keep: number[] = [];
  let norm = "";
  chars.forEach((c, i) => {
    const n = normalizeSpeech(c);
    if (n) {
      keep.push(i);
      norm += n;
    }
  });
  const mask = lcsMask(norm, h);
  const out = chars.map((c) => !normalizeSpeech(c)); // dấu câu: không tính
  keep.forEach((ci, k) => {
    out[ci] = mask[k] ?? false;
  });
  return out;
}

/* ---------- Mini game: xếp câu, điền từ ---------- */

/**
 * Chia câu thành cụm kiểu bunsetsu để xếp lại: mỗi cụm = mảnh kanji + đuôi kana theo sau.
 * Dấu mở ngoặc dính vào cụm sau. Nhiều hơn `max` cụm thì gộp đôi các cụm ngắn nhất.
 */
export function chunkSentence(f: FuriganaSegment[], max = 6, words: string[] = []): FuriganaSegment[][] {
  // Không cắt ngang một từ vựng có trong câu (賭け事 không thành 賭け | 事)
  const full = f.map((s) => s.surface).join("");
  const spans: [number, number][] = [];
  for (const w of words) {
    const at = w ? full.indexOf(w) : -1;
    if (at >= 0) spans.push([at, at + w.length]);
  }
  const inside = (p: number) => spans.some(([a, b]) => a < p && p < b);
  const chunks: FuriganaSegment[][] = [];
  let cur: FuriganaSegment[] = [];
  let curHasKana = false;
  let pos = 0;
  for (const seg of f) {
    const here = pos;
    pos += seg.surface.length;
    if (seg.reading) {
      // Kanji mới sau phần kana: sang cụm mới
      if (cur.length && curHasKana && !inside(here) && !/^[「『（(]+$/.test(cur.map((s) => s.surface).join(""))) {
        chunks.push(cur);
        cur = [];
        curHasKana = false;
      }
      cur.push(seg);
    } else {
      cur.push(seg);
      curHasKana = true;
    }
  }
  if (cur.length) chunks.push(cur);
  const len = (c: FuriganaSegment[]) => c.reduce((n, s) => n + s.surface.length, 0);
  while (chunks.length > max) {
    let best = 0;
    for (let i = 1; i < chunks.length - 1; i++) if (len(chunks[i]) + len(chunks[i + 1]) < len(chunks[best]) + len(chunks[best + 1])) best = i;
    chunks.splice(best, 2, [...chunks[best], ...chunks[best + 1]]);
  }
  return chunks;
}

/**
 * Câu có chỗ trống cho từ `word`: chỉ nhận khi từ trùng nguyên văn trong câu và không cắt ngang
 * mảnh kanji (để phần còn lại vẫn giữ furigana). Trả về phần trước/sau ở dạng mảnh furigana.
 */
export function clozeSplit(
  f: FuriganaSegment[],
  word: string,
): { before: FuriganaSegment[]; after: FuriganaSegment[] } | null {
  const full = f.map((s) => s.surface).join("");
  const at = full.indexOf(word);
  if (at < 0 || !word) return null;
  const end = at + word.length;
  const before: FuriganaSegment[] = [];
  const after: FuriganaSegment[] = [];
  let pos = 0;
  for (const seg of f) {
    const a = pos;
    const b = pos + seg.surface.length;
    pos = b;
    if (b <= at) before.push(seg);
    else if (a >= end) after.push(seg);
    else if (seg.reading) {
      // Mảnh kanji phải nằm gọn trong chỗ trống
      if (a < at || b > end) return null;
    } else {
      if (a < at) before.push({ surface: seg.surface.slice(0, at - a), reading: "" });
      if (b > end) after.push({ surface: seg.surface.slice(end - a), reading: "" });
    }
  }
  return { before, after };
}

/** Điểm một lượt chơi: 100 + thưởng nhanh (tối đa 50), nhân combo (×1, ×1.5, ×2… tối đa ×3). */
export function roundPoints(msLeft: number, msTotal: number, combo: number): number {
  const speed = Math.round(50 * Math.max(0, Math.min(1, msLeft / Math.max(1, msTotal))));
  const mult = Math.min(3, 1 + 0.5 * Math.max(0, combo - 1));
  return Math.round((100 + speed) * mult);
}
