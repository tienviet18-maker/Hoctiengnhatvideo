#!/usr/bin/env python3
"""Gỡ gói video (file JSON, teaser .ass, dòng import trong src/lib/content.ts).  unregister.py <packId> [...]"""
import os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
p = os.path.join(ROOT, "src/lib/content.ts")
s = open(p, encoding="utf-8").read()
for pid in sys.argv[1:]:
    m = re.search(r'import (video\d+) from "\.\./\.\./content/videos/' + re.escape(pid) + r'\.json";\n', s)
    if m:
        s = s.replace(m.group(0), "").replace(f"  {m.group(1)} as unknown as VideoContent,\n", "")
    for f in (f"content/videos/{pid}.json", f"public/teasers/{pid}.ass"):
        fp = os.path.join(ROOT, f)
        if os.path.exists(fp):
            os.remove(fp)
    print("removed", pid)
open(p, "w", encoding="utf-8").write(s)
