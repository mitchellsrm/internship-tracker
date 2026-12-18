#!/usr/bin/env python3
"""A fake Gemini API and a few fake job pages, for testing without a key.

    python3 tests/mock_gemini.py 8765
Then start the app with IT_GEMINI_BASE=http://127.0.0.1:8765/v1beta
"""
import json
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
STATE = {"calls": 0, "throttle": "--throttle" in sys.argv}
J = lambda o: "```json\n" + json.dumps(o, indent=1) + "\n```"


def roles_for(family):
    base = f"http://127.0.0.1:{PORT}/jobs/"
    tag = re.sub(r"[^a-z]+", "-", family.lower()).strip("-")
    return {"roles": [
        {"company": "Volt Dynamics", "title": f"{family} Summer Intern", "city": "Glasgow", "country": "United Kingdom",
         "place": "Glasgow", "remote": False, "status": "open", "deadline": "2027-01-10", "deadline_note": "",
         "link": base + f"volt-{tag}", "link_kind": "apply", "source": "Volt Dynamics careers", "pay": "\u00a323,000 pro rata",
         "reqs": ["Studying Electrical or Electronic Engineering", "C or C++", "Teamwork"], "elig": "", "fit": 5,
         "why": "Your line-following robot used C on an STM32, which matches their embedded work."},
        {"company": "Northern Grid", "title": f"{family} Placement", "city": "Edinburgh", "country": "United Kingdom",
         "place": "Edinburgh", "remote": False, "status": "rolling", "deadline": "", "deadline_note": "Rolling: apply early",
         "link": base + "dead-" + tag, "link_kind": "listing", "source": "Gradcracker", "pay": "Not stated",
         "reqs": ["Power systems interest"], "elig": "", "fit": 3, "why": "Your degree covers power."},
        {"company": "Brightwave Labs", "title": f"{family} Intern", "city": "Munich", "country": "Germany",
         "place": "", "remote": False, "status": "soon", "deadline": "", "deadline_note": "Opened in October last year",
         "link": base + f"bright-{tag}", "link_kind": "programme", "source": "Employer site", "pay": "Not stated",
         "reqs": ["English"], "elig": "Takes international students", "fit": 4, "why": "Matches your robotics project."},
    ], "checked": 9, "dropped": 6, "dropped_why": "Closed or needed a visa."}


