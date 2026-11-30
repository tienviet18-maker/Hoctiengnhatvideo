# QC — takanotsume-the-smart-speaker-ep

- **Nguồn**: kênh 「【Japanese Anime】Eagle Talon Official Channel」, video 「【11話】「スマートスピーカー」【鷹の爪XX】」 (youtubeId `4TJwiGLVCb4`, 213 giây). Kiểm tự động khi làm gói: cho nhúng, công khai, chạy từ IP ở Nhật.
- **Clip**: 0.69–193.0 (192 giây, 74 dòng).
- **Dây chuyền**: `scripts/video-pipeline` — Whisper (âm thanh tải tạm, đã xoá) + phụ đề tự động YouTube; Gemini sửa chính tả/dấu câu theo 2 bản nghe, bỏ câu không chắc (5 câu bị bỏ trong đoạn), dịch + giải thích 11 ngôn ngữ; furigana kuromoji; cấp từ vựng theo `data/jlpt/`. Claude duyệt mẫu tiếng Việt/Anh theo lô.
- **Mốc thời gian**: theo Whisper.
- **Cấp độ**: N3.
