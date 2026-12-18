"""Pull one JSON value out of an AI reply, forgiving the usual slips.

AI chats wrap JSON in prose, code fences, smart quotes and trailing commas.
We repair those, and nothing else: anything we cannot read is reported in
plain words so the person (or the app) can ask again.
"""
import json
import re


class NotJSON(ValueError):
    pass


def _candidates(text):
    # fenced blocks first, longest first
    fences = re.findall(r"```(?:json|JSON)?\s*\n?(.*?)```", text, re.S)
    for block in sorted(fences, key=len, reverse=True):
        yield block
    # then the widest {...} or [...] span, whichever opens first
    spans = []
    for open_, close in (("{", "}"), ("[", "]")):
        a, b = text.find(open_), text.rfind(close)
        if a != -1 and b > a:
            spans.append((a, text[a:b + 1]))
    for _, span in sorted(spans):
        yield span
    yield text


def _repair(s):
    s = s.strip().lstrip("\ufeff")
    s = s.replace("\u201c", '"').replace("\u201d", '"')
    s = re.sub(r",\s*([}\]])", r"\1", s)            # trailing commas
    s = re.sub(r"(?m)^\s*//.*$", "", s)               # line comments
    return s


def extract(text, want=dict):
    """Return the first JSON value of type `want` (dict or list) found in text."""
    if not isinstance(text, str) or not text.strip():
        raise NotJSON("The answer was empty.")
    last = None
    for cand in _candidates(text):
        for attempt in (cand, _repair(cand)):
            try:
                val = json.loads(attempt)
            except json.JSONDecodeError as e:
                last = e
                continue
            if want is dict and isinstance(val, list):
                val = {"items": val}
            if isinstance(val, want):
                return val
    where = f" (near character {last.pos})" if last else ""
    raise NotJSON("The answer didn't contain readable data" + where +
                  ". Ask the AI to reply with only the JSON block.")
