# QC — yuta-learn-japanese-with-a

- **Nguồn**: kênh 「Nihongo-Learning」, video 「Comprehensible Japanese - Let’s Study Japanese with a Cup! / Japanese Listening Practice」 (youtubeId `bRecoD9OsaM`, 357 giây). Kiểm tự động khi làm gói: cho nhúng, công khai, chạy từ IP ở Nhật.
- **Clip**: 0.4–342.72 (342 giây, 38 dòng).
- **Dây chuyền**: `scripts/video-pipeline` — Whisper (âm thanh tải tạm, đã xoá) + phụ đề tự động YouTube; Gemini sửa chính tả/dấu câu theo 2 bản nghe, bỏ câu không chắc (15 câu bị bỏ trong đoạn), dịch + giải thích 11 ngôn ngữ; furigana kuromoji; cấp từ vựng theo `data/jlpt/`. Claude duyệt mẫu tiếng Việt/Anh theo lô.
- **Mốc thời gian**: theo Whisper.
- **Cấp độ**: N5.
