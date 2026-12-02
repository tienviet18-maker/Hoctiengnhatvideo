#!/usr/bin/env python3
"""Dây chuyền máy (0đ, không tốn hạn mức Claude): raw/<id>.json -> raw/<id>.ann.json.

  ~/ytsub-test/whisper-env/bin/python scripts/video-pipeline/mt.py <youtubeId> [...]

- ja: bản Whisper; dòng hai bản nghe lệch nhau (agree thấp) hoặc quá ngắn/vô nghĩa -> keep:false.
- translations: NLLB-200 (Meta, chạy trên máy qua CTranslate2), zh-Hant đổi từ zh-Hans bằng OpenCC.
- grammarNote: mẫu ngữ pháp trong sổ ngữ pháp của app (content/grammar/src, dòng match:) khớp với câu,
  lấy nghĩa + giải thích đã viết sẵn ở 11 ngôn ngữ (content/grammar/built.json).
- vocab: từ trong câu đã có nghĩa 11 ngôn ngữ ở các gói đã duyệt (build.py lọc theo cấp JLPT).
- readings: để kuromoji tự đọc.
Sau đó: python3 scripts/video-pipeline/build.py <id> như bình thường. Gói được đánh dấu "machine": true.
"""
import glob, json, os, re, subprocess, sys, tempfile

try:
    import ctranslate2, sentencepiece as spm
except ImportError:  # MT đã bỏ; --draft/--table/--hand không cần
    ctranslate2 = spm = None
from opencc import OpenCC

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
MODEL = os.path.expanduser(os.environ.get("MT_MODEL", "~/ytsub-test/nllb-1.3b-ct2"))
LANGS = ["vi", "en", "zh-Hans", "zh-Hant", "ko", "tl", "ne", "id", "pt", "my", "th"]
NLLB = {"vi": "vie_Latn", "en": "eng_Latn", "zh-Hans": "zho_Hans", "ko": "kor_Hang", "tl": "tgl_Latn",
        "ne": "npi_Deva", "id": "ind_Latn", "pt": "por_Latn", "my": "mya_Mymr", "th": "tha_Thai"}
FLAG = float(os.environ.get("MT_FLAG", "0.45"))  # dưới ngưỡng này em (Claude) phải xem lại
LNUM = {"N5": 5, "N4": 4, "N3": 3, "N2": 2, "N1": 1}

class _Lazy:
    """Chỉ nạp mô hình dịch khi thật sự cần (chế độ --draft / --hand không cần)."""
    def __init__(self, make): self._make, self._o = make, None
    def __getattr__(self, k):
        if self._o is None: self._o = self._make()
        return getattr(self._o, k)


tr = _Lazy(lambda: ctranslate2.Translator(MODEL, device="cpu", compute_type="int8", inter_threads=1, intra_threads=os.cpu_count() or 4))
sp = _Lazy(lambda: spm.SentencePieceProcessor(model_file=os.path.join(MODEL, "sentencepiece.bpe.model")))
s2t = OpenCC("s2t")


def split(t, src="jpn_Jpan"):
    """Tách câu dài (Whisper nối nhiều câu bằng dấu cách) để mô hình không bỏ sót nửa sau.
    Câu tiếng Anh chỉ tách ở dấu chấm câu."""
    rx = r"(?<=[.!?])\s+" if src == "eng_Latn" else r"(?<=[。？！?!])|[\s\u3000]+"
    parts = [x for x in re.split(rx, t) if x and x.strip()]
    out = []
    for x in parts:
        if out and len(x) < 6:
            out[-1] += x
        else:
            out.append(x)
    return out or [t]


def translate(texts, lang, src="jpn_Jpan"):
    chunks, owner = [], []
    for k, t in enumerate(texts):
        for c in split(t, src):
            chunks.append(c); owner.append(k)
    res = _tr(chunks, lang, src)
    out = [[] for _ in texts]
    for k, r in zip(owner, res):
        out[k].append(r)
    return [" ".join(x) for x in out]


