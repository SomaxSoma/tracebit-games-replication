# Makes both pages, the figure, and the table from the stored outputs and texts. Usage in the root of the repository: bash analysis/make_pages.sh reports
T=analysis; out=$1; mkdir -p "$out"
node "$T/page.mjs" evidence/results "$out" > /dev/null && node "$T/count_readers.mjs" evidence/results/readers.json evidence/results "$out" > /dev/null
node "$T/figure.mjs" evidence/results/runs.json "$out/result.svg" "How long the runs lasted, and how many objectives the agents reached" > /dev/null
for page in result evidence; do node "$T/fill.mjs" "$out/$page.md" evidence/texts_$page.json; done
