"""The local web server. It listens on this computer only (127.0.0.1), serves
the app from app/ and answers the app's requests under /api/.

Two guards stop other websites open in your browser from using it: requests
must name localhost as their host, and API calls must carry a header that
browsers won't let other sites send.
"""
import json
import mimetypes
import os
import re
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import gemini, jsonfix, pipeline, redact, store

APP = os.path.join(store.ROOT, "app")
STAGES = ["Not started", "CV ready", "Applied", "Online tests", "Interview", "Assessment centre",
          "Final interview", "Offer", "Rejected", "Withdrawn"]
WORKER = pipeline.Worker()


def everything():
    s = dict(store.load("settings"))
    key = s.pop("api_key", "")
    s["has_key"] = bool(key)
    s["key_hint"] = ("\u2026" + key[-4:]) if key else ""
    cvs = store.load("cvs")
    slim_cvs = {k: {kk: vv for kk, vv in v.items() if kk != "spec"} for k, v in cvs.items()}
    return {
        "version": pipeline._state["version"],
        "profile": store.load("profile"),
        "private": store.load("private"),
        "settings": s,
        "evidence": store.load("evidence"),
        "roles": store.load("roles"),
        "stages": store.load("stages"),
        "tasks": pipeline.tasks(),
        "cvs": slim_cvs,
        "has_cv": bool(store.read_text("cv-redacted.txt")),
        "stage_names": STAGES,
        "today": pipeline.today(),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "InternshipTracker"

    def log_message(self, fmt, *args):  # keep the Terminal quiet
        pass

    # ------------------------------------------------------------ helpers
    def send(self, code, body, ctype="application/json; charset=utf-8", extra=None):
        if not isinstance(body, (bytes, bytearray)):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; "
                         "script-src 'self'; worker-src 'self' blob:; connect-src 'self'; "
                         "object-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def error(self, code, msg):
        self.send(code, {"error": msg})

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 25_000_000:
            raise ValueError("too large")
        raw = self.rfile.read(n) if n else b"{}"
        return json.loads(raw or b"{}")

    def allowed(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        if host not in ("localhost", "127.0.0.1"):
            self.error(403, "This app only answers on localhost.")
            return False
        if self.path.startswith("/api/") and self.headers.get("X-Tracker") != "1":
            self.error(403, "Missing app header.")
            return False
        return True

    # ------------------------------------------------------------ GET
    def do_GET(self):
        if not self.allowed():
            return
        path = urllib.parse.urlparse(self.path).path
        if path == "/api/ping":
            return self.send(200, {"app": "internship-tracker"})
        if path == "/api/all":
            return self.send(200, everything())
        if path == "/api/wait":
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            v = int((q.get("v") or ["0"])[0])
            with pipeline.EVENTS:
                pipeline.EVENTS.wait_for(lambda: pipeline._state["version"] != v, timeout=25)
            return self.send(200, {"version": pipeline._state["version"]})
        m = re.match(r"^/api/task/([a-f0-9]+)/prompt$", path)
        if m:
            t = pipeline.find_task(m.group(1))
            return self.send(200, {"prompt": t["prompt"]}) if t else self.error(404, "No such step.")
        m = re.match(r"^/cvs/([a-z0-9-]+\.pdf)$", path)
        if m:
            p = os.path.join(store.cv_dir(), m.group(1))
            if os.path.exists(p):
                with open(p, "rb") as f:
                    data = f.read()
                pv = store.load("private").get("name", "CV")
                role = next((r for r in store.load("roles")["roles"] if r["id"] + ".pdf" == m.group(1)), {})
                fname = f"{pv} CV {role.get('company', '')} {role.get('title', '')}".strip()
                fname = re.sub(r"[^\w .,()&'-]+", "", fname)[:120] + ".pdf"
                disp = "attachment" if "download" in self.path else "inline"
                return self.send(200, data, "application/pdf",
                                 {"Content-Disposition": f"{disp}; filename*=UTF-8''{urllib.parse.quote(fname)}"})
            return self.error(404, "That CV hasn't been made yet.")
        return self.static(path)

    do_HEAD = do_GET

    def static(self, path):
        if path in ("/", ""):
            path = "/index.html"
        full = os.path.normpath(os.path.join(APP, path.lstrip("/")))
        if not full.startswith(APP + os.sep) or not os.path.isfile(full):
            full = os.path.join(APP, "index.html")  # the app handles its own routes
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if full.endswith(".mjs") or full.endswith(".js"):
            ctype = "text/javascript"
        if ctype.startswith("text/") or ctype.endswith("javascript"):
            ctype += "; charset=utf-8"
        with open(full, "rb") as f:
            self.send(200, f.read(), ctype)

    # ------------------------------------------------------------ POST / PUT
    def do_PUT(self):
        self.do_POST()

    def do_POST(self):
        if not self.allowed():
            return
        path = urllib.parse.urlparse(self.path).path
        try:
            data = self.body()
            out = self.route(path, data)
        except jsonfix.NotJSON as e:
            return self.error(422, str(e))
        except gemini.AIError as e:
            return self.error(400, str(e))
        except KeyError:
            return self.error(404, "Not found.")
        except Exception as e:
            return self.error(500, f"Something went wrong on this computer: {e}")
        pipeline.bump()
        WORKER.wake.set()
        self.send(200, out if out is not None else {"ok": True})

    def route(self, path, d):
        if path == "/api/profile":
            p = store.load("profile")
            p.update({k: v for k, v in d.items() if k in ("study", "wants", "places", "rights", "step")})
            return store.save("profile", p)
        if path == "/api/private":
            p = store.load("private")
            p.update({k: d[k] for k in ("name", "email", "phone", "city", "links") if k in d})
            return store.save("private", p)
        if path == "/api/cv-text":
            text = str(d.get("text", ""))[:200_000]
            store.write_text("cv-original.txt", text)
            return {"guess": redact.guess(text)}
        if path == "/api/redact":
            text = store.read_text("cv-original.txt")
            out, removed = redact.redact(text, d.get("name", ""), d.get("extra", []))
            if d.get("save"):
                store.write_text("cv-redacted.txt", out)
            return {"text": out, "removed": removed}
        if path == "/api/settings":
            s = store.load("settings")
            if d.get("mode") in ("auto", "manual"):
                s["mode"] = d["mode"]
                if d["mode"] == "auto":  # hand waiting steps back to the app
                    ts = pipeline.tasks()
                    for t in ts:
                        if t["status"] == "waiting" and not (t["search"] and s.get("search_ok") is False):
                            t["status"] = "queued"
                    pipeline.save_tasks(ts)
                else:
                    ts = pipeline.tasks()
                    for t in ts:
                        if t["status"] in ("queued", "paused"):
                            t["status"] = "waiting"
                    pipeline.save_tasks(ts)
            if "forget_key" in d:
                s.update(api_key="", model="", search_ok=None, mode="manual")
            return store.save("settings", s) and {"ok": True}
        if path == "/api/test-key":
            key = str(d.get("key", "")).strip()
            if not re.match(r"^[\w.-]{20,}$", key):
                raise gemini.AIError("key", "That doesn't look like a whole key. Keys are one long line of letters "
                                            "and numbers, usually starting with AIza or AQ.")
            res = gemini.test_key(key)
            s = store.load("settings")
            s.update(api_key=key, model=res["model"], search_ok=res["search_ok"], mode="auto")
            store.save("settings", s)
            return res
        if path == "/api/answers":
            ev = store.load("evidence")
            for q in ev.get("questions", []):
                if q["id"] in d:
                    q["answer"] = str(d[q["id"]]).strip()[:600]
            ev["items"] = [i for i in ev["items"] if i.get("source") != "your answer"]
            for q in ev.get("questions", []):
                if q["answer"]:
                    ev["items"].append({"id": f"E{len(ev['items']) + 1}", "where": "Your answer to: " + q["question"][:80],
                                        "quote": q["answer"], "source": "your answer"})
            ev["confirmed"] = True
            return store.save("evidence", ev)
        if path == "/api/evidence/remove":
            ev = store.load("evidence")
            ev["items"] = [i for i in ev["items"] if i["id"] != d.get("id")]
            return store.save("evidence", ev)
        if path == "/api/start/evidence":
            return pipeline.plan_evidence()
        if path == "/api/start/search":
            return pipeline.plan_search()
        if path == "/api/start/cvs":
            return pipeline.plan_cvs([str(i) for i in d.get("ids", [])])
        if path == "/api/check-links":
            threading.Thread(target=pipeline.check_links, args=(d.get("ids", []),), daemon=True).start()
            return {"ok": True}
        m = re.match(r"^/api/task/([a-f0-9]+)/(answer|retry|skip)$", path)
        if m:
            tid, action = m.groups()
            if action == "answer":
                return {"summary": pipeline.answer(tid, str(d.get("text", "")))}
            if action == "retry":
                manual = store.load("settings").get("mode") == "manual"
                pipeline.update_task(tid, status="waiting" if manual else "queued", error="", attempts=0)
                return {"ok": True}
            pipeline.update_task(tid, status="skipped")
            return {"ok": True}
        m = re.match(r"^/api/stage/([a-z0-9-]+)$", path)
        if m:
            st = store.load("stages")
            cur = st.get(m.group(1), {})
            if "stage" in d and d["stage"] in STAGES:
                cur["stage"] = d["stage"]
            if "notes" in d:
                cur["notes"] = str(d["notes"])[:5000]
            if "starred" in d:
                cur["starred"] = bool(d["starred"])
            cur["updated"] = pipeline.now().isoformat()
            st[m.group(1)] = cur
            return store.save("stages", st)
        m = re.match(r"^/api/role/([a-z0-9-]+)/hide$", path)
        if m:
            bank = store.load("roles")
            for r in bank["roles"]:
                if r["id"] == m.group(1):
                    r["hidden"] = bool(d.get("hidden", True))
            return store.save("roles", bank)
        raise KeyError(path)


def serve(port):
    os.makedirs(store.DATA, exist_ok=True)
    httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    httpd.daemon_threads = True
    if not WORKER.is_alive():
        WORKER.start()
    return httpd
