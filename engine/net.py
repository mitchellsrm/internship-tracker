"""HTTPS requests with the standard library only.

Python from python.org on a Mac ships without trusted certificates until its
"Install Certificates" script is run, so every HTTPS call fails. When that
happens we export the Mac's own trusted root certificates once (with the
built-in `security` tool) and use them instead. Nothing is downloaded.
"""
import json
import os
import platform
import ssl
import subprocess
import urllib.error
import urllib.request

from . import store

USER_AGENT = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
_ctx = None


def _mac_roots():
    pem = os.path.join(store.DATA, ".mac-roots.pem")
    if not os.path.exists(pem):
        out = subprocess.run(
            ["security", "find-certificate", "-a", "-p",
             "/System/Library/Keychains/SystemRootCertificates.keychain"],
            capture_output=True, text=True, timeout=30)
        if out.returncode or "BEGIN CERTIFICATE" not in out.stdout:
            return None
        os.makedirs(store.DATA, exist_ok=True)
        with open(pem, "w") as f:
            f.write(out.stdout)
    return pem


def context(force_mac=False):
    global _ctx
    if _ctx is None or force_mac:
        ctx = ssl.create_default_context()
        if force_mac and platform.system() == "Darwin":
            pem = _mac_roots()
            if pem:
                ctx = ssl.create_default_context(cafile=pem)
        _ctx = ctx
    return _ctx


class HTTPError(Exception):
    def __init__(self, status, body, url):
        super().__init__(f"HTTP {status} from {url}")
        self.status, self.body, self.url = status, body, url


def request(url, method="GET", data=None, headers=None, timeout=60, max_bytes=3_000_000):
    """Return (status, final_url, headers, body_bytes). Raises HTTPError for 4xx/5xx."""
    hdrs = {"User-Agent": USER_AGENT, "Accept-Language": "en-GB,en;q=0.9"}
    hdrs.update(headers or {})
    body = None
    if data is not None:
        body = json.dumps(data).encode() if not isinstance(data, bytes) else data
        hdrs.setdefault("Content-Type", "application/json")
    for attempt in (0, 1):
        req = urllib.request.Request(url, data=body, method=method, headers=hdrs)
        try:
            with urllib.request.urlopen(req, timeout=timeout, context=context(force_mac=attempt == 1)) as r:
                return r.status, r.geturl(), dict(r.headers), r.read(max_bytes)
        except urllib.error.HTTPError as e:
            raise HTTPError(e.code, e.read(max_bytes), url) from None
        except urllib.error.URLError as e:
            if attempt == 0 and isinstance(e.reason, ssl.SSLCertVerificationError) \
                    and platform.system() == "Darwin":
                continue
            raise
