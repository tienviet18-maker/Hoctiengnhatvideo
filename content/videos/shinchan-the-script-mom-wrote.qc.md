# QC — shinchan-the-script-mom-wrote

- **Nguồn**: kênh 「【アニメ】クレヨンしんちゃん公式チャンネル」, video 「【クレヨンしんちゃん】母ちゃんが書いたシナリオだゾ《アニメ公式》」 (youtubeId `UQCj4ejUOjg`, 454 giây). Kiểm tự động khi làm gói: cho nhúng, công khai, chạy từ IP ở Nhật.
- **Clip**: 1.04–437.96 (437 giây, 117 dòng).
- **Dây chuyền**: `scripts/video-pipeline` — Whisper (âm thanh tải tạm, đã xoá) + phụ đề tự động YouTube; Gemini sửa chính tả/dấu câu theo 2 bản nghe, bỏ câu không chắc (16 câu bị bỏ trong đoạn), dịch + giải thích 11 ngôn ngữ; furigana kuromoji; cấp từ vựng theo `data/jlpt/`. Claude duyệt mẫu tiếng Việt/Anh theo lô.
- **Mốc thời gian**: theo Whisper.
- **Cấp độ**: N4.
