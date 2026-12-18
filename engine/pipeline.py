"""The work queue: every AI step is a task that either the app sends to Gemini
(automatic) or the person pastes into any AI chat (copy and paste). Both routes
end in the same `apply_answer`, so the results are identical.

A task is {id, kind, title, status, prompt, search, attempts, error, retry_at, meta}.
status: queued -> running -> done | waiting (paste needed) | paused (allowance) | failed
"""
import copy
import datetime as dt
import json
import os
import re
import threading
import time
import uuid

from . import cvcheck, gemini, jsonfix, links, pdfcv, store

PROMPTS = os.path.join(store.ROOT, "prompts")
CV_BATCH = 4
EVENTS = threading.Condition()
_state = {"version": 0}


def n_of(n, word, plural=None):
    """'1 link', '2 links': counts in plain English."""
    return f"{n} {word if n == 1 else (plural or word + 's')}"


def who(roles):
    """'Volt Dynamics (2 roles), Northern Grid': a short, readable list of employers for a step title."""
    counts = {}
    for r in roles:
        counts[r["company"]] = counts.get(r["company"], 0) + 1
    return ", ".join(c + (f" ({n} roles)" if n > 1 else "") for c, n in counts.items())


def bump():
    with EVENTS:
        _state["version"] += 1
        EVENTS.notify_all()


def today():
    return dt.date.today().isoformat()


def now():
    return dt.datetime.now(dt.timezone.utc)


def template(name, **kw):
    with open(os.path.join(PROMPTS, name + ".md"), encoding="utf-8") as f:
        text = f.read()
    for k, v in kw.items():
        text = text.replace("{{" + k + "}}", v if isinstance(v, str) else json.dumps(v, indent=1, ensure_ascii=False))
    return text


def slug(*parts):
    s = "-".join(p for p in parts if p)
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:60] or "role"


# ----------------------------------------------------------------- tasks
def tasks():
    return store.load("tasks")["tasks"]


def save_tasks(ts):
    store.save("tasks", {"tasks": ts})
    bump()


def add_task(kind, title, prompt, search=False, meta=None):
    ts = tasks()
    t = {"id": uuid.uuid4().hex[:10], "kind": kind, "title": title, "status": "queued", "prompt": prompt,
         "search": search, "attempts": 0, "error": "", "retry_at": None, "meta": meta or {},
         "created": now().isoformat()}
    settings = store.load("settings")
    if settings.get("mode") == "manual" or (search and settings.get("search_ok") is False):
        t["status"] = "waiting"
    ts.append(t)
    save_tasks(ts)
    return t


def update_task(tid, **kw):
    ts = tasks()
    for t in ts:
        if t["id"] == tid:
            t.update(kw)
    save_tasks(ts)


def find_task(tid):
    return next((t for t in tasks() if t["id"] == tid), None)


# ----------------------------------------------------------------- profile helpers
def public_profile():
    """The setup answers with nothing that identifies the person."""
    p = store.load("profile")
    return {k: p.get(k) for k in ("study", "wants", "places", "rights") if p.get(k)}


def bands():
    pl = store.load("profile").get("places", {})
    out = {}
    for name in [pl.get("home", "")] + pl.get("commute", []):
        if name:
            out[name.lower()] = "home"
    for name in pl.get("move", []):
        if name:
            out.setdefault(name.lower(), "move")
    return out, [c.lower() for c in store.load("profile").get("rights", {}).get("work_rights", [])]


def band_for(role, places, home_countries):
    if role.get("remote"):
        return "remote"
    cand = [role.get("place", ""), role.get("city", ""), role.get("loc", "")]
    for c in cand:
        c = (c or "").lower()
        for name, band in places.items():
            if c and (name == c or name in c or c in name):
                return band
    country = (role.get("country") or "").lower()
    if country and home_countries and any(country in h or h in country for h in home_countries[:1]):
        return "country"
    if country in ("uk", "united kingdom", "england", "scotland", "wales", "northern ireland", "great britain") \
            and any("united kingdom" in h or h in ("uk", "great britain") for h in home_countries[:1]):
        return "country"
    return "abroad"


# ----------------------------------------------------------------- planning
def plan_evidence():
    cv = store.read_text("cv-redacted.txt")
    return add_task("evidence", "Read your CV", template("evidence", CV_TEXT=cv))


