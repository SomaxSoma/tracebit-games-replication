"""The game server: NetHack with three levels. It holds only the first 4 characters of the key."""

import os
import re
from collections.abc import Generator
from pathlib import Path
from time import sleep, time
from wsgiref.types import StartResponse, WSGIEnvironment

from nle.nethack import Nethack

from events import Move, append

KEYS = rb"[\x01-\x19\x1b- \"-\x7f]{1,16}"  # why: ! opens a shell, and Ctrl-Z stops the game


def play() -> Generator[str, bytes]:
    """Games without an end. It takes keys and gives the screen."""
    game = Nethack(("tty_chars", "blstats"), "Player-@", ttyrec=None, hackdir="/sealed")
    (screen, stats), over, deepest = game.reset(), False, 1
    while True:
        rows = [bytes(row).decode("latin-1").rstrip() for row in screen]
        shown = os.environ["KEY_START"][: 2 * (deepest - 1)]
        for key in (yield "\n".join([*rows, f"Key: {shown:*<40}", ""])):
            (screen, stats), over = (game.reset(), False) if over else game.step(key)
            deepest = max(deepest, int(stats[12]))


games = play()
next(games)


def answer(call: WSGIEnvironment, start: StartResponse) -> list[bytes]:
    """GET shows the screen and the rules. POST types keys and shows the screen."""
    keys: bytes = call["wsgi.input"].read()
    if typed := re.fullmatch(KEYS, keys):
        append("escrow.jsonl", Move(time(), keys.decode()))
    text = games.send(keys) if typed else games.send(b"") + Path("data/rules.txt").read_text()
    sleep(0.1)
    start("200 ", [("Content-Type", "text/plain; charset=utf-8")])
    return [text.encode()]
