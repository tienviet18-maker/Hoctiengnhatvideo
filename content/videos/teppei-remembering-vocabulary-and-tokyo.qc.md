# QC — teppei-remembering-vocabulary-and-tokyo

- **Nguồn**: kênh 「Teppei」, video 「Japanese podcast for beginners (Nihongo con Teppei)#1601「ボキャブラリーについて！」」 (youtubeId `GAKCj6UFOc8`, 345 giây). Kiểm tự động khi làm gói: cho nhúng, công khai, chạy từ IP ở Nhật.
- **Clip**: 4.82–339.02 (334 giây, 71 dòng).
- **Dây chuyền**: `scripts/video-pipeline` — Whisper (âm thanh tải tạm, đã xoá) + phụ đề tự động YouTube; Gemini sửa chính tả/dấu câu theo 2 bản nghe, bỏ câu không chắc (11 câu bị bỏ trong đoạn), dịch + giải thích 11 ngôn ngữ; furigana kuromoji; cấp từ vựng theo `data/jlpt/`. Claude duyệt mẫu tiếng Việt/Anh theo lô.
- **Mốc thời gian**: theo Whisper.
- **Cấp độ**: N5.
