import { test } from "node:test";
import assert from "node:assert/strict";
import { chunkSentence, clozeSplit, coverage, roundPoints, speechScore, spokenMask, statusOf } from "../src/lib/learn.ts";

const S = (surface: string, reading = "") => ({ surface, reading });
const sent = [S("隣", "となり"), S("の"), S("町", "まち"), S("に"), S("住", "す"), S("む、"), S("豊吉", "とよきち"), S("という"), S("錺職人", "かざりしょくにん"), S("でした。")];

test("chia cụm: kanji + đuôi kana", () => {
  const c = chunkSentence(sent).map((x) => x.map((s) => s.surface).join(""));
  assert.deepEqual(c, ["隣の", "町に", "住む、", "豊吉という", "錺職人でした。"]);
});

test("chia cụm: không cắt ngang từ vựng, ngoặc mở dính cụm sau, gộp khi quá nhiều", () => {
  const f = [S("「"), S("昔", "むかし"), S("は"), S("賭", "か"), S("け"), S("事", "ごと"), S("をして")];
  const c = chunkSentence(f, 6, ["賭け事"]).map((x) => x.map((s) => s.surface).join(""));
  assert.deepEqual(c, ["「昔は", "賭け事をして"]);
  assert.equal(chunkSentence(sent, 3).length, 3);
  assert.equal(chunkSentence(sent, 3).flat().map((s) => s.surface).join(""), "隣の町に住む、豊吉という錺職人でした。");
});

test("điền chỗ trống: giữ furigana, không cắt mảnh kanji", () => {
  const r = clozeSplit(sent, "豊吉");
  assert.ok(r);
  assert.equal(r.before.map((s) => s.surface).join(""), "隣の町に住む、");
  assert.equal(r.after.map((s) => s.surface).join(""), "という錺職人でした。");
  assert.equal(clozeSplit(sent, "職人"), null);
  assert.equal(clozeSplit(sent, "犬"), null);
  const k = clozeSplit(sent, "という");
  assert.ok(k);
  assert.equal(k.after[0].surface, "錺職人");
});

test("chấm điểm nói: kanji hay kana đều đúng, sai thì thấp", () => {
  const f = [S("今日", "きょう"), S("は"), S("暑", "あつ"), S("いです。")];
  assert.equal(speechScore("今日は暑いです。", f, "今日は暑いです"), 100);
  assert.equal(speechScore("今日は暑いです。", f, "きょうはあついです"), 100);
  assert.ok(speechScore("今日は暑いです。", f, "今日は寒いです") < 90);
  assert.ok(speechScore("今日は暑いです。", f, "こんにちは") < 40);
  assert.equal(speechScore("今日は暑いです。", f, ""), 0);
  const m = spokenMask("今日は暑い。", "今日は");
  assert.deepEqual(m, [true, true, true, false, false, true]);
});

test("trạng thái từ và độ phủ", () => {
  const deck = new Map([["犬|いぬ", { interval: 3 }], ["猫|ねこ", { interval: 30 }]]);
  assert.equal(statusOf("犬|いぬ", {}, deck), "learning");
  assert.equal(statusOf("猫|ねこ", {}, deck), "known");
  assert.equal(statusOf("鳥|とり", { "鳥|とり": 1 }, deck), "known");
  assert.equal(statusOf("馬|うま", {}, deck), "new");
  const v = (word: string, reading: string) => ({ word, reading, meanings: {}, level: "N5" as const });
  const c = coverage([v("犬", "いぬ"), v("猫", "ねこ"), v("猫", "ねこ"), v("馬", "うま")], (x) => statusOf(`${x.word}|${x.reading}`, {}, deck));
  assert.deepEqual(c, { total: 3, known: 1, learning: 1, pct: 33 });
});

test("điểm lượt chơi: nhanh và combo được thưởng", () => {
  assert.equal(roundPoints(0, 10000, 1), 100);
  assert.equal(roundPoints(10000, 10000, 1), 150);
  assert.equal(roundPoints(10000, 10000, 3), 300);
  assert.equal(roundPoints(5000, 10000, 9), 375);
});
