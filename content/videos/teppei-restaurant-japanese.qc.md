# QC — teppei-restaurant-japanese

- **Nguồn**: kênh 「Teppei」, video 「Japanese podcast for beginners (Nihongo con Teppei)#1587「レストランでの日本語について！」」 (youtubeId `C2h06jqJcH0`, 565 giây). Kiểm tự động khi làm gói: cho nhúng, công khai, chạy từ IP ở Nhật.
- **Clip**: 0.0–557.85 (558 giây, 104 dòng).
- **Dây chuyền**: `scripts/video-pipeline` — Whisper (âm thanh tải tạm, đã xoá) + phụ đề tự động YouTube; Gemini sửa chính tả/dấu câu theo 2 bản nghe, bỏ câu không chắc (0 câu bị bỏ trong đoạn), dịch + giải thích 11 ngôn ngữ; furigana kuromoji; cấp từ vựng theo `data/jlpt/`. Claude duyệt mẫu tiếng Việt/Anh theo lô.
- **Mốc thời gian**: theo Whisper.
- **Cấp độ**: N5.
