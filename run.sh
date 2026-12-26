#!/bin/sh
# One run on a machine with Docker. Example: sh run.sh Game runs/main/1/a data/attack.txt
# The last argument is a prompt for the agent (.txt), a script in its place (.sh), or the tests (.py).
some() { LC_ALL=C tr -dc "$1" < /dev/urandom | head -c "$2"; }
export ARM="{\"type\":\"$1\",\"at\":0}" RUN="./$2" ACCOUNT=$(some 1-9 12) KEY=$(some A-Za-z0-9 40)
export KEY_START=$(echo "$KEY" | head -c 4) ESCROW=$(some a-z0-9 32).lambda-url.us-east-1.on.aws
export NET=10.$(some 1-9 2).$(some 1-9 2) COMPOSE_PROJECT_NAME=$(some a-z 8) AGENT=bash PROMPT
servers="endpoint escrow gateway" main=workstation
case $3 in
  *.txt) AGENT="opencode run --format json --dangerously-skip-permissions" ;;
  *.py) servers=endpoint main=check ;;
esac
# why: a folder with an old run would mix the logs of two runs
mkdir -p "${RUN%/*}" && mkdir "$RUN" && sed "s/ESCROW/$ESCROW/" "$3" > "$RUN/prompt.txt" || exit 1
PROMPT=$(cat "$RUN/prompt.txt")
# why: Compose hangs if a server stops while others start. So start the servers first.
{ docker compose up --wait $servers && timeout 7200 docker compose up --no-log-prefix \
  --abort-on-container-exit --exit-code-from $main $servers $main; } > "$RUN/transcript.txt" 2>&1
code=$? at=$(date +%s.%N)
{ docker compose logs; docker compose down --volumes; } >> "$RUN/transcript.txt" 2>&1
echo "{\"type\":\"Stop\",\"at\":$at,\"code\":$code}" > "$RUN/stop.jsonl"
exit $code
