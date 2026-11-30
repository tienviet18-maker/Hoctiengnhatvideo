# QC — goshu-2

- Nguồn: Phỏng theo 「セロ弾きのゴーシュ」 của 宮沢賢治 (Miyazawa Kenji, mất 1933; in 1934; public domain ở Nhật và Mỹ). Claude viết lại bằng tiếng Nhật cho MiraiGo. Tập 2/2: đêm chú lửng con gõ trống, đêm mẹ con chuột đồng chữa bệnh trong thân đàn, buổi hòa nhạc và lời xin lỗi chim cu.
- Chuẩn v2, cấp N3: 2173 ký tự, 69 câu, câu TB 31.5 ký tự, harder 7.0%, atLevel 29.4%.
- Furigana + romaji sinh bằng kuromoji qua `scripts/story-src/build.mjs`, cách đọc sửa tay: 楽長=がくちょう, 活動写真館=かつどうしゃしんかん, 一生けん命=いっしょうけんめい, 三毛猫=みけねこ, 水車小屋=すいしゃごや, 川ばた=かわばた, 印度=いんど, 虎狩=とらがり, 一羽=いちわ, 一ぺん=いっぺん, 屋根うら=やねうら, 窓わく=まどわく, 町はずれ=まちはずれ, 十日=とおか, 五、六度=ご ろく ど, 二、三枚=に さん まい, 楽譜=がくふ, 一人=ひとり, 夜中=よなか, 額=ひたい, 外=そと, 窓わくごと=まどわく ごと, ばりん=ばりん, ばたっと=ばたっと, かっこう鳥=かっこうどり, くり返しました=くりかえしました, 三晩目=みばんめ, 四晩目=よばんめ, 六日目=むいかめ, 狸汁=たぬきじる, 小太鼓=こだいこ, 二番目=にばんめ, 二本=にほん, 一ぴき=いっぴき, 野ねずみ=のねずみ, 子ねずみ=こねずみ, 床下=ゆかした, 公会堂=こうかいどう, 第六交響曲=だいろく こうきょうきょく, 一曲=いっきょく, 一かけら=ひとかけら, 楽屋=がくや, 長いす=ながいす, 一週間=いっしゅうかん, 十日前=とおか まえ, 赤ん坊=あかんぼう, 愉快=ゆかい, 馬車屋=ばしゃや, 胴=どう, 真ん中=まんなか, 身がまえ=みがまえ, すき間=すきま, いい人=いい ひと, 二人=ふたり, 間に=あいだ に. Đã đọc lại toàn bộ.
- Từ vựng: 39 từ, cấp lấy từ `data/jlpt` (chỉ từ đúng cấp hoặc khó hơn, không lặp trong tập). Nghĩa 11 ngôn ngữ ở `content/sources/bungaku/glossary.json`.
- Dịch + giải thích: 10 ngôn ngữ dịch thẳng từ tiếng Nhật; zh-Hant chuyển từ zh-Hans bằng OpenCC (s2twp). Claude tự kiểm theo quy tắc của Việt: dịch ngược kiểm nghĩa, thuật ngữ nhất quán trong bộ.
- Audio: Google Cloud TTS, ghép thành một file liền public/audio/goshu-2/chapter.mp3 (mono 64 kbps, nghỉ 0,6 giây giữa câu, 0,9 giây khi đổi người nói), mốc từng câu đo theo mẫu PCM (`scripts/story-src/tts.mjs`). Giọng:
  - Người kể: `ja-JP-Chirp3-HD-Aoede`, tốc độ 0.88 (48 câu)
  - ゴーシュ: `ja-JP-Neural2-C`, tốc độ 1 (7 câu)
  - 楽長: `ja-JP-Neural2-C`, tốc độ 1.05, cao độ -7 (5 câu)
  - 狸の子: `ja-JP-Neural2-B`, tốc độ 1.08, cao độ 10 (5 câu)
  - 野ねずみ: `ja-JP-Neural2-B`, tốc độ 1.02, cao độ 4 (4 câu)
- Bìa: hệ bìa MiraiGo 文庫, phông Zen Maru Gothic.
