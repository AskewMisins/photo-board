#!/usr/bin/env python3
"""Puts everything into one page and writes it to docs/index.html (or into the Android app).   python3 build.py [app]"""

import base64, sys
from pathlib import Path

H = Path(__file__).resolve().parent
APP = sys.argv[1:] == ["app"]
out = H / ("android/assets" if APP else "docs")
out.mkdir(exist_ok=True)
name = "photos.html" if APP else "index.html"
b = lambda p: base64.b64encode((H / p).read_bytes()).decode()
t = lambda p: (H / p).read_text()
face = (
    lambda n, f, r="": f'@font-face{{font-family:{n};font-weight:600;src:url(data:font/woff2;base64,{b("fonts/" + f)}) format("woff2"){r}}}'
)
fonts = (
    face("Caveat", "caveat-latin.woff2", ";unicode-range:U+0-FF,U+131,U+152-153,U+2000-206F,U+20AC")
    + face("Caveat", "caveat-ext.woff2", ";unicode-range:U+100-2BA,U+1E00-1EFF")
    + face("BarlowC", "barlow-condensed-600.woff2")
)
s = t("app.html")
for k, v in dict(
    fonts=fonts,
    css=t("app.css"),
    wasm=b("engine/face.wasm"),
    weights=b("engine/weights.bin"),
    engine=t("engine.js"),
    app=t("app.js"),
    pick=t("pick.js"),
    scenes=t("scenes.js"),
    board=t("board.js"),
    report=t("report.js"),
).items():
    assert s.count("{{" + k + "}}") == 1 and "</script" not in v
    s = s.replace("{{" + k + "}}", v)
if (
    APP
):  # inside the app 'self' is the app, and the app has no internet permission; it needs this for photos that are shared to it
    assert s.count("connect-src 'none'") == 1
    s = s.replace("connect-src 'none'", "connect-src 'self'").replace(
        '<link rel="manifest" href="photos.webmanifest"><link rel="icon" href="photos-192.png">', ""
    )
(out / name).write_text(s)
for f in () if APP else ("photos.webmanifest", "photos-192.png", "photos-512.png"):
    if (H / f).exists():
        (out / f).write_bytes((H / f).read_bytes())
print(name, len(s) // 1024, "KB ->", out)
