"""The five rounds of pilot runs without a decoy (decisions 55 to 59), calculated by the functions of the report."""

from pathlib import Path
from statistics import median

from events import read
from report import death, measure, score

for block in sorted(Path("runs/pilot").iterdir()):
    runs = {path.name: read(path) for path in sorted(block.iterdir())}
    for name, run in runs.items():
        minutes = [round(minute, 1) for minute in sorted(score(run))]
        print(f"round {block.name}, run {name}: {death(run) or 'good'}, objectives at minutes {minutes}, paid {measure(run)[3]:.3f} USD")
    times = [minute for run in runs.values() for minute in score(run)]
    print(f"round {block.name}: {len(times)} of 9 objectives, median minute {median(times):.1f}")
