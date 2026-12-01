/**
 * Đoạn học trong một video YouTube. Mỗi bài video là một clip nằm giữa video gốc
 * (trung vị bắt đầu ở giây ~128 của video dài ~11 phút), nên trình phát phải mở đúng
 * đoạn này thay vì từ giây 0. Cùng công thức với scripts/gen-catalog.mjs.
 */
export function clipWindow(
  lines: readonly { start: number; end: number }[],
  durationSec: number,
  episode = false,
): { start: number; end: number } {
  // Trọn tập: phát 0:00 đến hết. Gói cũ là đoạn trích: chỉ phát đúng đoạn có phụ đề (ghi rõ "Đoạn trích"),
  // để không có cảnh video 13 phút mà chỉ vài câu phụ đề (chủ app báo lỗi 2/12). Gói cũ đang được làm lại thành trọn tập.
  if (!lines.length || episode) return { start: 0, end: durationSec };
  return {
    start: Math.max(0, Math.floor(lines[0].start - 2)),
    end: Math.min(durationSec, Math.ceil(lines[lines.length - 1].end + 1.5)),
  };
}