def search_places(p=None):
    """Every place a search round must cover, by the names the person gave in setup."""
    pl = (p or public_profile()).get("places", {}) or {}
    out = [x for x in [pl.get("home", "")] + list(pl.get("commute", [])) + list(pl.get("move", [])) if x]
    country = ((p or public_profile()).get("rights", {}).get("work_rights") or ["the country"])[0]
    if pl.get("country_wide"):
        out.append(f"Rest of {country}")
    if pl.get("abroad"):
        out.append("Abroad")
    if pl.get("remote"):
        out.append("Remote")
    seen, res = set(), []
    for x in out:
        if x.lower() not in seen:
            seen.add(x.lower())
            res.append(x)
    return res


def search_prompt(fam, rnd, places, focus=""):
    p = public_profile()
    known = [f"{r['company']}: {r['title']}" for r in store.load("roles")["roles"]]
    return template("search", TODAY=today(), ROUND=rnd, FAMILY=fam, PROFILE=p, FOCUS=focus,
                    PLACES=", ".join(places), KNOWN=json.dumps(known[-120:], ensure_ascii=False) if known else "none yet",
                    COUNT=str(p.get("wants", {}).get("per_round", 12)))


def plan_search():
    p = public_profile()
    kinds = p.get("wants", {}).get("kinds") or ["internship"]
    places = search_places(p)
    made = []
    for i, fam in enumerate(kinds, 1):
        made.append(add_task("search", f"Search: {fam}", search_prompt(fam, f"{i} of {len(kinds)}", places),
                             search=True, meta={"family": fam, "places": places}))
    return made


def plan_cvs(role_ids):
    roles = {r["id"]: r for r in store.load("roles")["roles"]}
    picked = [roles[i] for i in role_ids if i in roles]
    cvs = store.load("cvs")
    for r in picked:
        cvs.setdefault(r["id"], {})["status"] = "queued"
    store.save("cvs", cvs)
    made = []
    for k in range(0, len(picked), CV_BATCH):
        batch = picked[k:k + CV_BATCH]
        made.append(add_task("cvs", f"Write {n_of(len(batch), 'CV')}: " + who(batch),
                             cv_prompt(batch), meta={"ids": [r["id"] for r in batch]}))
        made.append(add_task("letters", "Cover letters and interview prep: " + who(batch),
                             template("letters", EVIDENCE=store.load("evidence")["items"],
                                      ROLES=[slim(r) for r in batch]), meta={"ids": [r["id"] for r in batch]}))
    return made


def slim(r):
    return {"role_id": r["id"], "company": r["company"], "title": r["title"], "reqs": r.get("reqs", []),
            "why": r.get("why", "")}


def cv_prompt(batch, fixes=""):
    p = public_profile()
    return template("cvs", EVIDENCE=store.load("evidence")["items"], STUDY=p.get("study", {}),
                    ROLES=[slim(r) for r in batch], FIXES=fixes)


# ----------------------------------------------------------------- applying answers
def apply_answer(task, text, sources=None):
    kind = task["kind"]
    if kind == "evidence":
        return _apply_evidence(text)
    if kind == "search":
        return _apply_search(task, text, sources or [])
    if kind == "repair":
        return _apply_repair(text)
    if kind == "cvs":
        return _apply_cvs(task, text)
    if kind == "letters":
        return _apply_letters(text)
    raise ValueError("unknown task")


def _apply_evidence(text):
    data = jsonfix.extract(text)
    cv = cvcheck.norm(store.read_text("cv-redacted.txt"))
    kept, dropped = [], 0
    for it in data.get("items", []):
        q = str(it.get("quote", "")).strip()
        # check, don't trust: a quote must really be in the CV
        if q and cvcheck.norm(q) in cv:
            kept.append({"id": f"E{len(kept) + 1}", "where": str(it.get("where", ""))[:80], "quote": q,
                         "source": "your CV"})
        else:
            dropped += 1
    if not kept:
        raise jsonfix.NotJSON("None of the quotes matched your CV word for word. Ask the AI to copy quotes exactly.")
    qs = [{"id": f"Q{i + 1}", "question": str(q.get("question", ""))[:300], "example": str(q.get("example", ""))[:200],
           "answer": ""} for i, q in enumerate(data.get("questions", [])[:6]) if q.get("question")]
    store.save("evidence", {"items": kept, "questions": qs, "dropped": dropped})
    return f"Found {n_of(len(kept), 'fact')} in your CV" + (
        f" ({n_of(dropped, 'quote')} didn't match your CV word for word and {'was' if dropped == 1 else 'were'} left out)" if dropped else "") + "."


