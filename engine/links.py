"""Open every role's link from this computer and say what we found.

ok       the page loads and names the company or the role
loads    the page loads but we couldn't confirm it is this role (many job sites
         build the page with scripts, so this is common and not a failure)
closed   the page says the role is closed or gone
broken   the page doesn't exist (404, 410) or the site can't be reached
blocked  the site refused automatic checks (403, 429); open it yourself
"""
import concurrent.futures as cf
import datetime as dt
import html
import re

from . import net

CLOSED = re.compile(r"no longer (?:accepting|available|open)|position (?:has been|is) (?:filled|closed)|"
                    r"job (?:is|has) (?:expired|closed)|this (?:job|vacancy|role|posting) (?:has )?(?:expired|closed)|"
                    r"applications? (?:are |is )?(?:now )?closed|vacancy (?:has )?closed", re.I)
STOP = {"intern", "internship", "summer", "the", "and", "for", "with", "of", "in", "programme",
        "program", "2026", "2027", "2028", "placement", "student", "graduate", "engineer", "engineering"}


def _text(body):
    s = body.decode("utf-8", "replace")
    s = re.sub(r"(?is)<(script|style|noscript)\b.*?</\1>", " ", s)
    s = re.sub(r"<[^>]+>", " ", s)
    return html.unescape(re.sub(r"\s+", " ", s)).lower()


def check(role):
    url = (role.get("link") or "").strip()
    now = dt.date.today().isoformat()
    if not re.match(r"https?://", url):
        return {"status": "broken", "note": "No web address.", "checked": now}
    try:
        status, final, _, body = net.request(url, timeout=20, max_bytes=1_500_000,
                                             headers={"Accept": "text/html,*/*"})
    except net.HTTPError as e:
        if e.status in (404, 410):
            return {"status": "broken", "note": f"The page doesn't exist (error {e.status}).", "checked": now}
        if e.status in (401, 403, 405, 429, 999):
            return {"status": "blocked", "note": "The site blocks automatic checks. Open it to confirm.",
                    "checked": now}
        return {"status": "broken", "note": f"The site returned error {e.status}.", "checked": now}
    except Exception as e:  # DNS, timeout, SSL
        reason = "took too long to answer" if "timed out" in str(e) else "couldn't be reached"
        return {"status": "broken" if "timed out" not in str(e) else "blocked",
                "note": f"The site {reason}.", "checked": now}
    text = _text(body)
    if CLOSED.search(text):
        return {"status": "closed", "note": "The page says this role has closed.", "checked": now, "final": final}
    company = (role.get("company") or "").lower().split(" (")[0]
    words = [w for w in re.findall(r"[a-z][a-z+#]{2,}", (role.get("title") or "").lower()) if w not in STOP]
    named = company and company in text
    titled = sum(1 for w in words if w in text) >= min(2, len(words)) if words else False
    if named or titled:
        return {"status": "ok", "note": "Checked: the page loads and matches.", "checked": now, "final": final}
    return {"status": "loads", "note": "The page loads; we couldn't read the advert's text to match it.",
            "checked": now, "final": final}


def check_all(roles, workers=8):
    out = {}
    with cf.ThreadPoolExecutor(workers) as ex:
        futs = {ex.submit(check, r): r["id"] for r in roles}
        for f in cf.as_completed(futs):
            out[futs[f]] = f.result()
    return out