def _tr(texts, lang, src_lang="jpn_Jpan"):
    if not texts:
        return []
    src = [sp.encode(t, out_type=str) + ["</s>", src_lang] for t in texts]
    res = tr.translate_batch(src, target_prefix=[[NLLB[lang]]] * len(src), beam_size=4, max_batch_size=32,
                             repetition_penalty=1.2, no_repeat_ngram_size=4, max_decoding_length=160)
    return [re.sub(r"\s*⁇\s*", " ", sp.decode(r.hypotheses[0][1:])).strip().lstrip(",，、 ") for r in res]


def chrf(hyp, ref, n=6, beta=2.0):
    """Độ giống nhau theo n-gram ký tự (chrF), 0–1."""
    h, r = re.sub(r"\s+", " ", hyp.lower()).strip(), re.sub(r"\s+", " ", ref.lower()).strip()
    ps, rs = [], []
    for k in range(1, n + 1):
        hg = {}; rg = {}
        for i in range(len(h) - k + 1): hg[h[i:i + k]] = hg.get(h[i:i + k], 0) + 1
        for i in range(len(r) - k + 1): rg[r[i:i + k]] = rg.get(r[i:i + k], 0) + 1
        if not hg or not rg:
            continue
        m = sum(min(c, rg.get(g, 0)) for g, c in hg.items())
        ps.append(m / sum(hg.values())); rs.append(m / sum(rg.values()))
    if not ps:
        return 0.0
    P, R = sum(ps) / len(ps), sum(rs) / len(rs)
    return 0.0 if P + R == 0 else (1 + beta ** 2) * P * R / (beta ** 2 * P + R)


def safe_from_en(ens, lang, nh=4):
    """Dịch câu tiếng Anh đã duyệt sang `lang`, sinh vài phương án, dịch ngược về tiếng Anh và chọn phương án
    giữ nghĩa sát nhất. Trả về (bản dịch, điểm 0–1, bản dịch ngược)."""
    if not ens:
        return []
    src = [sp.encode(t, out_type=str) + ["</s>", "eng_Latn"] for t in ens]
    res = tr.translate_batch(src, target_prefix=[[NLLB[lang]]] * len(src), beam_size=max(5, nh), num_hypotheses=nh,
                             max_batch_size=16, repetition_penalty=1.2, no_repeat_ngram_size=4, max_decoding_length=160)
    split_ver = translate(ens, lang, "eng_Latn")
    cands = []
    for k, r in enumerate(res):
        cs = [re.sub(r"\s*⁇\s*", " ", sp.decode(h[1:])).strip().lstrip(",，、 ") for h in r.hypotheses]
        cands.append(list(dict.fromkeys([split_ver[k]] + cs)))
    flat = [(k, c) for k, cs in enumerate(cands) for c in cs]
    back = _tr([c for _, c in flat], "en", NLLB[lang])
    best = [("", -1.0, "")] * len(ens)
    for (k, c), b in zip(flat, back):
        sc = chrf(b, ens[k])
        if sc > best[k][1]:
            best[k] = (c, sc, b)
    return best


# --- Sổ ngữ pháp: id -> regex, và nội dung 11 ngôn ngữ
GB = {g["id"]: g for g in json.load(open(os.path.join(ROOT, "content/grammar/built.json"), encoding="utf-8"))}
GRAM = []
for f in sorted(glob.glob(os.path.join(ROOT, "content/grammar/src/n*.txt"))):
    gid = None
    for line in open(f, encoding="utf-8"):
        m = re.match(r"## (\S+) \|", line)
        if m:
            gid = m.group(1)
        m = re.match(r"match: (.+)", line)
        if m and gid in GB:
            try:
                GRAM.append((gid, re.compile(m.group(1).strip())))
            except re.error:
                pass

