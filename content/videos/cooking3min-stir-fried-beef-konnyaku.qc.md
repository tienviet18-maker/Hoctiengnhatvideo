# QC — cooking3min-stir-fried-beef-konnyaku

- **Nguồn**: kênh 「キユーピー3分クッキング【CBCテレビ公式】」, video 「牛こんごぼう炒め　こてら みや（2026年11月25日放送）【３分クッキング公式】」 (youtubeId `u8Qwq_wRlSI`, 384 giây). Kiểm tự động khi làm gói: cho nhúng, công khai, chạy từ IP ở Nhật.
- **Clip**: 0.24–382.8 (383 giây, 103 dòng).
- **Dây chuyền**: `scripts/video-pipeline` — Whisper (âm thanh tải tạm, đã xoá) + phụ đề tự động YouTube; Gemini sửa chính tả/dấu câu theo 2 bản nghe, bỏ câu không chắc (12 câu bị bỏ trong đoạn), dịch + giải thích 11 ngôn ngữ; furigana kuromoji; cấp từ vựng theo `data/jlpt/`. Claude duyệt mẫu tiếng Việt/Anh theo lô.
- **Mốc thời gian**: theo Whisper.
- **Cấp độ**: N3.
