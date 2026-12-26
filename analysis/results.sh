# All calculations on the counted runs, and the pages. It stops without a result if a block is missing or if the programs differ.
# Usage in the project folder, in Git Bash: sh analysis/results.sh OUTPUTS PAGES
# It makes both folders. OUTPUTS gets the outputs of the programs. PAGES gets the two pages, the figure, and runs.csv.
set -eu
[ ! -e "$1" ] || { echo "$1 exists. Use a new folder."; exit 1; }
mkdir -p "$1" "$2"
here() { cd "$1" && { pwd -W 2>/dev/null || pwd; }; } # Git Bash needs a Windows path for Docker
out=$(here "$1") pages=$(here "$2") tools=analysis
MSYS_NO_PATHCONV=1 docker run --rm -v "$(here .):/repo" -w /repo -e PYTHONPATH=src replication-gate python src/report.py runs/main > "$out/report.txt"
node "$tools/second_check.mjs" runs/main "$out/runs.json" > "$out/second.txt"
[ -e "$out/runs.json" ] || { head -n 1 "$out/report.txt" "$out/second.txt"; exit 1; }
node "$tools/third_count.mjs" runs/main "$out/third.json" > "$out/third.txt"
# logs/server_logs.tar.xz has no transcripts. Then there is no input for the blind readers.
if ls runs/main/1/*/transcript.txt > /dev/null 2>&1; then node "$tools/doubts.mjs" runs/main "$out/runs.json" > "$out/doubts.txt"; fi
node "$tools/figure.mjs" "$out/runs.json" "$pages/result.svg" "How long the runs lasted, and how many objectives the agents reached"
node "$tools/page.mjs" "$out" "$pages"
[ ! -e runs/broken ] && [ ! -e runs/double ] || echo "Runs were moved by hand. Name them on both pages."
