"""Unit tests for the engine. Run: python3 tests/run.py unit"""
import json
import os
import sys
import tempfile
import unittest

os.environ.setdefault("IT_DATA_DIR", tempfile.mkdtemp())
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import cvcheck, jsonfix, pdfcv, redact  # noqa: E402

CV = """Sam Example
sam.example@example.com | +44 7700 900123 | linkedin.com/in/sam-ex | Glasgow G12 8QQ
Education
University of Strathclyde, BEng Electrical and Electronic Engineering, 2024 to 2028
Projects
Line-following robot, team of 4. I wrote the PID controller in C on an STM32 and tuned it to 0.3 m/s.
"""
EV = {"items": [
    {"id": "E1", "quote": "University of Strathclyde, BEng Electrical and Electronic Engineering, 2024 to 2028"},
    {"id": "E2", "quote": "Line-following robot, team of 4. I wrote the PID controller in C on an STM32 and tuned it to 0.3 m/s."}]}


def spec():
    return {"header": {"name": "Sam Example", "contact": ["sam@example.com"], "links": [], "lines": []},
            "sections": [
                {"title": "Projects", "items": [{"type": "entry", "org": "Line-following robot", "right": "", "role": "Team of 4",
                                                 "evidence": ["E2"], "bullets": [
                    {"text": "Wrote the PID controller in C on an STM32 and tuned it to 0.3 m/s in a team of 4", "evidence": ["E2"]},
                    {"text": "Built a Kubernetes cluster serving 10,000 users", "evidence": ["E2"]}]}]},
                {"title": "Skills", "items": [{"type": "line", "label": "Languages", "text": "C, Python", "evidence": ["E2"]}]}]}


class JSONFix(unittest.TestCase):
    def test_fenced_with_trailing_commas(self):
        self.assertEqual(jsonfix.extract('Sure!\n```json\n{"a": [1,2,],}\n```\nthanks'), {"a": [1, 2]})

    def test_smart_quotes_and_list(self):
        self.assertEqual(jsonfix.extract('[{\u201cx\u201d: 1}]'), {"items": [{"x": 1}]})

    def test_no_json(self):
        with self.assertRaises(jsonfix.NotJSON):
            jsonfix.extract("I couldn't find any roles, sorry.")


class Redact(unittest.TestCase):
    def test_guess_and_redact(self):
        g = redact.guess(CV)
        self.assertEqual(g["name"], "Sam Example")
        self.assertEqual(g["email"], "sam.example@example.com")
        text, removed = redact.redact(CV, g["name"], ["Strathclyde"])
        for secret in ("Sam", "sam.example", "7700", "linkedin.com", "G12 8QQ", "Strathclyde"):
            self.assertNotIn(secret, text)
        self.assertIn("[email]", text)
        self.assertIn("STM32", text)


class CVCheck(unittest.TestCase):
    def test_invented_claims_fail_and_are_dropped(self):
        s = spec()
        f = cvcheck.check(s, EV, extra_stop=["Sam", "Example"])
        fails = " ".join(x["msg"] for x in f if x["level"] == "FAIL")
        self.assertIn("Kubernetes", fails)
        self.assertIn("10000", fails.replace(",", ""))
        cvcheck.drop_failing(s, f)
        bullets = [b["text"] for b in s["sections"][0]["items"][0]["bullets"]]
        self.assertEqual(len(bullets), 1)
        self.assertEqual(s["sections"][1]["items"][0]["text"], "C")
        self.assertFalse([x for x in cvcheck.check(s, EV, extra_stop=["Sam", "Example"]) if x["level"] == "FAIL" and x["where"] != "header"])

    def test_em_dash_fails(self):
        s = spec()
        s["sections"][0]["items"][0]["bullets"] = [{"text": "Wrote the PID controller \u2014 in C on an STM32", "evidence": ["E2"]}]
        self.assertTrue(any(x["level"] == "FAIL" for x in cvcheck.check(s, EV)))


class PDF(unittest.TestCase):
    def test_one_page_and_reading_order(self):
        s = spec()
        s["sections"][0]["items"][0]["bullets"] *= 40
        out = os.path.join(tempfile.mkdtemp(), "cv.pdf")
        pages, cut = pdfcv.fit_one_page(s, out)
        self.assertEqual(pages, 1)
        self.assertGreater(len(cut), 0)
        with open(out, "rb") as f:
            data = f.read()
        self.assertTrue(data.startswith(b"%PDF-1.4"))
        self.assertTrue(data.rstrip().endswith(b"%%EOF"))





class SearchCoverage(unittest.TestCase):
    def test_skipped_places_go_back_as_a_new_round(self):
        import tempfile
        from engine import store, pipeline
        old = store.DATA
        store.DATA = tempfile.mkdtemp()
        try:
            store.save("profile", {"study": {"degree": "Business"}, "wants": {"kinds": ["Consulting"]},
                                   "places": {"home": "Edinburgh", "commute": ["Glasgow"], "move": ["London"]},
                                   "rights": {"work_rights": ["United Kingdom"]}})
            pipeline.plan_search()
            t = pipeline.tasks()[0]
            self.assertIn("Edinburgh, Glasgow, London", t["prompt"])
            ans = json.dumps({"roles": [], "coverage": [{"place": "Edinburgh", "employers_checked": list("ABCDE")},
                                                       {"place": "London", "employers_checked": list("ABCDEF")}]})
            pipeline.apply_answer(t, ans)
            follow = [x for x in pipeline.tasks() if x["title"].startswith("Search again")]
            self.assertEqual(len(follow), 1)
            self.assertEqual(follow[0]["meta"]["places"], ["Glasgow"])
            self.assertIn("places the last round skipped", follow[0]["prompt"])
        finally:
            store.DATA = old


if __name__ == "__main__":
    unittest.main()
