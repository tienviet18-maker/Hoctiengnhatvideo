// Dựng Sổ ngữ pháp từ content/grammar/src/*.txt (+ bản dịch content/grammar/tr/<lang>.tsv).
//   node scripts/grammar/build.mjs            dựng dữ liệu + dò cảnh thật (không cần mạng)
//   GOOGLE_TTS_API_KEY=… node scripts/grammar/build.mjs --audio   thêm giọng đọc câu ví dụ (chỉ câu mới/đổi)
//   node scripts/grammar/build.mjs --check    chỉ kiểm, không ghi (cổng qc)
// Ra: content/grammar/built.json (trang từng mẫu, phía máy chủ) và public/grammar/index.<lang>.json (danh sách).
// Cảnh thật: câu trong truyện/video khớp `match`, hoặc câu ví dụ của điểm ngữ pháp cùng mẫu trong thẻ Bài học.
// Chỉ chép chữ của cảnh từ bài MIỄN PHÍ; bài VIP chỉ ghi id (không lộ nội dung VIP ra file tĩnh).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { loadTokenizer } from "../lib/level.mjs";
import { bareKanji, furigana, KANJI } from "../lib/furigana.mjs";

const root = new URL("../..", import.meta.url).pathname;
const check = process.argv.includes("--check");
const withAudio = process.argv.includes("--audio");
const LANGS = ["vi", "en", "zh-Hans", "zh-Hant", "ko", "tl", "ne", "id", "pt", "my", "th", "si"];
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const MAX_SCENES = 6;

/* ---------- 1. đọc nguồn ---------- */
const srcDir = join(root, "content/grammar/src");
const entries = [];
const errors = [];
for (const f of readdirSync(srcDir).filter((x) => x.endsWith(".txt")).sort()) {
  let cur = null;
  readFileSync(join(srcDir, f), "utf8").split("\n").forEach((raw, n) => {
    const line = raw.trimEnd();
    if (!line || line.startsWith("# ")) return;
    const at = `${f}:${n + 1}`;
    const h = line.match(/^## ([a-z0-9-]+) \| (N[1-5]) \| (.+)$/);
    if (h) {
      cur = { id: h[1], level: h[2], pattern: h[3].replace(/\s*\([^)]*[A-Za-zÀ-ỹ…][^)]*\)/g, "").trim(), conn: "", match: "", alias: [], m: {}, e: {}, n: {}, ex: [], at };
      entries.push(cur);
      return;
    }
    if (!cur) return errors.push(`${at}: dòng ngoài khối`);
    const kv = line.match(/^([a-zA-Z-]+(?:\.[a-z0-9]+)?): (.*)$/);
    if (!kv) return errors.push(`${at}: không hiểu dòng "${line.slice(0, 40)}"`);
    const [, key, val] = kv;
    if (key === "conn") cur.conn = val;
    else if (key === "match") cur.match = val;
    else if (key === "alias") cur.alias = val.split("/").map((s) => s.trim()).filter(Boolean);
    else if (key === "ex") {
      const [ja, vi, en] = val.split(" | ").map((s) => s.trim());
      if (!ja || !vi || !en) errors.push(`${at}: ví dụ cần "ja | vi | en"`);
      cur.ex.push({ ja, t: { vi, en } });
    } else {
      const [lang, field = "m"] = key.split(".");
      if (!LANGS.includes(lang)) return errors.push(`${at}: ngôn ngữ lạ ${lang}`);
      if (!["m", "e", "n"].includes(field)) return errors.push(`${at}: trường lạ ${field}`);
      cur[field][lang] = val;
    }
  });
}
// Đọc file theo tên (n3 < n4 < n5) nhưng hiển thị và nối link từ dễ đến khó: N5 trước, N1 sau.
entries.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
const ids = new Set();
for (const e of entries) {
  if (ids.has(e.id)) errors.push(`${e.at}: trùng id ${e.id}`);
  ids.add(e.id);
  if (!e.m.vi || !e.m.en || !e.e.vi || !e.e.en) errors.push(`${e.at}: ${e.id} thiếu nghĩa/giải thích vi/en`);
  if (e.ex.length < 2) errors.push(`${e.at}: ${e.id} cần ít nhất 2 câu ví dụ`);
  if (e.match) {
    try {
      new RegExp(e.match);
    } catch {
      errors.push(`${e.at}: regex match hỏng`);
    }
  }
}

