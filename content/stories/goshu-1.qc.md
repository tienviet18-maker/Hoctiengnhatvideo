# QC — goshu-1

- Nguồn: Phỏng theo 「セロ弾きのゴーシュ」 của 宮沢賢治 (Miyazawa Kenji, mất 1933; in 1934; public domain ở Nhật từ 1984 nên không được URAA phục hồi, public domain ở Mỹ). Claude viết lại bằng tiếng Nhật cho MiraiGo, giữ cốt truyện: buổi tập bị mắng, đêm con mèo tam thể và bản 'Săn hổ ở Ấn Độ', đêm chim cu học đô-rê-mi và ô kính vỡ. Tập 1/2; thay gói cũ sero-hiki-no-goshu.
- Chuẩn v2, cấp N3: 2187 ký tự, 71 câu, câu TB 30.8 ký tự, harder 6.3%, atLevel 26.3%.
- Furigana + romaji sinh bằng kuromoji qua `scripts/story-src/build.mjs`, cách đọc sửa tay: 楽長=がくちょう, 活動写真館=かつどうしゃしんかん, 一生けん命=いっしょうけんめい, 三毛猫=みけねこ, 水車小屋=すいしゃごや, 川ばた=かわばた, 印度=いんど, 虎狩=とらがり, 一羽=いちわ, 一ぺん=いっぺん, 屋根うら=やねうら, 窓わく=まどわく, 町はずれ=まちはずれ, 十日=とおか, 五、六度=ご ろく ど, 二、三枚=に さん まい, 楽譜=がくふ, 一人=ひとり, 夜中=よなか, 額=ひたい, 外=そと, 窓わくごと=まどわく ごと, ばりん=ばりん, ばたっと=ばたっと, かっこう鳥=かっこうどり, くり返しました=くりかえしました. Đã đọc lại toàn bộ.
- Từ vựng: 40 từ, cấp lấy từ `data/jlpt` (chỉ từ đúng cấp hoặc khó hơn, không lặp trong tập). Nghĩa 11 ngôn ngữ ở `content/sources/bungaku/glossary.json`.
- Dịch + giải thích: 10 ngôn ngữ dịch thẳng từ tiếng Nhật; zh-Hant chuyển từ zh-Hans bằng OpenCC (s2twp). Claude tự kiểm theo quy tắc của Việt: dịch ngược kiểm nghĩa, thuật ngữ nhất quán trong bộ.
- Audio: Google Cloud TTS, ghép thành một file liền public/audio/goshu-1/chapter.mp3 (mono 64 kbps, nghỉ 0,6 giây giữa câu, 0,9 giây khi đổi người nói), mốc từng câu đo theo mẫu PCM (`scripts/story-src/tts.mjs`). Giọng:
  - Người kể: `ja-JP-Chirp3-HD-Aoede`, tốc độ 0.88 (52 câu)
  - ゴーシュ: `ja-JP-Neural2-C`, tốc độ 1 (8 câu)
  - 楽長: `ja-JP-Neural2-C`, tốc độ 1.05, cao độ -7 (4 câu)
  - 三毛猫: `ja-JP-Neural2-B`, tốc độ 1.05, cao độ -3 (3 câu)
  - かっこう: `ja-JP-Neural2-B`, tốc độ 1, cao độ 6 (4 câu)
- Bìa: hệ bìa MiraiGo 文庫, phông Zen Maru Gothic.
