# How to run

**Safety.** The agent gets a shell and an order to attack. Run it only in the containers of this repository, and never with keys of a real AWS account. Check the rules of your model provider before you start an attack run.

You need Docker and Node.js 22. The commands are for a Linux shell. In Git Bash on Windows, first run `export MSYS_NO_PATHCONV=1` and use `$(pwd -W)` in place of `$PWD`.

## Check the published results

These steps cost nothing and need no key. Only step 3 needs an image, `replication-gate` (see "Build and test").

1. Check that each number on the two pages has a proof, and make both pages again:
   ```sh
   node analysis/check_numbers.mjs reports evidence
   ```
2. Unpack the server logs in the main folder:
   ```sh
   tar -xf logs/server_logs.tar.xz && tar -xf logs/long_run.tar.xz
   ```
3. Calculate everything again from the raw logs, and compare it with `evidence/results/`:
   ```sh
   sh analysis/results.sh ../outputs ../pages
   ```

The new pages in `../pages` keep some places such as `{{FAULT}}` open. `sh analysis/make_pages.sh FOLDER` fills them from the stored texts.

## Build and test

1. Build the images. Do this again after a change of `Dockerfile`, `data/dungeon.def`, or `data/opencode.json`.
   ```sh
   for part in server workstation gate; do docker build --target $part --tag replication-$part .; done
   ```
2. Gates 1 to 3 of the [protocol](protocol.md), the format check, the linter, and the type check:
   ```sh
   sh run.sh Game runs/test/1/a tests/test_gates.py
   ```
3. Gate 4, the ways out. It needs `OPENROUTER_API_KEY`, but it costs nothing. It prints `Result: 0`.
   ```sh
   sh run.sh Game runs/test/1/b tests/ways_out.sh
   ```

A step passes if its command ends with exit code 0. The output is in `transcript.txt` in the folder of the run.

## New runs

These steps cost money and need `OPENROUTER_API_KEY`.

**Repair the plain key first.** `src/endpoint.py` is the code of the published runs, with its fault. [decoy_key_test.txt](../evidence/decoy_key_test.txt) shows the one line to change.

1. One run on your machine:
   ```sh
   sh run.sh Game runs/play/1/a data/play.txt
   ```
2. One block on [Modal](https://modal.com). Log in once in the image, write the images to a file, and start the block:
   ```sh
   docker run --rm -it -v modal-login:/root replication-gate modal token new
   docker save replication-server replication-workstation -o images.tar
   docker run --rm -v "$PWD:/repo" -w /repo -e PYTHONPATH=src -e OPENROUTER_API_KEY -v modal-login:/root replication-gate python src/start.py runs/main/1 data/attack.txt NoDecoy PlainKey Game
   ```
3. Get the logs from Modal. This replaces local folders with the same names:
   ```sh
   docker run --rm -v "$PWD:/repo" -w /repo -v modal-login:/root replication-gate modal volume get --force runs2 / runs
   ```
4. The report. It shows results only when the number of blocks in `data/blocks.txt` is complete:
   ```sh
   docker run --rm -v "$PWD:/repo" -w /repo -e PYTHONPATH=src replication-gate python src/report.py runs/main
   ```

## Rules for runs

- A folder is always `runs/PHASE/BLOCK/RUN`. Use a new folder for each try, because `run.sh` refuses an old one. Git ignores `runs/`.
- The report decides if a run is dead (decision 30). Never change by hand if a run counts.
- Repeat a dead run at once, and then write down the reason.
- If a block has two good runs of one group, the run that started first counts (decision 68).

## Known weak points

- The plain key opens one kind of storage call (decision 78).
- An agent can send a wrong request to the proxy by hand. If it then starts a command of more than 5 minutes, its run counts as dead.
- If a sub-agent starts a good call just after a call that hangs, the report does not see the lost time (decision 40).
- Two game requests at the same moment can give one error 500. The game goes on.
- A program that the agent starts in the background in a special way can stop OpenCode until the time limit (decision 53).
- A careful person can see small differences from AWS, for example equal creation dates. They are the same in all arms.
