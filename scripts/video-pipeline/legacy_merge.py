#!/usr/bin/env python3
"""Chuyển video cũ (các gói clip cắt) sang trọn tập mà giữ bản dịch đã duyệt.

  python3 scripts/video-pipeline/legacy_merge.py <youtubeId>          # cần raw/<id>.json (prepare.py trọn tập)

- Mỗi dòng Whisper trong raw/ được ghép với dòng cũ trùng thời gian (≥50% đoạn ngắn hơn) → giữ nguyên ja, bản dịch,
  giải thích, từ vựng, cách đọc của gói cũ.
- Ghi raw/<id>.ann.json (episode) và in các dòng còn thiếu bản dịch để Claude viết bổ sung (rồi chạy lại build.py).
- In danh sách gói cũ cần gỡ: `unregister.py --to <id trọn tập> <id cũ>...` (ghi content/retired-videos.json để link cũ tự chuyển).
"""
import glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
vid = sys.argv[1]
raw = json.load(open(os.path.join(HERE, "raw", f"{vid}.json"), encoding="utf-8"))
packs = []
for f in glob.glob(os.path.join(ROOT, "content/videos/*.json")):
    d = json.load(open(f, encoding="utf-8"))
    if d.get("youtubeId") == vid and not d.get("episode"):
        packs.append(d)
old = [l for d in packs for l in d["lines"]]


def overlap(a, b):
    s, e = max(a["start"], b["start"]), min(a["end"], b["end"])
    return max(0.0, e - s) / max(0.1, min(a["end"] - a["start"], b["end"] - b["start"]))


used = set()
lines, missing, merged = [], [], 0
for i, rl in enumerate(raw["lines"]):
    best, score = None, 0.5
    for k, ol in enumerate(old):
        if k in used:
            continue
        sc = overlap(rl, ol)
        if sc >= score:
            best, score = k, sc
    if best is None:
        # Whisper đôi khi tách đôi một câu mà gói cũ gộp làm một: nếu phần này đã nằm trong câu trước → gộp thời gian
        norm = lambda t: re.sub(r"[\s、。？！?!,.・「」]", "", t)
        if lines and lines[-1]["i"] == i - 1 and norm(rl["text"])[-6:] and norm(rl["text"])[-6:] in norm(lines[-1]["ja"]):
            raw["lines"][i - 1]["end"] = rl["end"]; merged += 1
            lines.append({"i": i, "keep": False}); lines[-2]["i"]; lines[-1]["_merged"] = True
            lines[-1], lines[-2] = lines[-1], lines[-2]
            prev = lines.pop(-2); lines.append(prev)  # giữ dòng có bản dịch ở cuối để lần sau vẫn so được
            continue
        missing.append(i)
        continue
    used.add(best)
    ol = old[best]
    lines.append({"i": i, "keep": True, "ja": ol["ja"], "translations": ol["translations"], "grammarNote": ol["grammarNote"],
                  "vocab": [{"word": v["word"], "reading": v["reading"], "meanings": v["meanings"]} for v in ol.get("vocab", [])],
                  "readings": [{"surface": g["surface"], "reading": g["reading"]} for g in ol.get("furigana", []) if g.get("reading")]})
# Câu cũ chưa được ghép (Whisper gộp 2 câu cũ vào 1 dòng): nối vào dòng Whisper chứa nó, theo thứ tự thời gian
by_i = {l["i"]: l for l in lines if l.get("keep")}
src = {}
for k, ol in enumerate(old):
    if k in used:
        continue
    cand = [(overlap(raw["lines"][l["i"]], ol), l["i"]) for l in by_i.values()]
    if not cand:
        continue
    sc, i = max(cand)
    if sc < 0.5:
        continue
    tgt = by_i[i]; first = ol["start"] < raw["lines"][i]["start"] + 0.5 and ol["start"] < old[[j for j, x in enumerate(old) if x["ja"] == tgt["ja"]][0]]["start"] if any(x["ja"] == tgt["ja"] for x in old) else False
    join = (lambda a, b: a + b) if not first else (lambda a, b: b + a)
    tgt["ja"] = join(tgt["ja"], ol["ja"])
    tgt["translations"] = {x: join(tgt["translations"][x] + " ", ol["translations"][x]).strip() if not first else (ol["translations"][x] + " " + tgt["translations"][x]) for x in tgt["translations"]}
    tgt["grammarNote"] = {x: (tgt["grammarNote"][x] + " " + ol["grammarNote"][x]) for x in tgt["grammarNote"]}
    tgt["vocab"] += [{"word": v["word"], "reading": v["reading"], "meanings": v["meanings"]} for v in ol.get("vocab", [])]
    tgt["readings"] += [{"surface": g["surface"], "reading": g["reading"]} for g in ol.get("furigana", []) if g.get("reading")]
    used.add(k)
lines.sort(key=lambda l: l["i"])
for l in lines: l.pop("_merged", None)
raw["clips"] = [list(range(len(raw["lines"])))]; raw["episode"] = True  # luôn trọn tập
json.dump(raw, open(os.path.join(HERE, "raw", f"{vid}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
titles = packs[0]["titles"] if packs else {}
ap = os.path.join(HERE, "raw", f"{vid}.ann.json")
json.dump({"clips": {"0": {"titles": titles, "lines": lines}}, "episode": True, "usage": [{"model": "legacy merge"}]},
          open(ap, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{vid}: {len(raw['lines'])} raw lines, merged {merged}, reused {sum(1 for l in lines if l['keep'])}, unmatched old lines {len(old) - len(used)}, missing {len(missing)}")
print("old packs:", " ".join(d["id"] for d in packs))
for i in missing:
    l = raw["lines"][i]
    print(i, round(l["start"]), l["agree"], l["text"], "||", l["asr"][:50])
