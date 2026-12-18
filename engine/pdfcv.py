"""Write a one-page CV as a real text PDF, with no libraries.

The layout is a plain single column that every applicant tracking system reads
in order: name, contact line, a rule, then sections with an uppercase heading,
organisation in bold with place and dates on the right, role in italic and
short dash bullets. Type sizes are fixed: if a CV runs long, bullets are cut,
never the type size.

spec = {"header": {"name", "contact": [..], "links": [{"text","url"}], "lines": [..]},
        "sections": [{"title", "items": [
            {"type": "entry", "org", "right", "role", "lines": [..], "bullets": [{"text","evidence"}]},
            {"type": "line", "label", "text"}, {"type": "para", "text"}]}],
        "meta": {"title", "role"}}
"""
import zlib

from .afm import WIDTHS

A4 = (595.28, 841.89)
LEFT, RIGHT = 55.0, 540.0
WIDTH = RIGHT - LEFT
TOP, BOTTOM = 66.0, 48.0
INK, GREY, NAVY, RULE, LINK = (0.07, 0.07, 0.07), (0.33, 0.33, 0.33), (0.11, 0.21, 0.34), \
    (0.78, 0.8, 0.82), (0.27, 0.47, 0.53)
FONTS = {"R": "Helvetica", "B": "Helvetica-Bold", "I": "Helvetica-Oblique"}


def enc(s):
    s = str(s).replace("\u2014", ", ").replace("\u2212", "-").replace("\u00a0", " ")
    return s.encode("cp1252", "replace")


def width(s, font, size):
    w = WIDTHS[FONTS[font]]
    return sum(w[b] for b in enc(s)) * size / 1000.0


def wrap(text, font, size, maxw):
    words, lines, cur = str(text).split(), [], ""
    for wd in words:
        trial = (cur + " " + wd).strip()
        if width(trial, font, size) <= maxw or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = wd
    if cur:
        lines.append(cur)
    return lines or [""]


def esc(b):
    return b.replace(b"\\", b"\\\\").replace(b"(", b"\\(").replace(b")", b"\\)")


class Page:
    def __init__(self):
        self.ops, self.links = [], []

    def text(self, x, y, s, font="R", size=9.6, color=INK):
        self.ops.append(b"BT /%s %.2f Tf %.3f %.3f %.3f rg %.2f %.2f Td (%s) Tj ET" % (
            font.encode(), size, *color, x, y, esc(enc(s))))

    def rule(self, y, thick, color, x0=LEFT, x1=RIGHT):
        self.ops.append(b"%.3f %.3f %.3f RG %.2f w %.2f %.2f m %.2f %.2f l S" % (
            *color, thick, x0, y, x1, y))


class Layout:
    def __init__(self):
        self.pages = [Page()]
        self.y = A4[1] - TOP

    @property
    def page(self):
        return self.pages[-1]

    def need(self, h):
        if self.y - h < BOTTOM:
            self.pages.append(Page())
            self.y = A4[1] - TOP

    def para(self, text, font="R", size=9.6, leading=13.0, color=INK, indent=0.0, bullet=None):
        lines = wrap(text, font, size, WIDTH - indent)
        self.need(leading * len(lines))
        for i, ln in enumerate(lines):
            self.y -= leading
            if bullet and i == 0:
                self.page.text(LEFT + 4, self.y + 2.6, bullet, "R", size, color)
            self.page.text(LEFT + indent, self.y + 2.6, ln, font, size, color)


