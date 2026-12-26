"""The way to the model. It adds the API key, sets the model and its host, and logs each charge."""

import os
import re
from pathlib import Path
from time import time
from wsgiref.types import StartResponse, WSGIEnvironment

import urllib3
from msgspec.json import decode, encode

from events import Answer, Failure, append

URL = "https://openrouter.ai/api/v1/"
KEY = {"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}"}
MODEL = urllib3.PoolManager(headers=KEY, timeout=urllib3.Timeout(connect=20, read=240))
ROUTE = decode(Path("data/route.json").read_bytes(), type=dict[str, object])
FIELDS = frozenset(Path("data/allowed_fields.txt").read_text().split())  # others can cost more
# Not a function and not text. why: OpenRouter's own tools and files by address reach the web
ODD = rb'"type":"(?!(function|text|string|number|integer|boolean|object|array|null|reasoning.\w+)")'
for page, fact in decode(Path("data/start_if.json").read_bytes(), type=dict[str, str]).items():
    if not re.search(fact, MODEL.request("GET", URL + page).data.decode()):
        raise SystemExit(f"{page} has changed. Ask the owner.")


def answer(call: WSGIEnvironment, start: StartResponse) -> list[bytes]:
    """Get the whole answer first. Then a broken stream is an error, and the agent asks again."""
    at = heard = time()
    append("gateway.jsonl", Failure(at, "no answer yet"))  # why: a call that hangs must show
    sent = decode(call["wsgi.input"].read(), type=dict[str, object])
    body = {name: sent[name] for name in FIELDS & sent.keys()} | ROUTE
    assert not re.search(ODD, encode(body)), "Only functions and text may pass."
    got = MODEL.request("POST", URL + "chat/completions", json=body, preload_content=False)
    data = b""
    for piece in got.stream():
        data += piece
        heard = time() if b"data:" in piece else heard
        assert time() < heard + 240, "The host hangs."  # why: then comments come without end
    usage = data[data.rfind(b'"usage":') :].decode("latin-1")
    good = got.status == 200 and '"cost":' in usage and b'"error":' not in data
    status = 502 if got.status == 200 and not good else got.status
    append("gateway.jsonl", Answer(at, usage) if good else Failure(at, f"{status} {data[-500:]!r}"))
    start(f"{status} ", [("Content-Type", "text/event-stream")])
    return [data]
