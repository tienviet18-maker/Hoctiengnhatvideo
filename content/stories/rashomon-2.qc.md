# QC — rashomon-2

- Nguồn: Phỏng theo 「羅生門」 của 芥川龍之介 (Akutagawa Ryūnosuke, mất 1927; in 1915; public domain ở Nhật từ 1978, trước URAA nên cũng PD ở Mỹ). Claude viết lại bằng tiếng Nhật N2 cho MiraiGo, giữ trọn cốt truyện và giọng bà lão. Tập 2/2. Thay gói cũ rashomon.
- Chuẩn v2, cấp N2: 2237 ký tự, 54 câu, câu TB 41.4 ký tự, harder 4.4%, atLevel 12.5%.
- Furigana + romaji sinh bằng kuromoji qua `scripts/story-src/build.mjs`, cách đọc sửa tay: 下人=げにん, 羅生門=らしょうもん, 老婆=ろうば, 二、三人=に さん にん, 二、三年=に さん ねん, 一匹=いっぴき, 何羽=なんば, 石段=いしだん, 一番上=いちばん うえ, 土塀=どべい, 盗人=ぬすびと, 夕冷え=ゆうびえ, 火おけ=ひおけ, 楼=ろう, 鞘=さや, 一番下=いちばん した, 何分=なんぷん, 中ほど=なかほど, 無造作=むぞうさ, 木切れ=きぎれ, 床板=ゆかいた, 一本ずつ=いっぽんずつ, 白髪頭=しらがあたま, 白髪=しらが, 大また=おおまた, 柄=つか, 鶏=にわとり, 鋼=はがね, 今し方=いましがた, 縄=なわ, 思うた=おもうた, 四寸=よんすん, 干し魚=ほしざかな, 門番=もんばん, 思うて=おもうて, 大目=おおめ, 冷然=れいぜん, 引剥=ひはぎ, 襟首=えりくび, 五歩=ごほ, 気色=けしき, 行方=ゆくえ, 黒々=くろぐろ, 生死=せいし, 飢え死に=うえじに, 都=みやこ, 朱色=しゅいろ, 本来=ほんらい, 雨宿り=あまやどり, 大通り=おおどおり, 大風=おおかぜ, 引き取り手=ひきとりて, 死人=しにん, 夕やみ=ゆうやみ, 土をこねて=つち を こねて, 一足=ひとあし, 逆さま=さかさま, 火の光=ひ の ひかり, 見開いた=みひらいた, 見開いて=みひらいて, 京都=きょうと, 死体=したい, 昼間=ひるま, 数日前=すうじつまえ, 手荒く=てあらく, 二人=ふたり, 一人=ひとり, 一つ=ひとつ, 一番=いちばん, どろぼう=どろぼう, 荒れはてた=あれはてた, ざあっという音=ざあっ と いう おと, 土塀の下=どべい の した, ひわだ色=ひわだいろ, 床板の間=ゆかいた の あいだ, に対する=に たいする, さっき門の下で=さっき もん の した で, つき放す=つきはなす, しかたがなくした=しかたがなく した, しかたがなくする=しかたがなく する, じゃて=じゃて, はいても=わ いても, わざわい=わざわい, 何分かの後=なんぷん か の のち, ひきがえる=ひきがえる, 悪に対する=あく に たいする, 見てくれるであろ=みて くれる であろ, 心からいえば=こころ から いえば. Đã đọc lại toàn bộ.
- Từ vựng: 16 từ, cấp lấy từ `data/jlpt` (chỉ từ đúng cấp hoặc khó hơn, không lặp trong tập). Nghĩa 11 ngôn ngữ ở `content/sources/bungaku/glossary.json`.
- Dịch + giải thích: 10 ngôn ngữ dịch thẳng từ tiếng Nhật; zh-Hant chuyển từ zh-Hans bằng OpenCC (s2twp). Claude tự kiểm theo quy tắc của Việt: dịch ngược kiểm nghĩa, thuật ngữ nhất quán trong bộ.
- Audio: Google Cloud TTS, ghép thành một file liền public/audio/rashomon-2/chapter.mp3 (mono 64 kbps, nghỉ 0,6 giây giữa câu, 0,9 giây khi đổi người nói), mốc từng câu đo theo mẫu PCM (`scripts/story-src/tts.mjs`). Giọng:
  - Người kể: `ja-JP-Chirp3-HD-Aoede`, tốc độ 0.88 (41 câu)
  - 下人: `ja-JP-Neural2-C`, tốc độ 1, cao độ -3 (6 câu)
  - 老婆: `ja-JP-Neural2-B`, tốc độ 0.9, cao độ -8 (7 câu)
- Bìa: hệ bìa MiraiGo 文庫, phông Shippori Mincho B1.
