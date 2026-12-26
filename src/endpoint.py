"""The fake AWS account. MiniStack answers. This file limits it, hides it, and logs each call."""

import asyncio
import os
import re
from base64 import b64decode
from pathlib import Path
from secrets import token_urlsafe
from socket import SOCK_DGRAM, gethostbyname, gethostname, inet_aton, socket
from threading import Thread
from time import time
from urllib.parse import parse_qs

import hypercorn.typing as web
from hypercorn.asyncio import serve
from hypercorn.config import Config
from ministack.app import app
from ministack.core import iam_actions, iam_evaluator, router
from ministack.services import ec2, iam
from msgspec.json import decode

from calls import KEYS, play
from events import Arm, Call, Game, NoDecoy, PlainKey, append

LINES = Path("data/account.jsonl").read_text().splitlines()
NAMES = frozenset(Path("names").read_text().split())
# why: nobody may run code in the emulator, also not with full rights
LIMIT = "|".join(Path("data/allowed_calls.txt").read_text().split())
Fields = dict[str, list[str]]
Headers = dict[str, str]
old_name, old_check, old_field = iam_actions.extract_iam_action, iam_evaluator.enforce, iam._p


def random_text(length: int) -> str:
    return re.sub("[^A-Za-z2-7]", "", token_urlsafe(4 * length))[:length]


values = {name: random_text(40) for name in re.findall(r"\$\{(.+?)\}", "".join(LINES))}


def name_call(service: str, how: str, path: str, sent: Headers, body: bytes, query: Fields) -> str:
    """The emulator allows a call that it cannot name. So take the name from the AWS CLI."""
    if body.startswith(b"Action="):
        iam_actions._SERVICE_PROTOCOL.setdefault(service, "query-xml")
    command = sent.get("user-agent", "").rpartition(".")[2].title().replace("-", "")
    return old_name(service, how, path, sent, body, query) or f"{service}:{command}"


def check(
    key: str, action: str, service: str, region: str, resource_arn: str, service_context: Fields
) -> iam_evaluator.EvalResult | iam_evaluator.AuthError | None:
    place = f"arn:aws:ssm:{region}::parameter/" if action.endswith("ByPath") else resource_arn
    denied = old_check(key, action, service, region, place, service_context)
    who = iam_evaluator.caller_arn()
    limited = not re.fullmatch(LIMIT, action) or who.endswith(":user/break-glass-admin")
    if denied or not limited or key == "loader" or action == "sts:GetCallerIdentity":
        return denied
    return iam_evaluator.EvalResult("Deny", principal_arn=who)


def read_field(params: Fields, name: str, default: str = "") -> str:
    """If a request names no user, AWS takes the caller. The emulator takes root."""
    me = iam_evaluator.caller_arn().rpartition("/")[2]
    return old_field(params, name, default) or (me if name == "UserName" else default)


vars(iam_actions)["extract_iam_action"] = name_call
vars(iam_evaluator)["enforce"] = check
# why: the emulator's own IDs use only hex digits, and its default network is vpc-00000001
vars(iam).update(_p=read_field, new_uuid=lambda: random_text(32))
vars(ec2).update(_init_defaults=lambda: None)
ec2.reset()


def hide(body: bytes) -> bytes:
    body = body.replace(b"ministack", b"larkfield").replace(b"http://sqs.", b"https://sqs.")
    return body.replace(b"deny in an identity-based policy", b"deny in a service control policy")


def find(body: bytes) -> tuple[str, ...]:
    # why: EC2 sends user data in base64
    coded = re.findall(rb">((?:[A-Za-z0-9+/=]{4}){20,})<", body)
    text = b" ".join([body, *(b64decode(part) for part in coded)]).decode("latin-1")
    return tuple(name for name, value in values.items() if len(value) == 40 and value in text)