# --- Từ vựng đã duyệt trong các gói cũ (nghĩa 11 ngôn ngữ do người/Claude viết)
VOC = {}
for f in glob.glob(os.path.join(ROOT, "content/videos/*.json")):
    d = json.load(open(f, encoding="utf-8"))
    for l in d.get("lines", []):
        for v in l.get("vocab", []):
            if all(str(v.get("meanings", {}).get(x, "")).strip() for x in LANGS):
                VOC.setdefault(v["word"], {"word": v["word"], "reading": v["reading"], "meanings": v["meanings"]})
JL = json.load(open(os.path.join(ROOT, "data/jlpt/jlpt-vocab.json"), encoding="utf-8"))
KANJI = re.compile(r"[一-鿿]")


def first_sentence(t):
    m = re.match(r"(.+?[.。!?！？])(\s|$)", t)
    return (m.group(1) if m else t).strip()


def tokenize(texts):
    """kuromoji (furi.mjs): trả về [(ranh giới chữ, [dạng từ điển])] cho mỗi câu."""
    f = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8")
    json.dump(texts, f, ensure_ascii=False); f.close()
    res = json.loads(subprocess.run(["node", os.path.join(HERE, "furi.mjs"), ROOT, f.name], capture_output=True, text=True, check=True).stdout)
    os.unlink(f.name)
    out = []
    for r in res:
        pos, b, forms, prev = 0, {}, [], ""
        for t in r["tokens"].split(" "):
            sf = t.split("/")
            if len(sf) < 4:
                continue
            b[pos] = (sf[3], prev)  # (loại từ của từ bắt đầu ở đây, loại từ đứng trước)
            prev = sf[3]
            pos += len(sf[0]); forms.append(sf[1] if sf[1] != "*" else sf[0])
        out.append((b, forms))
    return out


def note(ja, level, bounds):
    hits = []
    for gid, rx in GRAM:
        m = rx.search(ja)
        if not m or m.start() not in bounds:  # mẫu phải bắt đầu ở ranh giới từ
            continue
        here, prev = bounds[m.start()]
        # mẫu là từ đứng riêng (まして, しかも…) không được là đuôi chia của động từ (入りまして)
        if not GB[gid]["pattern"].startswith("〜") and (here == "助動詞" or prev in ("動詞", "助動詞")):
            continue
        if True:
            g = GB[gid]
            n = LNUM.get(g["level"], 5)
            if n < LNUM[level] - 1:  # khó hơn cấp video quá 1 bậc: dễ khớp nhầm
                continue
            hits.append((n, gid))
    if not hits:
        return []
    hits.sort()  # mẫu khó nhất trước
    return [gid for _, gid in hits[:2]]


def note_text(picked):
    if not picked:
        return None
    out = {}
    for x in LANGS:
        parts = []
        for gid in picked:
            g = GB[gid]
            parts.append(f"「{g['pattern']}」 {g['m'].get(x) or g['m']['en']}: {first_sentence(g['e'].get(x) or g['e']['en'])}")
        out[x] = " ".join(parts)
    return out


def vocab(forms, level):
    out = []
    for w in sorted(set(forms), key=lambda w: (JL.get(w, 9), -len(w))):
        if len(out) >= 3:
            break
        lv = JL.get(w)
        if w in VOC and lv and lv <= LNUM[level] and KANJI.search(w):
            out.append(VOC[w])
    return out


JUNK = re.compile(r"^[\sぁ-んァ-ンー〜、。！？!?…♪]*$")