def build(spec):
    L = Layout()
    h = spec.get("header", {})
    L.y -= 22
    L.page.text(LEFT, L.y, h.get("name", ""), "B", 22)
    L.y -= 6
    # contact line with clickable links
    bits = [(c, None) for c in h.get("contact", []) if c] + \
           [(l.get("text") or l.get("url"), l.get("url")) for l in h.get("links", []) if l.get("url")]
    if bits:
        L.y -= 12.5
        x = LEFT
        for i, (txt, url) in enumerate(bits):
            sep = "  \u00b7  " if i else ""
            if sep:
                L.page.text(x, L.y, sep, "R", 9.1, GREY)
                x += width(sep, "R", 9.1)
            w = width(txt, "R", 9.1)
            if x + w > RIGHT:
                L.y -= 12.5
                x = LEFT
            L.page.text(x, L.y, txt, "R", 9.1, LINK if url else GREY)
            if url:
                L.page.links.append((x, L.y - 2, x + w, L.y + 9, url))
                L.page.rule(L.y - 1.2, 0.4, LINK, x, x + w)
            x += w
    if h.get("lines"):
        L.y -= 4
    for line in h.get("lines", []):
        L.para(line, "R", 9.6, 13.0)
    L.y -= 7
    L.page.rule(L.y, 1.5, NAVY)
    L.y -= 8
    for si, sec in enumerate(spec.get("sections", [])):
        items = sec.get("items", [])
        if si:
            L.y -= 11
        L.need(12 + 14 + 30)  # never leave a heading alone at the foot of a page
        L.y -= 12
        L.page.text(LEFT, L.y + 2.4, str(sec.get("title", "")).upper(), "B", 9.6, NAVY)
        L.y -= 6
        L.page.rule(L.y, 0.4, RULE)
        L.y -= 8
        for ii, it in enumerate(items):
            kind = it.get("type", "entry")
            if kind == "entry":
                right = it.get("right", "")
                rw = width(right, "R", 9.1)
                org_lines = wrap(it.get("org", ""), "B", 9.6, WIDTH - rw - 12)
                L.need(12.5 * len(org_lines) + 26)
                for k, ol in enumerate(org_lines):
                    L.y -= 12.5
                    L.page.text(LEFT, L.y + 2.6, ol, "B", 9.6)
                    if k == 0 and right:
                        L.page.text(RIGHT - rw, L.y + 2.6, right, "R", 9.1, GREY)
                if it.get("role"):
                    L.para(it["role"], "I", 9.1, 12.5, GREY)
                for ln in it.get("lines", []):
                    L.para(ln, "R", 9.6, 13.0)
                for b in it.get("bullets", []):
                    L.y -= 1.2
                    L.para(b["text"] if isinstance(b, dict) else b, "R", 9.1, 12.6, INK, 11, "\u2013")
                if ii < len(items) - 1:
                    L.y -= 7
            elif kind == "line":
                label = it.get("label")
                txt = (label + ": " if label else "") + it.get("text", "")
                L.para(txt, "R", 9.6, 13.0)
            else:
                L.para(it.get("text", ""), "R", 9.6, 13.0)
    return L.pages


def render(spec, out_path):
    """Write the PDF. Returns the number of pages."""
    pages = build(spec)
    objs = []

    def add(b):
        objs.append(b)
        return len(objs)

    font_ids = {k: add(b"<< /Type /Font /Subtype /Type1 /BaseFont /%s /Encoding /WinAnsiEncoding >>"
                       % v.encode()) for k, v in FONTS.items()}
    fonts = b" ".join(b"/%s %d 0 R" % (k.encode(), i) for k, i in font_ids.items())
    pages_id = len(objs) + 1
    add(b"")  # placeholder for /Pages
    kids = []
    for p in pages:
        stream = zlib.compress(b"\n".join(p.ops))
        cid = add(b"<< /Length %d /Filter /FlateDecode >>\nstream\n" % len(stream) + stream + b"\nendstream")
        annots = []
        for (x0, y0, x1, y1, url) in p.links:
            annots.append(add(b"<< /Type /Annot /Subtype /Link /Rect [%.2f %.2f %.2f %.2f] /Border [0 0 0] "
                              b"/A << /S /URI /URI (%s) >> >>" % (x0, y0, x1, y1, esc(enc(url)))))
        ann = (b" /Annots [" + b" ".join(b"%d 0 R" % a for a in annots) + b"]") if annots else b""
        kids.append(add(b"<< /Type /Page /Parent %d 0 R /MediaBox [0 0 %.2f %.2f] /Resources << /Font << %s >> >> "
                        b"/Contents %d 0 R%s >>" % (pages_id, A4[0], A4[1], fonts, cid, ann)))
    objs[pages_id - 1] = b"<< /Type /Pages /Kids [%s] /Count %d >>" % (
        b" ".join(b"%d 0 R" % k for k in kids), len(kids))
    meta = spec.get("meta", {})
    info = add(b"<< /Title (%s) /Author (%s) /Subject (%s) /Producer (Internship Tracker) >>" % (
        esc(enc(meta.get("title", ""))), esc(enc(spec.get("header", {}).get("name", ""))),
        esc(enc(meta.get("role", "")))))
    catalog = add(b"<< /Type /Catalog /Pages %d 0 R >>" % pages_id)
    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
    out += b"".join(b"%010d 00000 n \n" % off for off in offsets)
    out += b"trailer\n<< /Size %d /Root %d 0 R /Info %d 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objs) + 1, catalog, info, xref)
    with open(out_path, "wb") as f:
        f.write(out)
    return len(pages)


def fit_one_page(spec, out_path, max_cuts=200):
    """Render; while over one page, cut the last bullet of the entry with the most bullets.

    Entries keep at least one bullet while any entry has two or more; only then do single bullets go."""
    cut = []
    for _ in range(max_cuts + 1):
        n = len(build(spec))
        if n <= 1:
            break
        best = None
        for floor in (1, 0):
            for sec in spec.get("sections", []):
                for it in sec.get("items", []):
                    bl = it.get("bullets", [])
                    if len(bl) > floor and (best is None or len(bl) > len(best.get("bullets", []))):
                        best = it
            if best:
                break
        if not best:
            break
        b = best["bullets"].pop()
        cut.append(b["text"] if isinstance(b, dict) else b)
    pages = render(spec, out_path)
    return pages, cut
