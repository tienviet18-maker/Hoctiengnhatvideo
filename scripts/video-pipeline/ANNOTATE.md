# Hướng dẫn cho luồng Claude dịch video (thay Gemini)

iMac đã làm bước 1 và đẩy file thô vào `scripts/video-pipeline/raw/<youtubeId>.json`.
Việc của mỗi luồng: viết `raw/<youtubeId>.ann.json` cho các video được giao, rồi ghép gói và mở PR.

## Đầu vào `raw/<id>.json`
- `series`, `level` (N5–N1), `category`, `meta` (title, channel, duration)
- `lines[i]`: `start`, `end`, `text` (Whisper), `asr` (phụ đề tự động YouTube cùng khung giờ, có thể rỗng hoặc lẫn câu kế bên), `agree` (độ khớp 0–1)
- `clips`: danh sách clip, mỗi clip là danh sách chỉ số dòng

## Đầu ra `raw/<id>.ann.json`
```json
{"clips": {"0": {"titles": {"vi": "...", "en": "...", ...11 ngôn ngữ},
  "lines": [{"i": 12, "keep": true, "ja": "...",
     "translations": {11 ngôn ngữ}, "grammarNote": {11 ngôn ngữ},
     "vocab": [{"word": "...", "reading": "ひらがな", "meanings": {11 ngôn ngữ}}],
     "readings": [{"surface": "từ có kanji", "reading": "ひらがな"}]},
   {"i": 13, "keep": false}]}}, "usage": []}
```
Khoá ngôn ngữ đúng thứ tự: `vi, en, zh-Hans, zh-Hant, ko, tl, ne, id, pt, my, th`. Mọi dòng của clip phải có mặt (kể cả `keep:false`).

## Quy tắc (chuẩn v2, docs/content-standard.md)
1. `ja` = đúng lời được NÓI. Dùng 2 bản nghe (`text` Whisper + `asr`) để sửa nghe nhầm, kanji, dấu câu (、。？！). Không thêm hay bịa chữ. Tên nhân vật viết đúng (しんのすけ, ペッパ, アンパンマン...).
2. Hai bản lệch nhau mà không chắc → `keep:false`. Tiếng hét/nhạc/bập bẹ → `keep:false`. KHÔNG ĐOÁN.
3. `translations`: dịch thẳng từ tiếng Nhật, tự nhiên, giữ loại câu. Tiếng Việt là chuẩn cao nhất.
4. `grammarNote`: 1–2 câu mỗi ngôn ngữ, trích mẫu ngữ pháp trong 「」, sắc thái, cách dùng ngoài đời ở Nhật khi có. Cùng nội dung ở mọi ngôn ngữ.
5. `vocab`: 0–3 từ đúng cấp clip hoặc khó hơn, có trong câu (dạng từ điển hoặc đã chia). `build.py` tự bỏ từ dưới cấp/không có trong `data/jlpt/`.
6. `readings`: MỌI từ có kanji trong `ja`, cách đọc đúng theo ngữ cảnh (今日 きょう, 日本 にほん…). Việt yêu cầu mọi kanji đều có furigana.
7. `titles`: "<Tên kênh>: <chủ đề>" ở 11 ngôn ngữ. Phần sau dấu `:` của bản `en` thành id gói.

## Sau khi viết xong mỗi video
```bash
python3 scripts/video-pipeline/build.py <youtubeId>     # ghi gói + .qc.md + teaser, tự đăng ký content.ts
node scripts/gen-catalog.mjs && npm run qc
```
Một lô = 5–10 video. Gộp main trước khi mở PR; nếu `src/lib/content.ts` xung đột: lấy bản của main rồi chạy `python3 scripts/video-pipeline/register.py`.
`npm run verify` trên bản clone sạch, ghi `docs/review-log.md`, mở PR.

## Cách mới (12/2026): máy làm nháp, Claude chỉ sửa chỗ sai
1. `~/ytsub-test/whisper-env/bin/python scripts/video-pipeline/mt.py <id>`: dùng NLLB-200 1.3B (chạy trên iMac, `~/ytsub-test/nllb-1.3b-ct2`) để dịch nháp 11 ngôn ngữ, tự gắn mẫu ngữ pháp từ sổ ngữ pháp (`match:`) và lấy từ vựng đã duyệt.
2. `mt.py --table <id>`: in bảng duyệt gồm i | ja | asr | vi | en | mẫu ngữ pháp.
3. Claude viết `review/<id>.tsv`, chỉ cho những dòng cần sửa (các cột cách nhau bằng TAB):
   - `i ja vi en`: sửa dòng; `=` là giữ nguyên.
   - `i x`: bỏ dòng.
   - `i + ja vi en`: mở lại dòng máy đã bỏ.
   - `i g id1,id2`: đặt mẫu ngữ pháp theo id trong sổ.
   - `i n <giải thích vi> <giải thích en>`: câu không có mẫu trong sổ.
   - `title vi en`: sửa tiêu đề.
4. `mt.py --apply <id> review/<id>.tsv`: 9 ngôn ngữ còn lại được dịch lại từ câu tiếng Anh đã duyệt. Sau đó chạy `build.py` như bình thường.

## Cập nhật 2/12/2026: không đưa bản dịch máy lên app
NLLB dịch sai từ vựng cơ bản ở ko, th, my, ne (ví dụ キュウリ thành "óc chó"), và bước kiểm tra chéo không bắt được. Vì vậy:
1. `mt.py --draft <id>`: máy làm nháp ja và tự gắn mẫu ngữ pháp, từ vựng. Không dịch.
2. `mt.py --table <id>`: in bảng duyệt.
3. Claude viết tay `review/<id>.tsv`, các cột cách nhau bằng TAB, ngôn ngữ theo thứ tự vi en zh-Hans ko tl ne id pt my th (zh-Hant do OpenCC đổi từ zh-Hans):
   - `i T ja <10 bản dịch>`: dòng có bản dịch.
   - `i x`: bỏ dòng.
   - `i g id,id`: đặt mẫu ngữ pháp.
   - `i N <10 giải thích>`: giải thích riêng.
   - `title <10>`: tiêu đề.
4. `mt.py --hand <id> review/<id>.tsv`: dòng nào thiếu ngôn ngữ thì báo lỗi, không ghi gói. Sau đó chạy `build.py`.
