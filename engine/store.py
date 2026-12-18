"""Everything the app keeps lives in my-data/, next to start.py, as plain JSON.

Nothing here is ever sent anywhere. Writes are atomic so a crash or a closed
laptop never leaves a half-written file.
"""
import json
import os
import tempfile
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.environ.get("IT_DATA_DIR") or os.path.join(ROOT, "my-data")
LOCK = threading.RLock()

DEFAULTS = {
    "profile": {},
    "private": {},
    "settings": {"mode": "auto", "api_key": "", "model": "", "search_ok": None},
    "evidence": {"items": [], "questions": []},
    "roles": {"meta": {}, "roles": []},
    "stages": {},
    "tasks": {"tasks": []},
    "cvs": {},
}


def path(name):
    return os.path.join(DATA, name)


def load(name):
    p = path(name + ".json")
    with LOCK:
        try:
            with open(p, encoding="utf-8") as f:
                return json.load(f)
        except FileNotFoundError:
            return json.loads(json.dumps(DEFAULTS.get(name, {})))
        except json.JSONDecodeError:
            # keep the damaged file for the user, start clean
            os.replace(p, p + ".damaged")
            return json.loads(json.dumps(DEFAULTS.get(name, {})))


def save(name, value):
    os.makedirs(DATA, exist_ok=True)
    p = path(name + ".json")
    with LOCK:
        fd, tmp = tempfile.mkstemp(dir=DATA, prefix="." + name, suffix=".tmp")
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(value, f, indent=1, ensure_ascii=False)
        os.replace(tmp, p)
    return value


def read_text(name, default=""):
    try:
        with open(path(name), encoding="utf-8") as f:
            return f.read()
    except FileNotFoundError:
        return default


def write_text(name, text):
    os.makedirs(DATA, exist_ok=True)
    with LOCK:
        with open(path(name), "w", encoding="utf-8") as f:
            f.write(text)


def cv_dir():
    d = os.path.join(DATA, "cvs")
    os.makedirs(d, exist_ok=True)
    return d