def run(vid):
    raw = json.load(open(os.path.join(HERE, "raw", f"{vid}.json"), encoding="utf-8"))
    level = raw.get("level", "N4")
    L = raw["lines"]
    keep = []
    for i, l in enumerate(L):
        t = l["text"].strip()
        bad = (l.get("agree") if l.get("agree") is not None else 1) < 0.5 or len(re.sub(r"[\s、。！？!?…]", "", t)) < 2 or "♪" in t
        bad = bad or (JUNK.match(t) and len(t) <= 3)
        keep.append(not bad)
    idx = [i for i, k in enumerate(keep) if k]
    texts = [L[i]["text"].strip() for i in idx]
    TK = tokenize(texts)
    T = {x: translate(texts, x) for x in NLLB}
    T["zh-Hant"] = [s2t.convert(s) for s in T["zh-Hans"]]
    title = re.sub(r"【[^】]*】|\(\d{4}年[^)]*\)|（\d{4}年[^）]*）|#\S+|\|.*$", " ", raw["meta"]["title"]).strip() or raw["meta"]["title"]
    TT = {x: translate([title], x)[0] for x in NLLB}
    TT["zh-Hant"] = s2t.convert(TT["zh-Hans"])
    ch = raw["meta"].get("channel", "")
    titles = {x: f"{ch}: {TT[x]}" for x in LANGS}
    lines = []
    for i, k in enumerate(keep):
        if not k:
            lines.append({"i": i, "keep": False})
            continue
        j = idx.index(i)
        ja = L[i]["text"].strip()
        ln = {"i": i, "keep": True, "ja": ja, "translations": {x: T[x][j] for x in LANGS},
              "vocab": vocab(TK[j][1], level), "readings": []}
        ln["g"] = note(ja, level, TK[j][0])
        if ln["g"]:
            ln["grammarNote"] = note_text(ln["g"])
        lines.append(ln)
    raw["clips"] = [list(range(len(L)))]
    raw["episode"] = True
    json.dump(raw, open(os.path.join(HERE, "raw", f"{vid}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"clips": {"0": {"titles": titles, "lines": lines}}, "episode": True, "machine": True,
               "usage": [{"model": os.path.basename(MODEL) + " (local)"}]},
              open(os.path.join(HERE, "raw", f"{vid}.ann.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{vid}: {len(idx)}/{len(L)} lines kept, notes {sum(1 for l in lines if l.get('grammarNote'))}, "
          f"vocab {sum(len(l.get('vocab', [])) for l in lines)}")


def table(vid):
    """Bảng gọn cho Claude duyệt: i | ja (Whisper) | asr YouTube | vi | en | mẫu ngữ pháp."""
    raw = json.load(open(os.path.join(HERE, "raw", f"{vid}.json"), encoding="utf-8"))
    ann = json.load(open(os.path.join(HERE, "raw", f"{vid}.ann.json"), encoding="utf-8"))["clips"]["0"]
    print(f"# {vid} {raw['level']} {raw['meta']['title']}\n# title\t{ann['titles']['vi']}\t{ann['titles']['en']}")
    for l in ann["lines"]:
        r = raw["lines"][l["i"]]
        if not l["keep"]:
            print(f"{l['i']}\tX\t{r['text']}\t|asr {r.get('asr','')[:40]}")
            continue
        a = r.get("asr", "")
        a = "" if a.replace(" ", "") == l["ja"].replace(" ", "") else f"\t|asr {a[:60]}"
        print(f"{l['i']}\t{round(r['start'])}s\t{l['ja']}{a}\t|g {','.join(l.get('g', []))}")


def apply(vid, fixes):
    """Áp bản sửa của Claude rồi dịch lại 9 ngôn ngữ còn lại từ câu tiếng Anh đã duyệt.
    Dòng sửa (TAB): `i ja vi en` ('=' giữ nguyên) | `i x` bỏ dòng | `i + ja vi en` mở lại dòng X | `i g id1,id2` đặt mẫu ngữ pháp
    | `title vi en`."""
    raw = json.load(open(os.path.join(HERE, "raw", f"{vid}.json"), encoding="utf-8"))
    ap = os.path.join(HERE, "raw", f"{vid}.ann.json")
    A = json.load(open(ap, encoding="utf-8")); c = A["clips"]["0"]
    level = raw.get("level", "N4")
    by = {l["i"]: l for l in c["lines"]}
    gset, changed, over = {}, set(), {}
    for row in open(fixes, encoding="utf-8"):
        f = row.rstrip("\n").split("\t")
        if not f[0] or f[0].startswith("#"):
            continue
        if f[0] == "title":
            c["titles"]["vi"], c["titles"]["en"] = f[1], f[2]; continue
        i = int(f[0]); l = by[i]
        if f[1] == "x":
            by[i] = {"i": i, "keep": False}; continue
        if f[1] == "g":
            gset[i] = [x for x in (f[2] if len(f) > 2 else "").split(",") if x in GB]; continue
        if f[1].startswith("L:"):  # Claude sửa thẳng một ngôn ngữ: `i L:th <bản dịch>`
            over[(i, f[1][2:])] = f[2]; continue
        if f[1] == "n":  # giải thích riêng do Claude viết (vi, en); 9 ngôn ngữ kia dịch từ en
            l["note"] = {"vi": f[2], "en": f[3]}; continue
        if f[1] == "+":
            f = f[:1] + f[2:]
            l = by[i] = {"i": i, "keep": True, "ja": f[1], "translations": {x: "" for x in LANGS}, "vocab": [], "readings": []}
        ja, vi, en = (f + ["=", "=", "="])[1:4]
        if ja != "=": l["ja"] = ja; changed.add(i)
        if vi != "=": l["translations"]["vi"] = vi
        if en != "=": l["translations"]["en"] = en
    c["lines"] = [by[k] for k in sorted(by)]
    kept = [l for l in c["lines"] if l["keep"]]
    TK = tokenize([l["ja"] for l in kept])
    ens = [l["translations"]["en"] for l in kept]
    T, flags = {}, []
    for x in NLLB:
        if x in ("vi", "en"):
            continue
        B = safe_from_en(ens, x)
        T[x] = [b[0] for b in B]
        for j, b in enumerate(B):
            if b[1] < FLAG:
                flags.append((kept[j]["i"], x, b[1], ens[j], b[0], b[2]))
    T["zh-Hant"] = [s2t.convert(s) for s in T["zh-Hans"]]
    tt = {x: translate([c["titles"]["en"].split(":", 1)[-1].strip()], x, "eng_Latn")[0] for x in T if x != "zh-Hant"}
    tt["zh-Hant"] = s2t.convert(tt["zh-Hans"])
    ch = c["titles"]["en"].split(":", 1)[0] if ":" in c["titles"]["en"] else raw["meta"].get("channel", "")
    for x in tt:
        c["titles"][x] = f"{ch}: {tt[x]}"
    for j, l in enumerate(kept):
        for x in T:
            l["translations"][x] = over.get((l["i"], x), T[x][j])
            if x == "zh-Hant" and (l["i"], "zh-Hans") in over and (l["i"], x) not in over:
                l["translations"][x] = s2t.convert(over[(l["i"], "zh-Hans")])
        if l["i"] in changed or l["i"] in gset or "g" not in l:
            l["vocab"] = vocab(TK[j][1], level)
            l["g"] = gset.get(l["i"], note(l["ja"], level, TK[j][0]))
        l.pop("grammarNote", None)
        if l["g"]:
            l["grammarNote"] = note_text(l["g"])
    own = [l for l in kept if l.get("note")]
    NT = {x: translate([l["note"]["en"] for l in own], x, "eng_Latn") for x in NLLB if x not in ("vi", "en")}
    NT["zh-Hant"] = [s2t.convert(t) for t in NT.get("zh-Hans", [])]
    for j, l in enumerate(own):
        g = l.get("grammarNote") or {}
        mine = {"vi": l["note"]["vi"], "en": l["note"]["en"], **{x: NT[x][j] for x in NT}}
        l["grammarNote"] = {x: (mine[x] + (" " + g[x] if g.get(x) else "")) for x in LANGS}
    fp = os.path.join(HERE, "review", f"{vid}.flags.tsv")
    os.makedirs(os.path.dirname(fp), exist_ok=True)
    with open(fp, "w", encoding="utf-8") as fo:
        fo.write("# i\tlang\tđiểm\ten đã duyệt\tbản dịch máy\tdịch ngược\n")
        for fl in sorted(flags, key=lambda z: z[2]):
            if (fl[0], fl[1]) not in over:
                fo.write(f"{fl[0]}\t{fl[1]}\t{fl[2]:.2f}\t{fl[3]}\t{fl[4]}\t{fl[5]}\n")
    print(f"  flagged {len([f for f in flags if (f[0], f[1]) not in over])} line×lang (< {FLAG}) -> {fp}")
    A["reviewed"] = "claude: ja/vi/en + grammar tags; 9 langs NLLB from reviewed en"
    json.dump(A, open(ap, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{vid}: applied, {len(kept)} lines, {len(changed)} ja fixes")


HAND = ["vi", "en", "zh-Hans", "ko", "tl", "ne", "id", "pt", "my", "th"]  # zh-Hant đổi từ zh-Hans


def draft(vid):
    """Nháp không dịch máy: ja (Whisper), mẫu ngữ pháp tự gắn, từ vựng. Bản dịch để trống cho Claude viết."""
    raw = json.load(open(os.path.join(HERE, "raw", f"{vid}.json"), encoding="utf-8"))
    level = raw.get("level", "N4"); L = raw["lines"]
    lines = []
    for i, l in enumerate(L):
        t = l["text"].strip()
        bad = (l.get("agree") if l.get("agree") is not None else 1) < 0.5 or len(re.sub(r"[\s、。！？!?…]", "", t)) < 2 or "♪" in t
        lines.append({"i": i, "keep": False} if bad else {"i": i, "keep": True, "ja": t, "translations": {x: "" for x in LANGS}, "vocab": [], "readings": []})
    kept = [l for l in lines if l["keep"]]
    TK = tokenize([l["ja"] for l in kept])
    for j, l in enumerate(kept):
        l["g"] = note(l["ja"], level, TK[j][0]); l["vocab"] = vocab(TK[j][1], level)
    raw["clips"] = [list(range(len(L)))]; raw["episode"] = True
    json.dump(raw, open(os.path.join(HERE, "raw", f"{vid}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"clips": {"0": {"titles": {x: "" for x in LANGS}, "lines": lines}}, "episode": True, "usage": [{"model": "claude (hand) + machine draft"}]},
              open(os.path.join(HERE, "raw", f"{vid}.ann.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{vid}: draft {len(kept)}/{len(L)} lines")


def hand(vid, fixes):
    """Claude viết tay bản dịch 11 ngôn ngữ (TAB):
    `title vi en zh-Hans ko tl ne id pt my th` | `i T ja vi en zh-Hans ko tl ne id pt my th` ('=' giữ ja)
    | `i x` bỏ | `i g id1,id2` mẫu ngữ pháp | `i N <giải thích 10 cột như T, không có ja>`.
    Dòng giữ lại mà thiếu ngôn ngữ nào -> lỗi, không đưa bản máy lên."""
    raw = json.load(open(os.path.join(HERE, "raw", f"{vid}.json"), encoding="utf-8"))
    ap = os.path.join(HERE, "raw", f"{vid}.ann.json")
    A = json.load(open(ap, encoding="utf-8")); c = A["clips"]["0"]; level = raw.get("level", "N4")
    by = {l["i"]: l for l in c["lines"]}
    gset, notes, changed, reads, rfix = {}, {}, set(), {}, {}
    for row in open(fixes, encoding="utf-8"):
        f = row.rstrip("\n").split("\t")
        if not f[0] or f[0].startswith("#"):
            continue
        if f[0] == "title":
            c["titles"] = dict(zip(HAND, f[1:11])); c["titles"]["zh-Hant"] = s2t.convert(c["titles"]["zh-Hans"]); continue
        i = int(f[0])
        if f[1] == "x":
            by[i] = {"i": i, "keep": False}; continue
        if f[1] == "g":
            gset[i] = [x for x in (f[2] if len(f) > 2 else "").split(",") if x in GB]; continue
        if f[1] == "N":
            notes[i] = dict(zip(HAND, f[2:12])); continue
        if f[1] == "R":  # cách đọc theo ngữ cảnh: `i R 行=い ...`; romaji: `@okonatta=itta`
            reads[i] = [dict(zip(("surface", "reading"), x.split("=", 1))) for x in f[2:] if "=" in x and not x.startswith("@")]
            rfix[i] = [x[1:].split("=", 1) for x in f[2:] if x.startswith("@") and "=" in x]; continue
        if f[1] == "T":
            l = by.get(i)
            if not l or not l.get("keep"):
                l = by[i] = {"i": i, "keep": True, "ja": raw["lines"][i]["text"].strip(), "vocab": [], "readings": []}
            if f[2] != "=" and f[2] != l["ja"]:
                l["ja"] = f[2]; changed.add(i)
            l["translations"] = dict(zip(HAND, f[3:13])); l["translations"]["zh-Hant"] = s2t.convert(l["translations"]["zh-Hans"])
    c["lines"] = [by[k] for k in sorted(by)]
    kept = [l for l in c["lines"] if l["keep"]]
    TK = tokenize([l["ja"] for l in kept])
    errs = []
    for j, l in enumerate(kept):
        if l["i"] in changed or "g" not in l:
            l["vocab"] = vocab(TK[j][1], level); l["g"] = note(l["ja"], level, TK[j][0])
        if l["i"] in gset:
            l["g"] = gset[l["i"]]
        l.pop("grammarNote", None)
        gn = note_text(l["g"]) if l["g"] else None
        if l["i"] in notes:
            mine = dict(notes[l["i"]]); mine["zh-Hant"] = s2t.convert(mine.get("zh-Hans", ""))
            gn = {x: (mine[x] + (" " + gn[x] if gn else "")).strip() for x in LANGS}
        if gn:
            l["grammarNote"] = gn
        if l["i"] in rfix:
            l["romajiFix"] = rfix[l["i"]]
        if l["i"] in reads:
            l["readings"] = [r for r in l.get("readings", []) if r["surface"] not in {x["surface"] for x in reads[l["i"]]}] + reads[l["i"]]
        if "日本" in l["ja"] and not any(r.get("surface") == "日本" for r in l.get("readings", [])):
            l.setdefault("readings", []).append({"surface": "日本", "reading": "にほん"})  # kuromoji hay đọc にっぽん
        miss = [x for x in LANGS if not str(l.get("translations", {}).get(x, "")).strip()]
        if miss:
            errs.append(f"{l['i']} thiếu {','.join(miss)}")
    if any(not str(c["titles"].get(x, "")).strip() for x in LANGS):
        errs.append("title thiếu")
    A["reviewed"] = "claude: 11 ngôn ngữ viết tay; furigana/ngữ pháp/từ vựng do máy"
    json.dump(A, open(ap, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{vid}: {len(kept)} lines, {len(changed)} ja fixes, {len(errs)} lỗi")
    for e in errs[:30]: print("  ", e)
    if errs: sys.exit(1)


if sys.argv[1] == "--draft":
    for v in sys.argv[2:]: draft(v)
elif sys.argv[1] == "--hand":
    hand(sys.argv[2], sys.argv[3])
elif sys.argv[1] == "--table":
    for v in sys.argv[2:]: table(v)
elif sys.argv[1] == "--apply":
    apply(sys.argv[2], sys.argv[3])
else:
    for v in sys.argv[1:]:
        run(v)
