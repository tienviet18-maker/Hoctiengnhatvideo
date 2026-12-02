# QC — teppei-pronunciation-and-pitch-accent

- **Nguồn**: kênh 「Teppei」, video 「Japanese podcast for beginners (Nihongo con Teppei)#1592「発音とかアクセントとかについて！」」 (youtubeId `4ArA-N6DSxs`, 380 giây). Kiểm tự động khi làm gói: cho nhúng, công khai, chạy từ IP ở Nhật.
- **Clip**: 0.0–376.04 (376 giây, 68 dòng).
- **Dây chuyền**: `scripts/video-pipeline` — Whisper (âm thanh tải tạm, đã xoá) + phụ đề tự động YouTube; Gemini sửa chính tả/dấu câu theo 2 bản nghe, bỏ câu không chắc (3 câu bị bỏ trong đoạn), dịch + giải thích 11 ngôn ngữ; furigana kuromoji; cấp từ vựng theo `data/jlpt/`. Claude duyệt mẫu tiếng Việt/Anh theo lô.
- **Mốc thời gian**: theo Whisper.
- **Cấp độ**: N5.
