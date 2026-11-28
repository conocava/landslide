#!/usr/bin/env python3
"""Inline the source files into a single deployable dist/index.html."""
import pathlib, shutil

root = pathlib.Path(__file__).parent
src = root / "src"
dist = root / "dist"
dist.mkdir(exist_ok=True)

html = (src / "index.html").read_text()
css = (src / "style.css").read_text()
js = "\n\n".join((src / f).read_text() for f in ("data.js", "engine.js", "ui.js"))

css_tag = '<link rel="stylesheet" href="style.css">'
js_tag = ('<script src="data.js"></script>\n'
          '<script src="engine.js"></script>\n'
          '<script src="ui.js"></script>')

assert css_tag in html, "stylesheet link not found"
assert js_tag in html, "script tags not found"

html = html.replace(css_tag, "<style>\n" + css + "\n</style>")
html = html.replace(js_tag, "<script>\n" + js + "\n</script>")

(dist / "index.html").write_text(html)
(dist / "404.html").write_text(html)
(dist / "_headers").write_text(
    "/*\n"
    "  X-Content-Type-Options: nosniff\n"
    "  Referrer-Policy: strict-origin-when-cross-origin\n"
    "  X-Frame-Options: SAMEORIGIN\n"
    "\n"
    "/index.html\n"
    "  Cache-Control: public, max-age=300\n"
)
print(f"built dist/index.html — {len(html)/1024:.1f} kB")