def answer(prompt):
    if "evidence bank: the facts" in prompt:
        cv = prompt.split("## CV text", 1)[1]
        lines = [l.strip() for l in cv.splitlines() if len(l.strip()) > 25 and "[" not in l]
        return J({"items": [{"id": f"E{i+1}", "where": "CV", "quote": l} for i, l in enumerate(lines)] +
                  [{"id": "E99", "where": "CV", "quote": "Won the Nobel Prize in Physics"}],
                  "questions": [{"id": "Q1", "about": "E3", "question": "How fast did the robot finish the course?", "example": "In 41 seconds"},
                                {"id": "Q2", "about": "E2", "question": "Which tools did you use for circuit design?", "example": "KiCad"}]})
    if "search round" in prompt:
        fam = re.search(r"\*\*(.+?)\*\* roles only", prompt).group(1)
        out = roles_for(fam)
        m = re.search(r"even when you find nothing there: (.+?)\. For each one", prompt)
        places = m.group(1).split(", ") if m else []
        # leave the last place thin on the first pass so the follow-up round is exercised
        out["coverage"] = [{"place": p, "employers_checked": ["A", "B", "C", "D", "E"] if (i < len(places) - 1 or "follow-up" in prompt) else ["A"], "found": 1}
                           for i, p in enumerate(places)]
        return "Here you go!\n" + J(out) + "\nChecked 9, dropped 6."
    if "failed an automatic check" in prompt:
        ids = re.findall(r'"id": "([a-z0-9-]+)"', prompt)
        return J({"fixes": [{"id": i, "link": f"http://127.0.0.1:{PORT}/jobs/fixed-{i}", "link_kind": "apply"} for i in ids]})
    if "one-page CVs" in prompt:
        ids = re.findall(r'"role_id": "([a-z0-9-]+)"', prompt)
        ev = json.loads(re.search(r"## The student's evidence bank\s*```json\s*(.*?)```", prompt, re.S).group(1))
        q = {e["id"]: e["quote"] for e in ev}
        cite = lambda word: [next((i for i, t in q.items() if word in t), "E1")]  # noqa: E731
        fix = "Fix these problems" in prompt
        out = []
        for rid in ids:
            bullets = [{"text": "Wrote the PID controller in C on an STM32 in a team of 4", "evidence": cite("PID")}]
            if not fix:
                bullets.append({"text": "Led a team of 40 engineers at Google", "evidence": cite("PID")})
            out.append({"role_id": rid, "headline": "Electronic and Software Engineering student",
                        "sections": [{"title": "Education", "items": [{"type": "entry", "org": "University of Glasgow", "right": "2024 to 2028",
                                      "role": "BEng Electronic and Software Engineering", "evidence": cite("University") + cite("BEng"), "bullets": []}]},
                                     {"title": "Projects", "items": [{"type": "entry", "org": "Line-following robot", "right": "2026", "role": "Team project",
                                      "evidence": cite("Line-following") + cite("PID"), "bullets": bullets}]},
                                     {"title": "Skills", "items": [{"type": "line", "label": "Languages", "text": "C, Python", "evidence": cite("PID") + cite("Python")}]}]})
        return J({"cvs": out})
    if "cover letter draft" in prompt:
        ids = re.findall(r'"role_id": "([a-z0-9-]+)"', prompt)
        return J({"roles": [{"role_id": i, "gaps": [{"req": "C or C++", "status": "met", "note": "E3 shows C on an STM32."},
                                                    {"req": "Teamwork", "status": "partial", "note": "Team of 4 robot project; add a second example."}],
                             "letter": "Dear hiring team,\n\nI am applying for your summer internship...\n\n[One or two lines on why the company in particular]\n\n[your name]"} for i in ids]})
    if "single word OK" in prompt:
        return "OK"
    return "I can't help with that."


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, obj, ctype="application/json"):
        b = obj if isinstance(obj, bytes) else json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path.startswith("/v1beta/models"):
            if self.headers.get("x-goog-api-key") == "AIzaBADKEYBADKEYBADKEYBADKEY":
                return self.send(400, {"error": {"code": 400, "message": "API key not valid. Please pass a valid API key.", "status": "INVALID_ARGUMENT"}})
            return self.send(200, {"models": [{"name": "models/gemini-2.0-flash", "supportedGenerationMethods": ["generateContent"]},
                                              {"name": "models/gemini-3.0-flash", "supportedGenerationMethods": ["generateContent"]},
                                              {"name": "models/text-embedding-004", "supportedGenerationMethods": ["embedContent"]}]})
        if self.path.startswith("/jobs/dead"):
            return self.send(404, b"<h1>Not found</h1>", "text/html")
        if self.path.startswith("/jobs/"):
            name = self.path.split("/")[-1]
            company = "Volt Dynamics" if "volt" in name else "Brightwave Labs" if "bright" in name else "Northern Grid"
            return self.send(200, f"<html><body><h1>{company}</h1><p>Summer intern. Apply now.</p></body></html>".encode(), "text/html")
        self.send(404, {})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(n) or b"{}")
        STATE["calls"] += 1
        if STATE["throttle"] and STATE["calls"] == 2:
            return self.send(429, {"error": {"code": 429, "message": "Resource exhausted", "status": "RESOURCE_EXHAUSTED",
                                             "details": [{"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "1s"}]}})
        prompt = body["contents"][0]["parts"][0]["text"]
        text = answer(prompt)
        self.send(200, {"candidates": [{"content": {"parts": [{"text": text}]}, "finishReason": "STOP",
                                        "groundingMetadata": {"groundingChunks": [{"web": {"uri": "https://example.org", "title": "example"}}]} if body.get("tools") else {}}]})


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