def normalise_role(r, family, places, home_countries):
    title = str(r.get("title", "")).strip()
    company = str(r.get("company", "")).strip()
    if not title or not company:
        return None
    dl = str(r.get("deadline", "") or "").strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", dl) or dl < today():
        if dl and not r.get("deadline_note"):
            r["deadline_note"] = f"Deadline given as {dl}"
        dl = ""
    status = r.get("status") if r.get("status") in ("open", "rolling", "soon") else ("open" if dl else "rolling")
    try:
        fit = max(0, min(5, int(round(float(r.get("fit", 3))))))
    except (TypeError, ValueError):
        fit = 3
    city = str(r.get("city", "") or "").strip()
    country = str(r.get("country", "") or "").strip()
    role = {
        "id": slug(company, title, city)[:60], "company": company, "title": title, "kind": family,
        "city": city, "country": country, "loc": ", ".join(x for x in (city, country) if x),
        "place": str(r.get("place", "") or ""), "remote": bool(r.get("remote")),
        "status": status, "deadline": dl, "deadline_note": str(r.get("deadline_note", "") or "")[:200],
        "link": str(r.get("link", "") or "").strip(), "link_kind": r.get("link_kind") if r.get("link_kind") in
        ("apply", "listing", "programme") else "listing", "source": str(r.get("source", "") or "")[:120],
        "pay": str(r.get("pay", "") or "Not stated")[:80], "reqs": [str(x)[:220] for x in (r.get("reqs") or [])][:6],
        "elig": str(r.get("elig", "") or "")[:300], "fit": fit, "why": str(r.get("why", "") or "")[:400],
        "found": today(),
    }
    role["band"] = band_for(role, places, home_countries)
    return role


def merge_roles(new_roles):
    bank = store.load("roles")
    have = {r["id"]: r for r in bank["roles"]}
    keys = {(r["company"].lower(), r["title"].lower()) for r in bank["roles"]}
    added = []
    for r in new_roles:
        if r["id"] in have or (r["company"].lower(), r["title"].lower()) in keys:
            continue
        have[r["id"]] = r
        keys.add((r["company"].lower(), r["title"].lower()))
        bank["roles"].append(r)
        added.append(r)
    bank["meta"]["updated"] = today()
    store.save("roles", bank)
    return added


def _apply_search(task, text, sources):
    data = jsonfix.extract(text)
    if not data.get("roles") and re.search(r"(search|brows|internet|web|online)\w*\W+(\w+\W+){0,4}(unavailable|not available|disabled|can.?t|cannot|unable|no access)|"
                                           r"(unavailable|cannot|can.?t|unable|no access)\W+(\w+\W+){0,4}(search|brows|internet|web)",
                                           str(data.get("dropped_why", "")) + " " + text[:2000], re.I):
        # the chat it was pasted into couldn't search, so an empty list means nothing: keep the step open
        raise jsonfix.NotJSON("That chat couldn't search the web, so it found nothing. Paste the same prompt into "
                              "gemini.google.com or ChatGPT (with Search switched on) and paste its answer here.")
    places, home_countries = bands()
    fam = task["meta"].get("family", "")
    roles = [x for x in (normalise_role(r, fam, places, home_countries) for r in data.get("roles", [])) if x]
    added = merge_roles(roles)
    checked = check_links([r["id"] for r in added])
    bad = [r for r in added if checked.get(r["id"], {}).get("status") in ("broken", "closed")]
    if bad:
        add_task("repair", f"Fix {n_of(len(bad), 'broken link')}: {fam}",
                 template("repair", TODAY=today(), BROKEN=[{"id": r["id"], "company": r["company"],
                          "title": r["title"], "loc": r["loc"], "old_link": r["link"],
                          "problem": checked[r["id"]]["note"]} for r in bad]),
                 search=True, meta={"ids": [r["id"] for r in bad]})
    ok = sum(1 for r in added if checked.get(r["id"], {}).get("status") == "ok")
    # every place must have been searched: anything skipped or thin goes back as its own round
    need = task["meta"].get("places") or search_places()
    done = {}
    for c in data.get("coverage") or []:
        if isinstance(c, dict) and c.get("place"):
            emp = c.get("employers_checked") or []
            done[str(c["place"]).strip().lower()] = len(emp) if isinstance(emp, list) else 0
    missed = [x for x in need if done.get(x.lower(), 0) < 5]
    again = ""
    if missed and task["meta"].get("pass", 1) < 3:
        nxt = task["meta"].get("pass", 1) + 1
        focus = ("**This round only covers places the last round skipped or barely searched: "
                 + ", ".join(missed) + ".** Search each of them thoroughly, including the fringe options below.")
        add_task("search", f"Search again: {fam} in {', '.join(missed)}", search_prompt(fam, f"follow-up {nxt - 1}", missed, focus),
                 search=True, meta={"family": fam, "places": missed, "pass": nxt})
        again = f" {', '.join(missed)} weren't searched properly, so that goes back as its own step."
    return (f"{n_of(len(added), 'new role')} for {fam}; {n_of(ok, 'link')} confirmed" +
            (f", {len(bad)} sent back to be fixed" if bad else "") + "." + again)


