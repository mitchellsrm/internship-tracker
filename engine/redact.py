"""Remove a person's name and contact details from CV text before any AI sees it.

The removed details are kept on this computer and only put back into the
finished CV PDFs, which are made here too.
"""
import re

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
URL = re.compile(r"(?:https?://|www\.)\S+|\b(?:linkedin\.com|github\.com|gitlab\.com|behance\.net)/\S+", re.I)
PHONE = re.compile(r"(?<![\w.])(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,4}(?![\w.])")
POSTCODE_UK = re.compile(r"\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b")


def guess(text):
    """Best guesses for the person's details, for them to confirm."""
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    name = ""
    for l in lines[:5]:
        words = l.split()
        if 1 < len(words) <= 4 and all(re.match(r"^[A-Z][\w'’.-]*$", w) for w in words) \
                and not EMAIL.search(l) and not re.search(r"\d", l) and l.upper() != "CURRICULUM VITAE":
            name = l
            break
    phones = [p.strip() for p in PHONE.findall(text) if sum(c.isdigit() for c in p) >= 9]
    return {
        "name": name,
        "email": (EMAIL.findall(text) or [""])[0],
        "phone": (phones or [""])[0],
        "links": list(dict.fromkeys(u.rstrip(".,;)") for u in URL.findall(text)))[:4],
    }


def redact(text, name="", extra=()):
    """Return (redacted_text, removed) where removed lists what was taken out."""
    removed = []

    def sub(pattern, label, s, flags=0):
        def rep(m):
            removed.append(m.group(0))
            return f"[{label}]"
        return re.sub(pattern, rep, s, flags=flags) if isinstance(pattern, str) else pattern.sub(rep, s)

    out = text
    out = sub(EMAIL, "email", out)
    out = sub(URL, "link", out)
    out = re.sub(PHONE, lambda m: (removed.append(m.group(0)) or "[phone]")
                 if sum(c.isdigit() for c in m.group(0)) >= 9 else m.group(0), out)
    out = sub(POSTCODE_UK, "postcode", out)
    parts = [p for p in re.split(r"\s+", name.strip()) if len(p) > 1]
    if name.strip():
        out = sub(re.escape(name.strip()), "name", out, re.I)
    for p in parts:
        out = sub(r"\b" + re.escape(p) + r"\b", "name", out, re.I)
    for x in extra:
        if x and x.strip():
            out = sub(re.escape(x.strip()), "removed", out, re.I)
    return out, removed
