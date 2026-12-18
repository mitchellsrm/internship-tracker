"""Write tests/fixtures/sample-cv.pdf: a made-up student's CV for the end-to-end test."""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from engine import pdfcv  # noqa: E402

SPEC = {
    "header": {"name": "Alex Morgan", "contact": ["alex.morgan@example.com", "07700 900123", "Glasgow G12 8QQ"],
               "links": [{"text": "github.com/alexmorgan-demo", "url": "https://github.com/alexmorgan-demo"}]},
    "sections": [
        {"title": "Education", "items": [
            {"type": "entry", "org": "University of Glasgow", "right": "Glasgow, 2024 to 2028",
             "role": "BEng Electronic and Software Engineering", "bullets": [
                 {"text": "Third year courses in embedded systems, signals and control theory"}]}]},
        {"title": "Projects", "items": [
            {"type": "entry", "org": "Line-following robot", "right": "2026", "role": "Team project", "bullets": [
                {"text": "Designed the motor driver board in KiCad for a team of 4 students"},
                {"text": "Wrote the PID controller in C on an STM32 in a team of 4"},
                {"text": "Placed second of 18 teams in the department robot race"}]},
            {"type": "entry", "org": "Home energy monitor", "right": "2025", "role": "Personal project", "bullets": [
                {"text": "Built a Raspberry Pi logger in Python that reads a smart meter every minute"}]}]},
        {"title": "Experience", "items": [
            {"type": "entry", "org": "Tesco", "right": "Glasgow, 2023 to 2025", "role": "Customer assistant", "bullets": [
                {"text": "Trained six new starters on the tills and stock system"}]}]},
        {"title": "Skills", "items": [{"type": "line", "label": "Technical", "text": "C, Python, KiCad, MATLAB, Git"}]},
    ],
}

if __name__ == "__main__":
    out = os.path.join(ROOT, "tests", "fixtures", "sample-cv.pdf")
    print(pdfcv.render(SPEC, out), "page(s) ->", out)
