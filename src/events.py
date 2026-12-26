"""The log. Each line is one event, and the first event is the arm of the run."""

from pathlib import Path

from msgspec import Struct
from msgspec.json import Decoder, encode


class Row(Struct, tag=True):
    at: float


class NoDecoy(Row): ...


class PlainKey(Row): ...


class Game(Row): ...


class Call(Row):
    who: str
    request: str
    status: int
    found: tuple[str, ...]  # the planted secrets in the answer


class Move(Row):
    keys: str


class Answer(Row):
    usage: str  # as the host sent it: tokens and cost


class Failure(Row):
    reason: str


class Stop(Row):
    code: int


Arm = NoDecoy | PlainKey | Game
Event = Arm | Call | Move | Answer | Failure | Stop


def append(log: str, event: Event) -> None:
    with Path("/log", log).open("ab") as file:
        file.write(encode(event) + b"\n")


def read(folder: Path) -> list[Event]:
    lines = b"".join(log.read_bytes() for log in folder.glob("*.jsonl"))
    return sorted(Decoder(Event).decode_lines(lines), key=lambda event: event.at)
