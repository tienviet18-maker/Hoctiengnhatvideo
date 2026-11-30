#!/usr/bin/env python3
"""Gỡ gói video (file JSON, teaser .ass, dòng import trong src/lib/content.ts).

  unregister.py [--to <idTrọnTập>] <packId> [...]

--to: ghi id cũ -> id mới vào content/retired-videos.json để /watch/<id cũ> tự chuyển và giữ tiến độ xem.
Gói chưa từng lên web thì không cần --to."""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
p = os.path.join(ROOT, "src/lib/content.ts")
s = open(p, encoding="utf-8").read()
args = sys.argv[1:]
to = None
if args[:1] == ["--to"]:
    to, args = args[1], args[2:]
rp = os.path.join(ROOT, "content/retired-videos.json")
retired = json.load(open(rp, encoding="utf-8"))
for pid in args:
    if to:
        retired[pid] = to
    m = re.search(r'import (video\d+) from "\.\./\.\./content/videos/' + re.escape(pid) + r'\.json";\n', s)
    if m:
        s = s.replace(m.group(0), "").replace(f"  {m.group(1)} as unknown as VideoContent,\n", "")
    for f in (f"content/videos/{pid}.json", f"public/teasers/{pid}.ass"):
        fp = os.path.join(ROOT, f)
        if os.path.exists(fp):
            os.remove(fp)
    print("removed", pid)
open(p, "w", encoding="utf-8").write(s)
if to:
    json.dump(retired, open(rp, "w", encoding="utf-8"), ensure_ascii=False, indent=2); open(rp, "a").write("\n")