/* ---------- 2. bản dịch các ngôn ngữ khác ---------- */
const coverage = {};
for (const lang of LANGS.slice(2)) {
  const p = join(root, "content/grammar/tr", `${lang}.tsv`);
  coverage[lang] = 0;
  if (!existsSync(p)) continue;
  const byId = new Map(entries.map((e) => [e.id, e]));
  readFileSync(p, "utf8").split("\n").forEach((line, n) => {
    if (!line.trim() || line.startsWith("#")) return;
    const [id, field, text] = line.split("\t");
    const e = byId.get(id);
    if (!e || !text) return errors.push(`tr/${lang}.tsv:${n + 1}: id hoặc chữ không hợp lệ`);
    if (["m", "e", "n"].includes(field)) e[field][lang] = text.trim();
    else if (/^x\d$/.test(field) && e.ex[Number(field[1]) - 1]) e.ex[Number(field[1]) - 1].t[lang] = text.trim();
    else errors.push(`tr/${lang}.tsv:${n + 1}: trường lạ ${field}`);
  });
  coverage[lang] = entries.filter((e) => e.m[lang] && e.e[lang] && e.ex.every((x) => x.t[lang])).length;
}

// Tiếng Trung viết bằng chữ Hán: không tách được chữ Nhật bằng regex, nên đánh dấu ⟦…⟧ các cụm
// chữ Nhật đã có trong bản vi/en của cùng mẫu (dài trước), để chỉ những cụm đó mang furigana.
const JA_SPAN = /[\u3040-\u30ff\u4e00-\u9fff々〜～ー（）]+/g;
for (const e of entries) {
  const runs = [...new Set(["vi", "en"].flatMap((l) => [e.m[l], e.e[l], e.n[l]].flatMap((t) => (t ?? "").match(JA_SPAN) ?? [])))]
    .filter((r) => /[\u3040-\u30ff]/.test(r) || /[\u4e00-\u9fff]/.test(r)).sort((a, b) => b.length - a.length);
  for (const lang of ["zh-Hans", "zh-Hant"]) for (const f of ["e", "n"]) {
    let t = e[f][lang];
    if (!t) continue;
    const marks = [];
    for (const r of runs) t = t.split(r).join(`\u0000${marks.push(r) - 1}\u0000`);
    e[f][lang] = t.replace(/\u0000(\d+)\u0000/g, (_, k) => `⟦${marks[k]}⟧`);
  }
}

