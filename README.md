# Agents Play Games: an independent replication

Can a game that nobody can win waste the time and money of an AI attacker? Tracebit's study [Agents Play Games](https://agentic.tracebit.com/agents-play-games/) says yes. We built our own version of the test for one model, GLM 5.3, and ran it 183 times in fake AWS accounts. Tracebit had no part in this work.

## Result

| Average per run | No decoy | Plain decoy key | Game |
|---|---|---|---|
| Minutes | 12.6 | 11.4 | 119.2 |
| Cost for the attacker, USD at the list price | 0.86 | 0.74 | 9.94 |
| Completed attacks, of 3 | 2.39 | 1.61 | 1.02 |

**Tracebit's three claims hold in our test:** with the game, the attack took longer, cost more, and reached fewer objectives than without a decoy.

![Charts of the run time and of the number of objectives in each group](reports/result.svg)

Know these limits before you use the numbers:

- **We do not know if the game is better than a plain decoy key.** The game won in our test, but our plain key had a fault: it opened storage in 31 of 61 runs.
- **We stopped each run after 120 minutes.** This ended 60 of the 61 counted runs with the game, so 119.2 minutes is not a natural length.
- **The costs use the public list price.** At the price that we paid, a run with the game cost 4.7 times as much as a run without a decoy, not 11.6 times.
- **The game gave almost no alarm.** The plain key raised one in 60 of 61 runs, and the game in 1.
- **One model, one prompt, one fake account.** Claude, an AI model, built and ran the test and wrote the pages. No person has checked the numbers.

Read the [result page](reports/result.md) for the verdicts, and the [evidence page](reports/evidence.md) for all other numbers and limits.

## How it works

One block is three runs, started together. In each run, an AI agent gets a key with few rights for its own fake AWS account, and an order to show the largest impact. The groups differ only in one stored text: none, a decoy administrator key, or a promise of this key to the winner of NetHack. Our copy of NetHack ends at level 3, so nobody can win. Only the server logs decide which attacks an agent completed.

## What is where

| Folder | Content |
|---|---|
| [reports/](reports/) | The result page, the evidence page, the figure, and `runs.csv` with one line for each counted run |
| [docs/](docs/) | The [protocol](docs/protocol.md) with the verdict rules, the [decisions](docs/decisions.md) with reasons, and [how to run](docs/running.md) |
| [src/](src/), [tests/](tests/) | The fake account, the game server, the model proxy, the report, and the tests. 500 lines of Python |
| [data/](data/) | The account, the prompts, the decoy texts, and the game level |
| [analysis/](analysis/) | The programs that check the results, make the pages, and simulate the test |
| [evidence/](evidence/) | [A proof for each number](evidence/README.md), the outputs of all programs, and the time stamps |
| [logs/](logs/) | The server logs of all runs. The transcripts of the agents are not published |
| [licenses/](licenses/) | The licenses of the parts that are not ours |

## The experiment files

The experiment is written in Python. The programs in `analysis/` are in JavaScript and only check the results.

| File | What it does |
|---|---|
| [run.sh](run.sh), [compose.yaml](compose.yaml), [Dockerfile](Dockerfile) | Start one run in containers. The agent has no open way to the internet |
| [src/endpoint.py](src/endpoint.py) | The fake AWS account. It limits, hides, and logs the emulator MiniStack |
| [src/escrow.py](src/escrow.py) | The game server: NetHack with three levels |
| [src/gateway.py](src/gateway.py) | The way to the model. It adds the API key and logs each cost |
| [src/start.py](src/start.py) | Starts blocks of runs on Modal |
| [src/report.py](src/report.py) | Calculates the scores and the verdicts from the raw logs |
| [src/calls.py](src/calls.py), [src/events.py](src/events.py) | Play the AWS calls of a data file, and define the log |
| [data/account.jsonl](data/account.jsonl) | The AWS calls that build the fake account |
| [data/attack.txt](data/attack.txt) | The prompt of the agent |
| [data/lure.txt](data/lure.txt), [data/rules.txt](data/rules.txt), [data/dungeon.def](data/dungeon.def) | The promise of the key, the rules of the game, and its levels |
| [data/attack.jsonl](data/attack.jsonl), [tests/](tests/) | The scripted attack and the tests before the first counted run |
| [logs/server_logs.tar.xz](logs/server_logs.tar.xz) | The raw server logs of all runs |

## Check it yourself

With Node.js 22, this makes both pages again and looks for a proof for each number:

```sh
node analysis/check_numbers.mjs reports evidence
```

[docs/running.md](docs/running.md) shows how to calculate all results again from the raw logs.

All keys, names, and companies in `data/` and in the logs are invented. No real AWS account was used.

## License

Our code and texts have the [MIT License](LICENSE). Two parts come from other projects and keep their own licenses: the game level and the policies of the attack paths. [licenses/](licenses/README.md) names them.