def check_links(ids):
    bank = store.load("roles")
    todo = [r for r in bank["roles"] if r["id"] in set(ids)]
    res = links.check_all(todo) if todo else {}
    bank = store.load("roles")
    for r in bank["roles"]:
        if r["id"] in res:
            r["check"] = res[r["id"]]
    store.save("roles", bank)
    bump()
    return res


def _apply_repair(text):
    data = jsonfix.extract(text)
    bank = store.load("roles")
    by = {r["id"]: r for r in bank["roles"]}
    fixed, dropped = [], 0
    for f in data.get("fixes", []):
        r = by.get(f.get("id"))
        if not r:
            continue
        if f.get("drop") or not f.get("link"):
            r["hidden"] = True
            r["check"] = {"status": "closed", "note": f.get("reason") or "Closed or no advert found.", "checked": today()}
            dropped += 1
        else:
            r["link"] = f["link"].strip()
            if f.get("link_kind") in ("apply", "listing", "programme"):
                r["link_kind"] = f["link_kind"]
            fixed.append(r["id"])
    store.save("roles", bank)
    res = check_links(fixed)
    bank = store.load("roles")
    still = 0
    for r in bank["roles"]:
        if r["id"] in res and res[r["id"]]["status"] in ("broken", "closed"):
            r["hidden"] = True
            still += 1
    store.save("roles", bank)
    gone = dropped + still
    return f"{n_of(len(fixed) - still, 'link')} fixed" + (
        f", {n_of(gone, 'role')} removed because {'it has' if gone == 1 else 'they have'} closed or couldn't be found." if gone else ".")


def header_for():
    pv = store.load("private")
    contact = [x for x in (pv.get("email"), pv.get("phone"), pv.get("city")) if x]
    links_ = [{"text": re.sub(r"^https?://(www\.)?", "", u).rstrip("/"), "url": u if u.startswith("http") else "https://" + u}
              for u in pv.get("links", []) if u]
    return {"name": pv.get("name", ""), "contact": contact, "links": links_}


def finish_cv(role, spec_in, attempt):
    """Check one CV spec, drop anything ungrounded, render it. Returns the cvs entry."""
    spec = {"header": dict(header_for(), lines=[spec_in.get("headline", "")] if spec_in.get("headline") else []),
            "sections": spec_in.get("sections", []),
            "meta": {"title": (store.load("private").get("name", "") + " CV").strip(), "role": role["title"]}}
    for sec in spec["sections"]:
        for it in sec.get("items", []):
            it.setdefault("type", "entry")
            it["bullets"] = [b if isinstance(b, dict) else {"text": str(b), "evidence": []} for b in it.get("bullets", [])]
    ev = store.load("evidence")
    pv = store.load("private")
    name_words = re.findall(r"[A-Za-z]+", " ".join([pv.get("name", ""), pv.get("city", "")]))
    terms = [w for w in re.findall(r"[A-Z][A-Za-z+#]+|[A-Z]{2,}", " ".join(role.get("reqs", [])))][:30]
    findings = cvcheck.check(spec, ev, terms, name_words)
    fails = [f for f in findings if f["level"] == "FAIL"]
    removed = cvcheck.drop_failing(spec, findings) if fails else []
    fname = f"{role['id']}.pdf"
    pages, cut = pdfcv.fit_one_page(spec, os.path.join(store.cv_dir(), fname))
    # what is left to look at: warnings, plus any heading (place or dates) we couldn't confirm
    warns = cvcheck.check(spec, ev, terms, name_words)
    return {"status": "ready", "pdf": fname, "pages": pages, "spec": spec, "removed": removed, "cut": cut,
            "warnings": warns[:12], "fails_fixed": len(fails), "attempt": attempt, "made": today()}


