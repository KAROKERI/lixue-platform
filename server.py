# -*- coding: utf-8 -*-
"""勵學基金繳交與審核平台｜本機示範伺服器（只用標準函式庫，與總控完全分開）

python server.py            → http://127.0.0.1:8785/        學生端
                               http://127.0.0.1:8785/teacher/ 老師端
只提供白名單內的靜態檔，不寫任何記錄檔、不設 Cookie。
"""
import argparse
import os
import sys
import email.utils
import gzip
import threading
import mimetypes
import webbrowser
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
ALLOWED = {".html", ".css", ".js", ".svg", ".png", ".jpg", ".webp", ".ico", ".woff2"}
DOCS_ONLY = {".yaml", ".sql"}          # 工程師文件（OpenAPI、資料表）只允許放在 docs/ 底下
mimetypes.add_type("text/plain; charset=utf-8", ".yaml")
mimetypes.add_type("text/plain; charset=utf-8", ".sql")
GZIP_TYPES = {".html", ".css", ".js", ".svg", ".yaml", ".sql"}   # 文字檔壓縮後約剩 1/4，手機網路差很多
_GZ = {}                               # 路徑 → (修改時間, 壓縮後內容)
_GZ_LOCK = threading.Lock()
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def log_message(self, *a):          # 不寫記錄
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def _target(self):
        path = unquote(urlsplit(self.path).path)
        if path in ("/teacher", "/teacher/"):
            path = "/teacher/index.html"
        if path in ("/docs", "/docs/"):
            path = "/docs/index.html"
        if path.endswith("/"):
            path += "index.html"
        if any(c in path for c in "\\:\0"):   # 反斜線在 Windows 會變成網路路徑（\\\\主機\\分享），還沒檢查範圍就先連出去
            return None
        try:
            p = (ROOT / path.lstrip("/")).resolve()
        except (OSError, ValueError):
            return None
        if ROOT not in p.parents:
            return None
        rel = p.relative_to(ROOT).parts
        ok = p.suffix.lower() in ALLOWED or (p.suffix.lower() in DOCS_ONLY and rel[0] == "docs")
        if not ok or any(part.startswith(".") or part == "_tests" for part in p.relative_to(ROOT).parts):
            return None
        return p if p.is_file() else None

    def do_GET(self):
        bare = urlsplit(self.path).path
        if bare in ("/teacher", "/docs"):
            self.send_response(HTTPStatus.MOVED_PERMANENTLY)
            self.send_header("Location", bare.lstrip("/") + "/")   # 相對路徑：掛在 /lixue/ 子路徑底下也導得對
            self.end_headers()
            return
        p = self._target()
        if not p:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        if p.suffix.lower() in GZIP_TYPES and "gzip" in self.headers.get("Accept-Encoding", ""):
            self._send_gzip(p)
            return
        self.path = "/" + p.relative_to(ROOT).as_posix()
        super().do_GET()

    def _send_gzip(self, p):
        st = p.stat()
        mtime = int(st.st_mtime)
        ims = self.headers.get("If-Modified-Since")
        if ims:
            try:
                if int(email.utils.parsedate_to_datetime(ims).timestamp()) >= mtime:
                    self.send_response(HTTPStatus.NOT_MODIFIED)
                    self.send_header("Vary", "Accept-Encoding")
                    self.end_headers()
                    return
            except (TypeError, ValueError, OverflowError):
                pass
        with _GZ_LOCK:
            hit = _GZ.get(p)
            if not hit or hit[0] != st.st_mtime_ns:
                hit = (st.st_mtime_ns, gzip.compress(p.read_bytes(), compresslevel=6, mtime=0))
                _GZ[p] = hit
        body = hit[1]
        ctype = self.guess_type(str(p))
        if ctype.startswith(("text/", "application/javascript")) and "charset" not in ctype:
            ctype += "; charset=utf-8"
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Encoding", "gzip")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Last-Modified", email.utils.formatdate(mtime, usegmt=True))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_HEAD(self):
        self.do_GET()


class Server(ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"   # Windows 開著這個選項，兩支程式可以同時佔用同一個埠，瀏覽器會連到別人那邊


def main():
    ap = argparse.ArgumentParser(description="勵學基金示範站")
    ap.add_argument("--port", type=int, default=8785)
    ap.add_argument("--open", action="store_true", help="啟動後開瀏覽器")
    a = ap.parse_args()
    try:
        srv = Server(("127.0.0.1", a.port), Handler)
    except OSError:
        sys.exit(f"埠 {a.port} 已經有程式在用，請改用 --port 指定別的號碼")
    print(f"學生端 http://127.0.0.1:{a.port}/   老師端 http://127.0.0.1:{a.port}/teacher/", flush=True)
    if a.open:
        webbrowser.open(f"http://127.0.0.1:{a.port}/")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
