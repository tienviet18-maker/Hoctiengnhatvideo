# QC — hana-1

- Nguồn: Phỏng theo 「鼻」 của 芥川龍之介 (Akutagawa Ryūnosuke, mất 1927; xuất bản 1916; public domain ở Nhật và Mỹ). Claude viết lại bằng tiếng Nhật cho MiraiGo, giữ cốt truyện, cách luộc và giẫm mũi, đoạn bình về 'lòng ích kỷ của người đứng ngoài' và cái kết mũi dài trở lại. Thay gói cũ hana-the-nose.
- Chuẩn v2, cấp N3: 2446 ký tự, 79 câu, câu TB 31.0 ký tự, harder 9.4%, atLevel 30.6%.
- Furigana + romaji sinh bằng kuromoji qua `scripts/story-src/build.mjs`, cách đọc sửa tay: 池の尾=いけのお, 禅智内供=ぜんちないぐ, 内供=ないぐ, 上くちびる=うわくちびる, 細長い=ほそながい, まん中=まんなか, 五十=ごじゅう, 一人=ひとり, 一度=いちど, 京都=きょうと, 一つ一つ=ひとつひとつ, お経=おきょう, からすうり=からすうり, お師匠様=おししょうさま, 気のない=き の ない, 湯=ゆ, 両足=りょうあし, 毛穴=けあな, あわつぶ=あわつぶ, 毛ぬき=けぬき, かぎ鼻=かぎばな, 相反する=あいはんする, 物足りない=ものたりない, 大げさ=おおげさ, 夜中=よなか, 風鈴=ふうりん, 落ち葉=おちば, 金色=きんいろ, 明け方=あけがた, 秋風=あきかぜ, 晴れ晴れ=はればれ, 大きな=おおきな, 小さな=ちいさな, 力いっぱい=ちからいっぱい, 笑う者=わらう もの, なまじ=なまじ, ぶらりと=ぶらりと, だらりと=だらりと, ぽつぽつと=ぽつぽつと, くすくすと=くすくすと, むずがゆく=むずがゆく, いっしょに=いっしょ に, どこにも=どこ に も, 相変わらず=あいかわらず, ふしあわせ=ふしあわせ, くしゃみ=くしゃみ, 五六寸=ごろくすん, 二三日=にさんにち, ふべんな=ふべん な, ひょうしに=ひょうし に, かんたんな=かんたん な, してはおらんが=して わ おらん が, きげん=きげん, 小さなことにも=ちいさな こと に も, 表=おもて. Đã đọc lại toàn bộ.
- Từ vựng: 27 từ, cấp lấy từ `data/jlpt` (chỉ từ đúng cấp hoặc khó hơn, không lặp trong tập). Nghĩa 11 ngôn ngữ ở `content/sources/bungaku/glossary.json`.
- Dịch + giải thích: 10 ngôn ngữ dịch thẳng từ tiếng Nhật; zh-Hant chuyển từ zh-Hans bằng OpenCC (s2twp). Claude tự kiểm theo quy tắc của Việt: dịch ngược kiểm nghĩa, thuật ngữ nhất quán trong bộ.
- Audio: Google Cloud TTS, ghép thành một file liền public/audio/hana-1/chapter.mp3 (mono 64 kbps, nghỉ 0,6 giây giữa câu, 0,9 giây khi đổi người nói), mốc từng câu đo theo mẫu PCM (`scripts/story-src/tts.mjs`). Giọng:
  - Người kể: `ja-JP-Chirp3-HD-Aoede`, tốc độ 0.88 (68 câu)
  - 内供: `ja-JP-Neural2-C`, tốc độ 0.92, cao độ -4 (6 câu)
  - 弟子: `ja-JP-Neural2-C`, tốc độ 1, cao độ 3 (4 câu)
  - 子ども: `ja-JP-Neural2-B`, tốc độ 1.08, cao độ 9 (1 câu)
- Bìa: hệ bìa MiraiGo 文庫, phông Shippori Mincho B1.
