import base64, io, pathlib
from fontTools.ttLib import TTFont
d = pathlib.Path(__file__).parent

# Kalpurush subset -> woff2, embedded in the page. Font ships in the repo (assets/), with a user-install fallback.
font = d/"assets/kalpurush.ttf"
if not font.exists():
    for p in [pathlib.Path.home()/r"AppData\Local\Microsoft\Windows\Fonts\kalpurush (1).ttf", pathlib.Path(r"C:\Windows\Fonts\kalpurush (1).ttf")]:
        if p.exists(): font = p; break
f = TTFont(str(font))
# OFL: a format-converted (Modified) copy must not keep the reserved name "Kalpurush" -> rename to KalpurushE (the CSS alias), copyright/license kept intact
for rec in list(f["name"].names):
    try: s = rec.toUnicode()
    except Exception: continue
    if rec.nameID in (1, 3, 4, 6, 16, 17, 18, 20, 25) and "Kalpurush" in s:
        f["name"].setName(s.replace("Kalpurush", "KalpurushE"), rec.nameID, rec.platformID, rec.platEncID, rec.langID)
f.flavor = "woff2"; b = io.BytesIO(); f.save(b)

# the page = template + SheetJS + our logic, all inline and readable (no packing, so the build is verifiable from source)
h = (d/"template.html").read_text("utf-8")
xlsx = (d/"vendor/xlsx.full.min.js").read_text("utf-8")
app = (d/"app.js").read_text("utf-8").replace("/*CHECKS*/", (d/"checks.js").read_text("utf-8") + (d/"filter.js").read_text("utf-8"))
guard = lambda s: s.replace("</script", "<\\/script")   # keep an inline <script> from closing early
for k, v in {"__FONT__": base64.b64encode(b.getvalue()).decode(), "__XLSX__": guard(xlsx), "__APP__": guard(app)}.items():
    h = h.replace(k, v, 1)
(d/"অটো-ভি-লুকআপ.html").write_text(h, "utf-8", newline="\n")

# ---- desktop exe: WebView2 window with the page and Microsoft's DLLs embedded ----
import subprocess
x = d/"exe"; names = ["Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "loader64.dll", "loader32.dll"]
args = [r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe", "/nologo", "/target:winexe", "/platform:anycpu", "/optimize+", "/codepage:65001", "/out:AutoVLookup.exe", "/win32icon:app.ico", "/win32manifest:app.manifest"]
args += [f"/reference:sdk\\{n}" for n in names[:2]] + [f"/resource:sdk\\{n},{n}" for n in names] + ["/resource:app.html,app.html", "Program.cs"]
(x/"app.html").write_text(h, "utf-8", newline="\n")
subprocess.run(args, cwd=x, check=True)