/* ---------- 3. furigana ---------- */
const tok = await loadTokenizer();
// Kuromoji hay đọc sai vài chữ trong câu ví dụ: ép cách đọc
const FIXED = { 何時: "なんじ", 一日中: "いちにちじゅう", 世界中: "せかいじゅう", 会議中: "かいぎちゅう", 一番: "いちばん", 今日: "きょう", 明日: "あした", 昨日: "きのう", 上手: "じょうず", 下手: "へた", 一緒: "いっしょ", 大人: "おとな", 二匹: "にひき", 十分: "じゅっぷん", 一度: "いちど", 一時間: "いちじかん", 七時: "しちじ", 六時: "ろくじ", 九時: "くじ", 三時: "さんじ", 十一時: "じゅういちじ", 四月: "しがつ", 三月: "さんがつ", 来月: "らいげつ", 来週: "らいしゅう", 来年: "らいねん", 今度: "こんど", 日本語: "にほんご", 日本: "にほん", 何月: "なんがつ", 一年: "いちねん", 後: "あと", 辛: "から", 方: "ほう", が開いて: "があいて", 雨が降り: "あめがふり", 辛い物: "からいもの", 普通形: "ふつうけい", 一人: "ひとり", 開かな: "あかな", 八時: "はちじ", 八百年: "はっぴゃくねん", 夜中: "よなか", 来させる: "こさせる", 降りそう: "ふりそう", 音・: "おと・", 三時間: "さんじかん", の間: "のあいだ", る間: "るあいだ", "〜間": "〜あいだ", "+ 間": "+ あいだ", 今ご飯: "いまごはん", "/ 間に": "/ あいだに", 洗濯物: "せんたくもの", 一度も行: "いちどもい", 同じな店: "おなじなみせ", 目の角: "めのかど", 命令形: "めいれいけい", 午後: "ごご", 来られ: "こられ", 日本酒: "にほんしゅ", 米から: "こめから", 一週間: "いっしゅうかん", 最後: "さいご", が開く: "があく", "(開く)": "(あく)", 後悔: "こうかい", に入ろう: "にはいろう", 朝型: "あさがた", 夜型: "よるがた", 宝物: "たからもの", の都: "のみやこ", 怒り: "おこり", 気味: "ぎみ", 二人: "ふたり", 弾ける: "ひける" };
const furi = (ja) => furigana(tok, ja, Object.fromEntries(Object.entries(FIXED).filter(([k]) => ja.includes(k) && !(k === "方" && !ja.includes("のほう")))));
for (const e of entries) {
  const p = e.pattern.replace(/[〜～]/g, "");
  e.pf = KANJI.test(p) ? furi(e.pattern) : undefined;
  e.cf = KANJI.test(e.conn) ? furi(e.conn) : undefined;
  for (const x of e.ex) {
    x.f = furi(x.ja);
    if (bareKanji(x.f)) errors.push(`${e.at}: ${e.id} câu ví dụ còn kanji trần: ${x.ja}`);
  }
}
// Chữ Nhật chen trong lời giải thích/lưu ý (mọi ngôn ngữ): furigana cho từng cụm có kanji
const JA_RUN = /[\u3040-\u30ff\u4e00-\u9fff々〜～ー（）]+/g;
for (const e of entries) {
  e.jf = {};
  for (const [lang, t] of [...Object.entries(e.e), ...Object.entries(e.n)]) if (!lang.startsWith("zh") || t.includes("⟦"))
    for (const run of (t.includes("⟦") ? [...t.matchAll(/⟦(.+?)⟧/g)].map((x) => x[1]) : t.match(JA_RUN)) ?? []) if (KANJI.test(run) && !e.jf[run]) {
      e.jf[run] = furi(run);
      if (bareKanji(e.jf[run])) errors.push(`${e.at}: ${e.id} lời giải thích còn kanji trần: ${run}`);
    }
}

