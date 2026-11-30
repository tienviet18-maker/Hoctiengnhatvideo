# QC — lamp-2

- Nguồn: Phỏng theo 「おじいさんのランプ」 của 新美南吉 (Niimi Nankichi, mất 1943; in 1942; public domain ở Nhật từ 1994, trước URAA nên cũng PD ở Mỹ). Claude viết lại bằng tiếng Nhật cho MiraiGo. Tập 2/2: điện về làng, ý định đốt nhà trưởng làng, đêm bên bờ ao đập vỡ những cây đèn và con đường mới. Thay gói cũ ojiisan-no-lamp.
- Chuẩn v2, cấp N3: 1994 ký tự, 66 câu, câu TB 30.2 ký tự, harder 10.0%, atLevel 21.8%.
- Furigana + romaji sinh bằng kuromoji qua `scripts/story-src/build.mjs`, cách đọc sửa tay: 東一=とういち, 巳之助=みのすけ, 大野=おおの, 区長=くちょう, 子守=こもり, 人力車=じんりきしゃ, 文明開化=ぶんめいかいか, 一けん一けん=いっけん いっけん, 一けん=いっけん, 寄り合い=よりあい, 火打ち石=ひうちいし, 電信柱=でんしんばしら, 村はずれ=むらはずれ, 五十年=ごじゅうねん, 五十=ごじゅう, 十三歳=じゅうさんさい, 一生=いっしょう, 真剣=しんけん, 仕入れ=しいれ, お嫁さん=およめさん, 二人=ふたり, 暗やみ=くらやみ, 三つ目=みっつめ, 四つ目=よっつめ, 二つ目=ふたつめ, 一本=いっぽん, 野道=のみち, 夜道=よみち, 昼間=ひるま, 天井=てんじょう, 日に日に=ひ に ひ に, 家の者=いえ の もの, 足もと=あしもと, 今夜=こんや, 一つずつ=ひとつずつ, 一つ一つ=ひとつ ひとつ, 東一君=とういち くん, 竹の台=たけ の だい, からには=から には, あんどん=あんどん, おろし値=おろしね, 宝物=たからもの, いっしょうけんめい=いっしょうけんめい, 人が集まる=ひと が あつまる, だがし屋=だがしや, こりゃあ=こりゃあ, 通って=かよって, 明かりの下=あかり の した, さえいなければ=さえ いなければ, ちぇっ=ちぇっ, 車に=くるま に, みんな火=みんな ひ, なみだ=なみだ, 歩けばいい=あるけば いい, かざってもいい=かざっても いい. Đã đọc lại toàn bộ.
- Từ vựng: 19 từ, cấp lấy từ `data/jlpt` (chỉ từ đúng cấp hoặc khó hơn, không lặp trong tập). Nghĩa 11 ngôn ngữ ở `content/sources/bungaku/glossary.json`.
- Dịch + giải thích: 10 ngôn ngữ dịch thẳng từ tiếng Nhật; zh-Hant chuyển từ zh-Hans bằng OpenCC (s2twp). Claude tự kiểm theo quy tắc của Việt: dịch ngược kiểm nghĩa, thuật ngữ nhất quán trong bộ.
- Audio: Google Cloud TTS, ghép thành một file liền public/audio/lamp-2/chapter.mp3 (mono 64 kbps, nghỉ 0,6 giây giữa câu, 0,9 giây khi đổi người nói), mốc từng câu đo theo mẫu PCM (`scripts/story-src/tts.mjs`). Giọng:
  - Người kể: `ja-JP-Chirp3-HD-Aoede`, tốc độ 0.88 (40 câu)
  - おじいさん: `ja-JP-Neural2-C`, tốc độ 0.95, cao độ -6 (9 câu)
  - 東一: `ja-JP-Neural2-B`, tốc độ 1.08, cao độ 8 (3 câu)
  - 巳之助: `ja-JP-Neural2-C`, tốc độ 1.02, cao độ 2 (12 câu)
  - ランプ屋: `ja-JP-Neural2-C`, tốc độ 1.05, cao độ -3 (0 câu)
  - 村人: `ja-JP-Neural2-C`, tốc độ 1, cao độ -1 (2 câu)
  - だがし屋: `ja-JP-Neural2-B`, tốc độ 0.95, cao độ -5 (0 câu)
- Bìa: hệ bìa MiraiGo 文庫, phông Zen Maru Gothic.