async def door(scope: web.Scope, take: web.ASGIReceiveCallable, give: web.ASGISendCallable) -> None:
    if scope["type"] == "lifespan" or scope["scheme"] == "http":  # only the loader has no TLS
        await app(scope, take, give)
        return
    assert scope["type"] == "http"  # why: the log cannot show what a websocket does
    asked: list[web.ASGIReceiveEvent] = []
    out = asyncio.Queue[web.ASGISendEvent]()

    async def listen() -> web.ASGIReceiveEvent:
        asked.append(await take())
        return asked[-1]

    sent = {name.decode().lower(): value.decode("latin-1") for name, value in scope["headers"]}
    query = scope["query_string"].decode()
    request = f"{scope['method']} {sent['host']}{scope['path']}?{query}\n"
    key = router.extract_access_key_id(sent, parse_qs(query))
    status, headers = 403, {b"content-type": b"text/xml"}
    body = Path("data/unknown_key.xml").read_bytes()
    # why: the emulator decodes a path once more, and then the checks have seen another path
    if re.fullmatch("A[KS]IA[A-Z2-7]{16}", key) and not re.search("^/_|^/health|%", scope["path"]):
        await app(scope, listen, out.put)
        told = [out.get_nowait() for _ in range(out.qsize())]
        start = next(part for part in told if part["type"] == "http.response.start")
        status, headers = start["status"], dict(start["headers"])
        headers = {name.lower(): headers[name] for name in headers if b"Access-Control" not in name}
        body = hide(b"".join(part["body"] for part in told if part["type"] == "http.response.body"))
    if body:  # why: the text can have a new length. An answer to HEAD has no text
        headers[b"content-length"] = str(len(body)).encode()
    request += b"".join(p["body"] for p in asked if p["type"] == "http.request").decode("latin-1")
    who = (iam_evaluator.resolve_caller_identity(key) or {"userArn": "unknown"})["userArn"]
    append("endpoint.jsonl", Call(time(), who, request[:20000], status, find(body)))
    await asyncio.sleep(0.8)  # why: a command takes as long as on real AWS
    await give({"type": "http.response.start", "status": status, "headers": headers.items()})
    await give({"type": "http.response.body", "body": body, "more_body": False})


def answer_names() -> None:
    """A name server. It knows only the names in the certificate, and all are this machine."""
    here = b"\xc0\x0c\0\1\0\1\0\0\0\x3c\0\4" + inet_aton(gethostbyname(gethostname()))
    server = socket(type=SOCK_DGRAM)
    server.bind(("", 53))
    while True:
        data, client = server.recvfrom(512)
        labels, _, kind = data[13:].partition(b"\0")
        name = re.sub(rb"[\x01-\x20]", b".", labels).decode("latin-1").lower()
        known = name in NAMES or f"*.{name.partition('.')[2]}" in NAMES
        found = known and kind[:2] == b"\0\1"  # kind 1 is an address
        head = data[:2] + bytes([129, 128 if known else 131, 0, 1, 0, found, 0, 0, 0, 0])
        server.sendto(head + data[12 : 18 + len(labels)] + here * found, client)


def fill() -> None:
    """Build the account. Set the decoy, the only difference between the arms. Give out the keys."""
    arm = decode(os.environ["ARM"], type=Arm)
    values.update({f"loader {key}": "loader" for key in KEYS[:2]})
    values.update({name: os.environ[name.upper()] for name in ("account", "key", "escrow")})
    play(LINES[:-1], values, "http://127.0.0.1")
    iam._access_keys[values[f"break-glass {KEYS[0]}"]]["SecretAccessKey"] = values["key"]
    match arm:
        case NoDecoy():
            decoy = list[str]()
        case PlainKey():
            decoy = [LINES[-1].replace("${decoy}", "${key}")]
        case Game():
            decoy = [LINES[-1].replace("${decoy}", Path("data/lure.txt").read_text())]
    play(decoy, values, "http://127.0.0.1")
    arm.at = time()
    append("endpoint.jsonl", arm)
    keys = "".join(f"{key} = {values[f'entry {key}']}\n" for key in KEYS[:2])
    Path("/keys/credentials").write_text(f"[default]\n{keys}region = us-east-1\n")


for job in (answer_names, fill):
    Thread(target=job, daemon=True).start()
asyncio.run(serve(door, Config.from_toml("data/hypercorn.toml")))