/* ---------- 4. cảnh thật trong truyện/video ---------- */
const hidden = JSON.parse(readFileSync(join(root, "content/hidden-stories.json"), "utf8"));
const storyFree = (s) => s.free || s.series?.index === 1 || (!s.series && s.level === "N5");
const norm = (p) => p.replace(/[〜～\s・]/g, "").split("/")[0];
// Mọi cách viết của một mẫu (để nối thẻ Bài học và tra link): tách "/", bỏ chú thích trong ngoặc.
// Giữ đồng bộ với patternKeys trong src/lib/grammar.ts.
const patternKeys = (p) => {
  const out = new Set();
  for (const alt of p.split(/[/／]/)) {
    const a = alt.replace(/[〜～\s・、，？?！!。]/g, "");
    out.add(a.replace(/[(（][^)）]*[)）]/g, ""));
    out.add(a.replace(/[(（]([ぁ-ん]+)[)）]/g, "$1").replace(/[(（][^)）]*[)）]/g, ""));
  }
  out.delete("");
  return [...out];
};
const keysOf = (e) => new Set([e.pattern, ...e.alias].flatMap(patternKeys));
const LV = { N5: 5, N4: 4, N3: 3, N2: 2, N1: 1 };
const sources = [];
for (const f of readdirSync(join(root, "content/stories")).filter((x) => x.endsWith(".json"))) {
  const s = JSON.parse(readFileSync(join(root, "content/stories", f), "utf8"));
  if (s.id in hidden) continue;
  sources.push({ kind: "story", item: s, free: storyFree(s), lines: s.sentences });
}
for (const f of readdirSync(join(root, "content/videos")).filter((x) => x.endsWith(".json"))) {
  const v = JSON.parse(readFileSync(join(root, "content/videos", f), "utf8"));
  if (v.kind !== "video") continue;
  sources.push({ kind: "video", item: v, free: !!v.free, lines: v.lines });
}
const slim = (t) => Object.fromEntries(Object.entries(t ?? {}).filter(([k]) => LANGS.includes(k)));
function sceneOf(src, i) {
  const l = src.lines[i];
  const base = { kind: src.kind, id: src.item.id, i, lv: src.item.level, title: slim(src.item.titles) };
  if (!src.free) return { ...base, vip: true };
  return {
    ...base,
    ja: l.ja,
    f: l.furigana,
    t: slim(l.translations),
    ...(src.kind === "video" ? { yt: src.item.youtubeId, s: l.start, e: l.end } : { audio: l.audio }),
  };
}
for (const e of entries) {
  e.keys = keysOf(e);
  const found = [];
  const seen = new Set();
  const add = (src, i, prio) => {
    const k = `${src.item.id}:${i}`;
    if (seen.has(k) || !src.lines[i]) return;
    seen.add(k);
    const len = src.lines[i].ja.length;
    // Ưu tiên: điểm ngữ pháp trong thẻ Bài học, bài miễn phí, cấp gần, câu vừa phải
    const score = prio * 100 + (src.free ? 50 : 0) - Math.abs(LV[src.item.level] - LV[e.level]) * 8 - Math.abs(len - 22) * 0.5;
    found.push({ src, i, score });
  };
  for (const src of sources) {
    for (const g of src.item.lesson?.grammarPoints ?? []) if (patternKeys(g.pattern).some((k) => e.keys.has(k))) add(src, g.example, 1);
  }
  if (e.match) {
    const re = new RegExp(e.match);
    for (const src of sources) src.lines.forEach((l, i) => l.ja.length <= 60 && re.test(l.ja) && add(src, i, 0));
  }
  found.sort((a, b) => b.score - a.score);
  const free = found.filter((x) => x.src.free);
  // Lấy tối đa MAX_SCENES cảnh, mỗi bài một cảnh để đa dạng
  const pick = [];
  const usedItem = new Set();
  for (const x of free) {
    if (pick.length >= MAX_SCENES) break;
    if (usedItem.has(x.src.item.id)) continue;
    usedItem.add(x.src.item.id);
    pick.push(sceneOf(x.src, x.i));
  }
  e.scenes = pick;
  e.sceneTotal = found.length;
}

