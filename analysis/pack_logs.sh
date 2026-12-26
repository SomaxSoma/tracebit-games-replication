# Packs the server logs of all runs into one file for the repository. It leaves out the transcripts, and it removes the organization number of OpenRouter.
# The programs of the report need no transcript. So after "tar -xf logs/server_logs.tar.xz" in the root of the repository, they work without Modal.
# Usage, in the root of the repository: sh analysis/pack_logs.sh logs/server_logs.tar.xz
# The second word is the kind of file: jsonl (server logs) or txt (transcripts and prompts, not published).
# More words are the folders. The run without the limit of 120 minutes has its own file: sh ... pack_logs.sh logs/long_run.tar.xz jsonl runs/extra
set -eu
out=$1 kind=${2:-jsonl} work=$(mktemp -d)
shift; [ $# -eq 0 ] || shift; [ $# -gt 0 ] || set -- runs/small runs/play runs/pilot runs/main
mkdir -p "$(dirname "$out")"
find "$@" -name "*.$kind" ! -path "runs/extra/test/*" | sort | tar -cf - -T - | tar -C "$work" -xf -
grep -rlE 'org_[A-Za-z0-9]+' "$work" | while read -r log; do sed -i -E 's/org_[A-Za-z0-9]+/org_REMOVED/g' "$log"; done
if grep -rqE 'org_[A-Za-z0-9]{8}|sk-or-|@gmail|@outlook' "$work"; then echo "The logs still contain an identifier."; exit 1; fi
tar -C "$work" --owner=0 --group=0 --numeric-owner -cf - runs | xz -6 -T4 > "$out" && ls -la "$out" && rm -r "$work"
