"""Run the tests.

    python3 tests/run.py          unit tests, then the browser test if Node and Playwright are installed
    python3 tests/run.py unit     unit tests only
    python3 tests/run.py e2e      browser test only (starts a fake Gemini and a throwaway copy of the app)

The browser test never touches your my-data folder or the real Gemini.
"""
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait(url, headers=None, secs=10):
    end = time.time() + secs
    while time.time() < end:
        try:
            urllib.request.urlopen(urllib.request.Request(url, headers=headers or {}), timeout=1)
            return True
        except Exception:
            time.sleep(0.2)
    return False


def unit():
    suite = unittest.defaultTestLoader.discover(HERE, pattern="test_*.py")
    return unittest.TextTestRunner(verbosity=1).run(suite).wasSuccessful()


def e2e():
    if not shutil.which("node"):
        print("Skipping the browser test: Node isn't installed.")
        return True
    data = tempfile.mkdtemp(prefix="it-e2e-")
    mport, aport = free_port(), free_port()
    env = dict(os.environ, IT_DATA_DIR=data, IT_GEMINI_BASE=f"http://127.0.0.1:{mport}/v1beta")
    subprocess.run([sys.executable, os.path.join(HERE, "make_sample_cv.py")], check=True, stdout=subprocess.DEVNULL)
    procs = [subprocess.Popen([sys.executable, os.path.join(HERE, "mock_gemini.py"), str(mport)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),
             subprocess.Popen([sys.executable, os.path.join(ROOT, "start.py"), "--no-browser", "--port", str(aport)], env=env,
                              stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)]
    try:
        if not wait(f"http://127.0.0.1:{aport}/api/ping", {"X-Tracker": "1"}):
            print("The app didn't start:", procs[1].stderr.read() if procs[1].poll() is not None else "timed out")
            return False
        env2 = dict(os.environ, APP=f"http://127.0.0.1:{aport}", OUT=os.environ.get("OUT", os.path.join(HERE, "out")))
        return subprocess.run(["node", os.path.join(HERE, "e2e.js")], env=env2).returncode == 0
    finally:
        for p in procs:
            p.terminate()
        shutil.rmtree(data, ignore_errors=True)


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    good = True
    if which in ("all", "unit"):
        good = unit() and good
    if which in ("all", "e2e"):
        good = e2e() and good
    sys.exit(0 if good else 1)
