"""Play the AWS calls of a data file. The loader of the account and the test attacker use it."""

import re

from botocore.session import get_session
from msgspec.json import decode, encode

KEYS = ("aws_access_key_id", "aws_secret_access_key", "aws_session_token")
# who, region, service, method, arguments, and the fields of the answer that later lines use
Line = tuple[str, str, str, str, dict[str, object], dict[str, str]]


def play(lines: list[str], values: dict[str, str], url: str | None) -> None:
    session = get_session()
    for line in lines:
        filled = re.sub(r"\$\{(.+?)\}", lambda hit: values[hit[1]], line)
        who, region, service, method, given, kept = decode(filled, type=Line)
        given |= {n: encode(v).decode() for n, v in given.items() if n.endswith("PolicyDocument")}
        key, secret, token = (f"{who} {part}" for part in KEYS)
        session.set_credentials(values[key], values[secret], values.get(token))
        client = session.create_client(service, region, endpoint_url=url)
        answer = encode(getattr(client, method)(**given), enc_hook=str).decode()
        values.update({n: re.findall(rf'"{f}":"(.+?)"', answer)[0] for n, f in kept.items()})
