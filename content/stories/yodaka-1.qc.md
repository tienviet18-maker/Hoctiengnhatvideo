# QC — yodaka-1

- Nguồn: Phỏng theo 「よだかの星」 của 宮沢賢治 (Miyazawa Kenji, mất 1933; in 1934; public domain ở Nhật và Mỹ). Claude viết lại bằng tiếng Nhật N3 cho MiraiGo, giữ cốt truyện: chim よだか bị chê xấu, chim ưng ép đổi tên, chào em bói cá, xin mặt trời và các vì sao, rồi tự bay lên thành ngôi sao cháy mãi cạnh chòm Cassiopeia. Thay gói cũ yodaka-no-hoshi.
- Chuẩn v2, cấp N3: 2520 ký tự, 72 câu, câu TB 35.0 ký tự, harder 7.5%, atLevel 26.1%.
- Furigana + romaji sinh bằng kuromoji qua `scripts/story-src/build.mjs`, cách đọc sửa tay: 鷹=たか, 鷲=わし, 市蔵=いちぞう, 名札=なふだ, 蜂すずめ=はちすずめ, 一度=いちど, 一ぴき=いっぴき, 何びき=なんびき, 甲虫=かぶとむし, 羽虫=はむし, ただ一人=ただ ひとり, 大犬座=おおいぬざ, 大犬=おおいぬ, 大熊星=おおぐまぼし, 天の川=あまのがわ, 億年兆年億兆年=おくねん ちょうねん おくちょうねん, 二へん=にへん, 一尺=いっしゃく, 地面=じめん, お日さま=おひさま, お日さん=おひさん, お星さん=おほしさん, 恥知らず=はじしらず, 品物=しなもの, 神様=かみさま, 日が暮れ=ひ が くれ, 一つ一つ=ひとつひとつ, 相応=そうおう, 身分=みぶん, 裂け=さけ, 野原=のはら, 名前=なまえ, 親類=しんるい, 意地悪く=いじわるく, 青白い=あおじろい, よだか=よだか, かわせみ=かわせみ, ひばり=ひばり, 少しの間=すこし の あいだ, 行っても=いっても, 金=かね, せなか=せなか, さかさ=さかさ, やすらか=やすらか, からだ=からだ, となり=となり, うしろ=うしろ, つらよごし=つらよごし, どろぼう=どろぼう. Đã đọc lại toàn bộ.
- Từ vựng: 32 từ, cấp lấy từ `data/jlpt` (chỉ từ đúng cấp hoặc khó hơn, không lặp trong tập). Nghĩa 11 ngôn ngữ ở `content/sources/bungaku/glossary.json`.
- Dịch + giải thích: 10 ngôn ngữ dịch thẳng từ tiếng Nhật; zh-Hant chuyển từ zh-Hans bằng OpenCC (s2twp). Claude tự kiểm theo quy tắc của Việt: dịch ngược kiểm nghĩa, thuật ngữ nhất quán trong bộ.
- Audio: Google Cloud TTS, ghép thành một file liền public/audio/yodaka-1/chapter.mp3 (mono 64 kbps, nghỉ 0,6 giây giữa câu, 0,9 giây khi đổi người nói), mốc từng câu đo theo mẫu PCM (`scripts/story-src/tts.mjs`). Giọng:
  - Người kể: `ja-JP-Chirp3-HD-Aoede`, tốc độ 0.88 (46 câu)
  - よだか: `ja-JP-Neural2-C`, tốc độ 0.95, cao độ 2 (13 câu)
  - 小鳥: `ja-JP-Neural2-B`, tốc độ 1.1, cao độ 8 (1 câu)
  - 鷹: `ja-JP-Neural2-C`, tốc độ 1, cao độ -9 (5 câu)
  - かわせみ: `ja-JP-Neural2-B`, tốc độ 1.05, cao độ 5 (2 câu)
  - お日さま: `ja-JP-Neural2-B`, tốc độ 0.9, cao độ -2 (2 câu)
  - 大犬: `ja-JP-Neural2-C`, tốc độ 1.05, cao độ -4 (2 câu)
  - 鷲: `ja-JP-Neural2-C`, tốc độ 0.92, cao độ -6 (1 câu)
- Bìa: hệ bìa MiraiGo 文庫, phông Zen Maru Gothic.