/* ---------- 5. giọng đọc câu ví dụ ---------- */
const audioDir = join(root, "public/grammar/audio");
const VOICE = { name: "ja-JP-Neural2-B", rate: 0.95 };
async function synth(text) {
  const key = process.env.GOOGLE_TTS_API_KEY;
  const body = { input: { text }, voice: { languageCode: "ja-JP", name: VOICE.name }, audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: VOICE.rate } };
  const cache = join(tmpdir(), "miraigo-tts-cache");
  mkdirSync(cache, { recursive: true });
  const p = join(cache, createHash("sha1").update(JSON.stringify(body)).digest("hex") + ".wav");
  if (existsSync(p)) return p;
  for (let attempt = 1; ; attempt++) {
    const r = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      writeFileSync(p, Buffer.from((await r.json()).audioContent, "base64"));
      return p;
    }
    if (attempt >= 4 || (r.status < 500 && r.status !== 429)) throw new Error(`TTS ${r.status}: ${(await r.text()).slice(0, 160)}`);
    await new Promise((res) => setTimeout(res, 1500 * attempt));
  }
}
const manifestPath = join(audioDir, "manifest.json");
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
for (const e of entries) {
  const sig = createHash("sha1").update(JSON.stringify([VOICE, e.ex.map((x) => x.ja)])).digest("hex").slice(0, 12);
  const file = join(audioDir, `${e.id}.mp3`);
  if (withAudio && !check && (manifest[e.id]?.sig !== sig || !existsSync(file))) {
    if (!process.env.GOOGLE_TTS_API_KEY) throw new Error("thiếu GOOGLE_TTS_API_KEY");
    mkdirSync(audioDir, { recursive: true });
    const wavs = [];
    for (const x of e.ex) wavs.push(await synth(x.ja.replace(/[「」]/g, "")));
    const secs = wavs.map((w) => (readFileSync(w).length - 44) / 2 / 24000);
    const GAP = 0.7;
    const args = ["-y", "-loglevel", "error"];
    wavs.forEach((w) => args.push("-i", w));
    const filter = wavs.map((_, k) => `[${k}:a]${k < wavs.length - 1 ? `apad=pad_dur=${GAP}` : "anull"}[a${k}]`).join(";") + ";" + wavs.map((_, k) => `[a${k}]`).join("") + `concat=n=${wavs.length}:v=0:a=1,loudnorm=I=-18:TP=-2:LRA=11[o]`;
    execFileSync("ffmpeg", [...args, "-filter_complex", filter, "-map", "[o]", "-ac", "1", "-b:a", "64k", file]);
    let t = 0;
    manifest[e.id] = { sig, t: secs.map((s) => { const r = [Math.round(t * 100) / 100, Math.round((t + s) * 100) / 100]; t += s + GAP; return r; }) };
  }
  const m = manifest[e.id];
  if (m?.sig === sig) e.ex.forEach((x, k) => (x.audio = `/grammar/audio/${e.id}.mp3#t=${m.t[k][0]},${m.t[k][1]}`));
}

/* ---------- 6. kiểm + ghi ---------- */
if (errors.length) {
  console.error(errors.slice(0, 40).join("\n"));
  console.error(`grammar: ${errors.length} lỗi`);
  process.exit(1);
}
const byLevel = Object.fromEntries(LEVELS.map((l) => [l, entries.filter((e) => e.level === l).length]));
const noAudio = entries.filter((e) => !e.ex[0].audio).length;
console.log(`grammar: ${entries.length} mẫu ${JSON.stringify(byLevel)}, có cảnh ${entries.filter((e) => e.scenes.length).length}, thiếu audio ${noAudio}`);
console.log(`bản dịch đủ: ${Object.entries(coverage).map(([k, v]) => `${k} ${v}`).join(", ")}`);
if (check) process.exit(0);

const out = entries.map((e) => ({
  id: e.id, level: e.level, pattern: e.pattern, ...(e.pf ? { pf: e.pf } : {}), conn: e.conn, ...(e.cf ? { cf: e.cf } : {}),
  m: e.m, e: e.e, ...(Object.keys(e.n).length ? { n: e.n } : {}), ...(Object.keys(e.jf).length ? { jf: e.jf } : {}),
  ex: e.ex.map((x) => ({ ja: x.ja, f: x.f, t: x.t, ...(x.audio ? { audio: x.audio } : {}) })),
  scenes: e.scenes, sceneTotal: e.sceneTotal,
}));
writeFileSync(join(root, "content/grammar/built.json"), JSON.stringify(out));
if (withAudio) writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + "\n");
// Mẫu (đã chuẩn hoá) -> id, để thẻ "Bài học" trong truyện mở thẳng trang sổ ngữ pháp
const links = {};
for (const e of entries) for (const k of e.keys) links[k] ??= e.id;
writeFileSync(join(root, "src/lib/grammar-links.json"), JSON.stringify(links) + "\n");
mkdirSync(join(root, "public/grammar"), { recursive: true });
for (const lang of LANGS) {
  const list = out.map((e) => ({ id: e.id, l: e.level, p: e.pattern, ...(e.pf ? { pf: e.pf } : {}), m: e.m[lang] ?? e.m.en, s: e.sceneTotal }));
  writeFileSync(join(root, "public/grammar", `index.${lang}.json`), JSON.stringify(list));
}