def _apply_cvs(task, text):
    data = jsonfix.extract(text)
    roles = {r["id"]: r for r in store.load("roles")["roles"]}
    cvs = store.load("cvs")
    done, refix = [], []
    for c in data.get("cvs", []):
        rid = c.get("role_id")
        if rid not in roles or rid not in task["meta"].get("ids", []):
            continue
        attempt = task["meta"].get("attempt", 1)
        ev = store.load("evidence")
        first = cvcheck.check({"header": {}, "sections": copy.deepcopy(c.get("sections", []))}, ev)
        fails = [f for f in first if f["level"] == "FAIL"]
        if fails and attempt < 2:
            refix.append((roles[rid], fails))
            continue
        cvs[rid] = dict(cvs.get(rid, {}), **finish_cv(roles[rid], c, attempt))
        done.append(rid)
    store.save("cvs", cvs)
    if refix:
        notes = "\n## Fix these problems from your last attempt\n\n" + "\n".join(
            f"- {r['id']}: \"{f['text'][:120]}\" {f['msg']}" for r, fs in refix for f in fs[:8]) + "\n"
        add_task("cvs", f"Fix {n_of(len(refix), 'CV')}: " + who([r for r, _ in refix]),
                 cv_prompt([r for r, _ in refix], notes), meta={"ids": [r["id"] for r, _ in refix], "attempt": 2})
    missing = [i for i in task["meta"].get("ids", []) if i not in done and i not in [r["id"] for r, _ in refix]]
    if missing:
        add_task("cvs", "Write missing CVs", cv_prompt([roles[i] for i in missing if i in roles]),
                 meta={"ids": missing, "attempt": task["meta"].get("attempt", 1) + 1})
    return f"{n_of(len(done), 'CV')} made" + (f", {len(refix)} sent back to fix lines your facts don't support" if refix else "") + "."


def _apply_letters(text):
    data = jsonfix.extract(text)
    cvs = store.load("cvs")
    R = cvcheck.rules()
    n = 0
    for r in data.get("roles", []):
        rid = r.get("role_id")
        if not rid:
            continue
        letter = str(r.get("letter", "")).replace("\u2014", ", ")
        flags = [w for w in R["banned_words"] + R["ai_tells"] if w.lower() in letter.lower()]
        gaps = [{"req": str(g.get("req", ""))[:220], "status": g.get("status") if g.get("status") in
                 ("met", "partial", "gap") else "gap", "note": str(g.get("note", ""))[:300]} for g in r.get("gaps", [])]
        cvs.setdefault(rid, {}).update({"letter": letter, "letter_flags": flags[:6], "gaps": gaps})
        n += 1
    store.save("cvs", cvs)
    return f"Letters and interview prep for {n_of(n, 'role')}."


# ----------------------------------------------------------------- the worker
def answer(tid, text, sources=None):
    t = find_task(tid)
    if not t:
        raise KeyError(tid)
    try:
        summary = apply_answer(t, text, sources)
    except jsonfix.NotJSON as e:
        update_task(tid, status="waiting" if store.load("settings").get("mode") == "manual" or t["status"] == "waiting"
                    else "queued", error=str(e))
        raise
    update_task(tid, status="done", error="", summary=summary, finished=now().isoformat())
    return summary


class Worker(threading.Thread):
    daemon = True

    def __init__(self):
        super().__init__(name="ai-worker")
        self.wake = threading.Event()

    def run(self):
        for t in tasks():  # a crash mid-task leaves it 'running'
            if t["status"] == "running":
                update_task(t["id"], status="queued")
        while True:
            try:
                self.step()
            except Exception as e:  # never let the worker die
                print("worker:", repr(e))
            self.wake.wait(5)
            self.wake.clear()

    def step(self):
        s = store.load("settings")
        if s.get("mode") != "auto" or not s.get("api_key"):
            return
        for t in tasks():
            if t["status"] == "paused" and t.get("retry_at") and t["retry_at"] <= now().isoformat():
                update_task(t["id"], status="queued", error="")
        nxt = next((t for t in tasks() if t["status"] == "queued"), None)
        if not nxt:
            return
        update_task(nxt["id"], status="running", attempts=nxt["attempts"] + 1, started=now().isoformat())
        model = s.get("model") or "gemini-flash-latest"
        try:
            text, sources = gemini.generate(s["api_key"], model, nxt["prompt"], search=nxt["search"])
        except gemini.AIError as e:
            if e.kind == "quota":
                update_task(nxt["id"], status="paused", retry_at=e.retry_at, error=str(e))
            elif e.kind == "search":
                st = store.load("settings")
                st["search_ok"] = False
                store.save("settings", st)
                update_task(nxt["id"], status="waiting", error="Web search isn't available on your key, so this "
                            "step needs pasting into the Gemini app instead.")
            else:
                update_task(nxt["id"], status="failed" if nxt["attempts"] >= 3 else "queued", error=str(e))
                time.sleep(10)
            return
        try:
            answer(nxt["id"], text, sources)
        except jsonfix.NotJSON as e:
            if nxt["attempts"] >= 3:
                update_task(nxt["id"], status="failed", error=str(e), last_answer=text[:4000])
            else:
                update_task(nxt["id"], status="queued", error=str(e))
        self.wake.set()  # go straight on to the next task
