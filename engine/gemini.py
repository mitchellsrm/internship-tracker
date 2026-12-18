"""Talk to Google's Gemini API with the person's own free key.

Only two kinds of call are made: list the models the key can use, and send a
prompt. The key stays in my-data/settings.json on this computer and goes only
to generativelanguage.googleapis.com.
"""
import datetime as dt
import json
import os
import re

from . import net

BASE = os.environ.get("IT_GEMINI_BASE", "https://generativelanguage.googleapis.com/v1beta")  # tests point this at a fake
# best first; the newest "flash" model the key offers wins over these
PREFERRED = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"]


class AIError(Exception):
    """kind: 'key' (bad key), 'quota' (wait until retry_at), 'search' (no web search),
    'blocked' (safety), 'network', 'other'."""

    def __init__(self, kind, message, retry_at=None):
        super().__init__(message)
        self.kind, self.retry_at = kind, retry_at


def _headers(key):
    return {"x-goog-api-key": key}


def _error(e):
    try:
        err = json.loads(e.body.decode("utf-8", "replace")).get("error", {})
    except Exception:
        err = {}
    msg = err.get("message", "") or f"HTTP {e.status}"
    status = err.get("status", "")
    if e.status in (400, 401, 403) and re.search(r"API key|API_KEY|permission|PERMISSION", msg + status):
        return AIError("key", "Google didn't accept this key. Check you copied all of it, "
                              "or make a new one in Google AI Studio.")
    if e.status == 429:
        retry = 60
        per_day = False
        for d in err.get("details", []):
            if d.get("@type", "").endswith("RetryInfo"):
                m = re.match(r"(\d+(?:\.\d+)?)s", d.get("retryDelay", ""))
                if m:
                    retry = float(m.group(1))
            for v in d.get("violations", []):
                if "PerDay" in v.get("quotaId", "") or "per day" in v.get("quotaId", "").lower():
                    per_day = True
        now = dt.datetime.now(dt.timezone.utc)
        if per_day:
            # Google resets daily allowances at midnight Pacific time (08:00 UTC in winter)
            nxt = now.replace(hour=8, minute=5, second=0, microsecond=0)
            if nxt <= now:
                nxt += dt.timedelta(days=1)
            return AIError("quota", "Today's free allowance is used up. The app carries on "
                                    "by itself when it resets.", nxt.isoformat())
        return AIError("quota", "Google asked the app to slow down for a moment.",
                       (now + dt.timedelta(seconds=retry + 2)).isoformat())
    if e.status == 400 and re.search(r"search|grounding|tool", msg, re.I):
        return AIError("search", "Web search isn't available with this key.")
    if e.status in (500, 502, 503, 504):
        now = dt.datetime.now(dt.timezone.utc)
        return AIError("quota", "Google's service is busy. Trying again shortly.",
                       (now + dt.timedelta(seconds=45)).isoformat())
    return AIError("other", f"Google returned an error: {msg[:300]}")


def list_models(key):
    try:
        _, _, _, body = net.request(f"{BASE}/models?pageSize=200", headers=_headers(key), timeout=30)
    except net.HTTPError as e:
        raise _error(e) from None
    except OSError as e:
        raise AIError("network", f"Couldn't reach Google ({e}). Check your internet connection.") from None
    models = json.loads(body).get("models", [])
    return [m["name"].split("/", 1)[1] for m in models
            if "generateContent" in m.get("supportedGenerationMethods", [])]


def _version(name):
    m = re.match(r"gemini-(\d+(?:\.\d+)?)-flash$", name)
    return float(m.group(1)) if m else -1


def pick_model(names):
    """Newest plain 'flash' model, else a preferred alias, else anything 'flash'."""
    plain = sorted((n for n in names if _version(n) > 0), key=_version, reverse=True)
    for n in PREFERRED[:1] + plain + PREFERRED[1:]:
        if n in names:
            return n
    flash = [n for n in names if "flash" in n and not re.search(r"lite|image|tts|audio|live|embed", n)]
    if flash:
        return sorted(flash)[-1]
    raise AIError("other", "This key has no Gemini model that can write text.")


def generate(key, model, prompt, search=False, timeout=300):
    """Send one prompt. Returns (text, sources) where sources are the pages Google's search used."""
    body = {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2}}
    if search:
        body["tools"] = [{"google_search": {}}]
    try:
        _, _, _, raw = net.request(f"{BASE}/models/{model}:generateContent", method="POST",
                                   data=body, headers=_headers(key), timeout=timeout,
                                   max_bytes=20_000_000)
    except net.HTTPError as e:
        raise _error(e) from None
    except OSError as e:
        raise AIError("network", f"Couldn't reach Google ({e}). Check your internet connection.") from None
    data = json.loads(raw)
    cands = data.get("candidates") or []
    if not cands:
        reason = data.get("promptFeedback", {}).get("blockReason", "no answer")
        raise AIError("blocked", f"Gemini didn't answer ({reason}).")
    parts = cands[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts)
    sources = []
    for ch in cands[0].get("groundingMetadata", {}).get("groundingChunks", []) or []:
        web = ch.get("web") or {}
        if web.get("uri"):
            sources.append({"title": web.get("title", ""), "uri": web["uri"]})
    if not text.strip():
        raise AIError("other", f"Gemini returned an empty answer ({cands[0].get('finishReason', '')}).")
    return text, sources


def test_key(key):
    """Check a key end to end. Returns {model, search_ok, note}."""
    model = pick_model(list_models(key))
    try:
        text, _ = generate(key, model, "Reply with the single word OK.", search=True, timeout=60)
        return {"model": model, "search_ok": True, "note": ""}
    except AIError as e:
        if e.kind in ("search", "quota"):
            generate(key, model, "Reply with the single word OK.", search=False, timeout=60)
            return {"model": model, "search_ok": False,
                    "note": "Your key works, but Google's web search isn't available on it right now. "
                            "The search step will ask you to paste one prompt into the Gemini app instead."}
        raise
