#!/usr/bin/env python3
"""Figma-only proxy that exposes the public health endpoint at GET /."""

from __future__ import annotations

import http.client
import os
import signal
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


BACKEND_HOST = "127.0.0.1"
BACKEND_PORT = int(os.environ.get("FIGMA_BACKEND_PORT", "18080"))
PUBLIC_PORT = int(os.environ["PORT"])
HOP_BY_HOP_HEADERS = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
}


class ProxyHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _proxy(self) -> None:
        target = "/actuator/health" if self.command == "GET" and self.path == "/" else self.path
        content_length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(content_length) if content_length else None
        headers = {
            key: value
            for key, value in self.headers.items()
            if key.lower() not in HOP_BY_HOP_HEADERS and key.lower() != "host"
        }

        connection = http.client.HTTPConnection(BACKEND_HOST, BACKEND_PORT, timeout=30)
        try:
            connection.request(self.command, target, body=body, headers=headers)
            response = connection.getresponse()
            payload = response.read()
            self.send_response(response.status)
            for key, value in response.getheaders():
                if key.lower() not in HOP_BY_HOP_HEADERS and key.lower() != "content-length":
                    self.send_header(key, value)
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        except OSError:
            payload = b'{"status":"STARTING"}'
            self.send_response(503)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        finally:
            connection.close()

    do_DELETE = _proxy
    do_GET = _proxy
    do_PATCH = _proxy
    do_POST = _proxy
    do_PUT = _proxy

    def log_message(self, format_string: str, *args: object) -> None:
        sys.stderr.write(f"figma-dev-proxy: {format_string % args}\n")


def main() -> None:
    backend = subprocess.Popen(
        [
            "mvn",
            "--settings",
            ".figma/make/maven-settings.xml",
            "-f",
            "yomira-backend/pom.xml",
            "spring-boot:run",
            f"-Dspring-boot.run.arguments=--server.port={BACKEND_PORT}",
        ]
    )
    server = ThreadingHTTPServer(("0.0.0.0", PUBLIC_PORT), ProxyHandler)

    def stop(_signal: int, _frame: object) -> None:
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)

    watcher = threading.Thread(
        target=lambda: (backend.wait(), server.shutdown()),
        daemon=True,
    )
    watcher.start()

    try:
        server.serve_forever()
    finally:
        if backend.poll() is None:
            backend.terminate()
            try:
                backend.wait(timeout=10)
            except subprocess.TimeoutExpired:
                backend.kill()
                backend.wait()

    raise SystemExit(backend.returncode or 0)


if __name__ == "__main__":
    main()
