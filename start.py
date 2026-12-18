#!/usr/bin/env python3
"""Start Internship Tracker.

    python3 start.py          (Mac and Linux)
    py start.py               (Windows)

It opens http://localhost:8000 in your browser. Keep this window open while
you use the app; close it (or press Ctrl+C) to stop. Your data stays in the
my-data folder next to this file.
"""
import json
import os
import socket
import sys
import threading
import urllib.request
import webbrowser

if sys.version_info < (3, 9):
    sys.exit("Internship Tracker needs Python 3.9 or newer. You have " + sys.version.split()[0] +
             ". Install the latest from https://www.python.org/downloads/ and try again.")

from engine import server  # noqa: E402


ROOT = os.path.dirname(os.path.abspath(__file__))


def make_launcher():
    """Leave a double-click starter next to this file, so next time needs no Terminal typing.

    Made here rather than shipped in the download, because files unzipped from the web lose the
    permission a Mac needs to run them."""
    try:
        if sys.platform == "darwin":
            path = os.path.join(ROOT, "Start Internship Tracker.command")
            body = '#!/bin/bash\ncd "$(dirname "$0")"\npython3 start.py\n'
        elif os.name == "nt":
            path = os.path.join(ROOT, "Start Internship Tracker.bat")
            body = ('@echo off\r\ncd /d "%~dp0"\r\nwhere py >nul 2>nul\r\n'
                    'if %errorlevel%==0 (py start.py) else (python start.py)\r\npause\r\n')
        else:
            return
        if not os.path.exists(path):
            with open(path, "w", newline="") as f:
                f.write(body)
            os.chmod(path, 0o755)
    except OSError:
        pass


def already_running(port):
    """True if this app is already answering on the port (so a second copy doesn't start)."""
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{port}/api/ping", headers={"X-Tracker": "1"})
        with urllib.request.urlopen(req, timeout=1) as r:
            return json.load(r).get("app") == "internship-tracker"
    except Exception:
        return False


def free_port(start=8000):
    for port in range(start, start + 20):
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", port))
                return port, False
            except OSError:
                if already_running(port):
                    return port, True
    sys.exit("Couldn't find a free port between 8000 and 8019. Close other local servers and try again.")


def main():
    args = sys.argv[1:]
    port, running = free_port(int(args[args.index("--port") + 1]) if "--port" in args else 8000)
    if running:
        url = f"http://localhost:{port}"
        print(f"\n  Internship Tracker is already running in another window. Opening {url}\n")
        if "--no-browser" not in args:
            webbrowser.open(url)
        return
    httpd = server.serve(port)
    make_launcher()
    url = f"http://localhost:{port}"
    print("\n  Internship Tracker is running.\n")
    print(f"  Open {url} in your browser if it didn't open by itself.")
    print("  Keep this window open while you use it. Press Ctrl+C (or close the window) to stop.\n")
    if "--no-browser" not in args:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  Stopped. Your data is saved in the my-data folder.\n")


if __name__ == "__main__":
    main()
