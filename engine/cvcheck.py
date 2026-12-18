"""Check a tailored CV against the person's own evidence, line by line.

A number, name, tool or acronym that isn't in the evidence a line cites is a
FAIL: it was probably invented. Banned words and em dashes FAIL too. AI-sounding
phrases, dropped "team" credits and first person are WARNs.
Ported from the internship-bank-kit checker.
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
NUMBER_WORDS = {"one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6",
                "seven": "7", "eight": "8", "nine": "9", "ten": "10", "eleven": "11", "twelve": "12",
                "fifteen": "15", "twenty": "20", "thirty": "30", "forty": "40", "fifty": "50",
                "hundred": "100", "thousand": "1000"}
CAP_STOP = {"a", "an", "the", "and", "or", "of", "for", "to", "in", "on", "at", "by", "with", "i", "uk",
            "present", "university", "january", "february", "march", "april", "may", "june", "july",
            "august", "september", "october", "november", "december", "jan", "feb", "mar", "apr", "jun",
            "jul", "aug", "sep", "sept", "oct", "nov", "dec", "spring", "summer", "autumn", "winter",
            "relevant", "modules", "skills", "languages", "tools", "expected", "predicted"}


def rules():
    with open(os.path.join(HERE, "rules.json"), encoding="utf-8") as f:
        return json.load(f)


def norm(text):
    text = str(text).replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    text = text.replace("\u2013", "-").replace("\u00a0", " ")
    return re.sub(r"\s+", " ", text).strip().lower()


def numbers(text):
    t = norm(text)
    for w, d in NUMBER_WORDS.items():
        t = re.sub(rf"\b{w}\b", d, t)
    return {n.replace(",", "") for n in re.findall(r"\d[\d,]*(?:\.\d+)?", t)}


def cap_tokens(text, stop):
    words = re.findall(r"[A-Za-z][A-Za-z0-9+#./&'-]*", text)
    out = set()
    for i, w in enumerate(words):
        w = w.strip(".'-/")
        if not w or i == 0:
            continue
        if (w[0].isupper() or re.search(r"[A-Z].*[A-Z]", w)) and w.lower() not in stop:
            out.add(w)
    return out


def iter_lines(spec):
    for li, line in enumerate(spec.get("header", {}).get("lines", [])):
        yield ("header", li, None), line, None, "header"
    for si, sec in enumerate(spec.get("sections", [])):
        for ii, item in enumerate(sec.get("items", [])):
            kind = item.get("type", "entry")
            if kind == "entry":
                head = " ".join(x for x in (item.get("org"), item.get("right"), item.get("role")) if x)
                yield (si, ii, "head"), head, item.get("evidence"), "heading"
                for li, line in enumerate(item.get("lines", [])):
                    yield (si, ii, ("line", li)), line, item.get("evidence"), "line"
                for bi, b in enumerate(item.get("bullets", [])):
                    text = b["text"] if isinstance(b, dict) else b
                    ev = b.get("evidence") if isinstance(b, dict) else None
                    yield (si, ii, ("bullet", bi)), text, ev, "bullet"
            elif kind == "line":
                text = (item.get("label", "") + ": " if item.get("label") else "") + item.get("text", "")
                yield (si, ii, "line"), text, item.get("evidence"), "skills"
            else:
                yield (si, ii, "para"), item.get("text", ""), item.get("evidence"), "para"


def check(spec, evidence, job_terms=(), extra_stop=()):
    R = rules()
    stop = set(CAP_STOP) | {w.lower() for w in extra_stop}
    items = {e["id"]: e for e in evidence.get("items", [])}
    pool = norm(" ".join(e.get("quote", "") for e in items.values()))
    pool_numbers = numbers(pool)
    banned = [w.lower() for w in R.get("banned_words", [])]
    tells = [w.lower() for w in R.get("ai_tells", [])]
    qualifiers = [q.lower() for q in R.get("qualifiers", [])]
    findings, openers = [], {}

    def add(level, where, text, msg, skill=None):
        f = {"level": level, "where": list(where) if isinstance(where, tuple) else where, "text": text, "msg": msg}
        if skill:
            f["skill"] = skill
        findings.append(f)

    for where, text, ev, kind in iter_lines(spec):
        t = norm(text)
        if "\u2014" in text:
            add("FAIL", where, text, "uses an em dash")
        for f in R.get("forbidden", []):
            if re.search(f["pattern"], text, re.I):
                add("FAIL", where, text, f["msg"])
        for w in banned:
            if re.search(rf"\b{re.escape(w)}", t):
                add("FAIL", where, text, f"uses a banned word: {w}")
        for w in tells:
            if w in t:
                add("WARN", where, text, f"reads as AI or cliche: '{w}'")
        if kind == "header":
            continue
        if kind in ("bullet", "skills", "para") and not ev:
            add("FAIL", where, text, "doesn't cite any evidence")
            continue
        missing = [e for e in (ev or []) if e not in items]
        if missing:
            add("FAIL", where, text, f"cites evidence that doesn't exist: {', '.join(missing)}")
        cited = norm(" ".join(items[e]["quote"] for e in (ev or []) if e in items))
        source = cited or pool
        for n in sorted(numbers(text) - numbers(source)):
            msg = f"the number {n} isn't in the evidence this line cites"
            if n in pool_numbers:
                msg += " (it is elsewhere in your evidence)"
            add("FAIL", where, text, msg)
        for tok in ([] if kind == "skills" else sorted(cap_tokens(text, stop))):
            if tok.lower() not in source:
                if tok.lower() in pool:
                    add("WARN", where, text, f"'{tok}' is in your evidence, but not in the items this line cites")
                else:
                    add("FAIL", where, text, f"'{tok}' appears nowhere in your evidence")
        for term in job_terms:
            if re.search(rf"\b{re.escape(term.lower())}\b", t) and term.lower() not in source:
                add("WARN", where, text, f"uses the advert's word '{term}' without evidence for it")
        if kind == "skills":
            for skill in re.split(r",|\u00b7|;| and ", text.split(":", 1)[-1]):
                s = norm(skill).strip(" .")
                if s and s not in source and s not in pool:
                    add("FAIL", where, text, f"lists '{s}', which isn't in your evidence", skill=s)
        if kind == "bullet":
            lost = [q for q in qualifiers if re.search(rf"\b{re.escape(q)}", source)
                    and not re.search(rf"\b{re.escape(q)}", t)]
            if lost and not any(re.search(rf"\b{re.escape(q)}", t) for q in qualifiers):
                add("WARN", where, text, f"drops '{lost[0]}' from the evidence: don't make a team effort sound solo")
            if re.search(r"\b(i|my|me)\b", t):
                add("WARN", where, text, "uses the first person")
            if len(text) > 190:
                add("WARN", where, text, "is long: aim for one or two lines")
            first = t.split(" ", 1)[0]
            openers[first] = openers.get(first, 0) + 1
    for verb, n in openers.items():
        if n > 2:
            add("WARN", "bullets", "", f"'{verb}' starts {n} bullets")
    return findings


def drop_failing(spec, findings):
    """Remove every bullet, skills line or paragraph with a FAIL. Returns the removed texts."""
    kill, bad_skills = set(), {}
    for f in findings:
        if f.get("skill"):
            bad_skills.setdefault((f["where"][0], f["where"][1]), set()).add(f["skill"])
            continue
        w = f["where"]
        if f["level"] == "FAIL" and isinstance(w, list) and len(w) == 3 and w[0] != "header":
            si, ii, part = w
            kill.add((si, ii, tuple(part) if isinstance(part, list) else part))
    removed = []
    for si, sec in enumerate(spec.get("sections", [])):
        keep_items = []
        for ii, it in enumerate(sec.get("items", [])):
            if (si, ii) in bad_skills and it.get("type") == "line":
                parts = [x.strip() for x in re.split(r",|\u00b7|;", it.get("text", ""))]
                keep = [x for x in parts if x and norm(x).strip(" .") not in bad_skills[(si, ii)]]
                removed += [x for x in parts if x and x not in keep]
                if not keep:
                    continue
                it["text"] = ", ".join(keep)
            if (si, ii, "line") in kill or (si, ii, "para") in kill:
                removed.append(it.get("text", ""))
                continue
            if it.get("type", "entry") == "entry":
                bl = []
                for bi, b in enumerate(it.get("bullets", [])):
                    if (si, ii, ("bullet", bi)) in kill:
                        removed.append(b["text"] if isinstance(b, dict) else b)
                    else:
                        bl.append(b)
                it["bullets"] = bl
                it["lines"] = [ln for li, ln in enumerate(it.get("lines", []))
                               if (si, ii, ("line", li)) not in kill or removed.append(ln)]
            keep_items.append(it)
        sec["items"] = keep_items
    spec["sections"] = [s for s in spec.get("sections", []) if s.get("items")]
    return removed
