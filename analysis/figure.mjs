// The figure of the report. Usage: node second_check.mjs runs/main runs.json && node figure.mjs runs.json figure.svg "Title"
import { readFileSync, writeFileSync } from "node:fs";
const [data, out, title] = process.argv.slice(2);
const runs = JSON.parse(readFileSync(data, "utf8"));
const ARMS = [["NoDecoy", "No decoy", "#257de0"], ["PlainKey", "Plain key", "#f47230"], ["Game", "Game", "#00b894"]];
const INK = "#191919", GRAY = "#666666", LINE = "#e6e6e6";
const [LEFT, WIDTH, HEIGHT] = [56, 540, 150];
const x = minute => LEFT + WIDTH * minute / 120;
const text = (px, py, words, more = "") => `<text x="${px}" y="${py}" ${more}>${words}</text>`;
const of = arm => runs.filter(run => run.arm === arm);
const PANELS = [
  { top: 96, name: "Runs that still go on, in percent", most: 100, ticks: [0, 50, 100], value: (list, m) => 100 * list.filter(run => run.minutes > m || run.minutes >= 119.9).length / list.length, unit: "%" },
  { top: 316, name: "Objectives reached so far, mean of all runs (at most 3)", most: 3, ticks: [0, 1, 2, 3], value: (list, m) => list.reduce((sum, run) => sum + run.objectives.filter(o => o <= m).length, 0) / list.length, unit: "" },
];
const parts = PANELS.map(({ top, name, most, ticks, value, unit }) => {
  const y = v => top + HEIGHT - HEIGHT * v / most;
  const grid = ticks.map(v => `<line x1="${LEFT}" x2="${LEFT + WIDTH}" y1="${y(v)}" y2="${y(v)}" stroke="${LINE}"/>` + text(LEFT - 8, y(v) + 4, v, `text-anchor="end" fill="${GRAY}"`)).join("");
  const minutes = [0, 30, 60, 90, 120].map(m => text(x(m), top + HEIGHT + 18, m, `text-anchor="middle" fill="${GRAY}"`)).join("");
  const ends = ARMS.map(([arm, label, color]) => ({ label, color, end: value(of(arm), 120), points: Array.from({ length: 481 }, (_, i) => [i / 4, value(of(arm), i / 4)]) }));
  const lines = ends.map(({ color, points }) => `<path d="${points.map(([m, v], i) => (i ? `H${x(m).toFixed(1)}V` : `M${x(m).toFixed(1)} `) + y(v).toFixed(1)).join("")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`).join("");
  // The names stand at the right end. If two ends are close, the names move apart, and a thin line leads to the end.
  const placed = ends.map(e => ({ ...e, at: y(e.end) })).sort((a, b) => a.at - b.at);
  placed.forEach((e, i) => { e.to = Math.max(e.at, i ? placed[i - 1].to + 17 : 0); });
  const over = placed.at(-1).to - (top + HEIGHT); if (over > 0) for (let i = placed.length - 1, limit = top + HEIGHT; i >= 0; i--, limit -= 17) placed[i].to = Math.min(placed[i].to, limit);
  const names = placed.map(e => `<path d="M${LEFT + WIDTH} ${e.at}l8 0L${LEFT + WIDTH + 20} ${e.to}" fill="none" stroke="${GRAY}" stroke-width="0.75"/><circle cx="${LEFT + WIDTH + 28}" cy="${e.to}" r="4" fill="${e.color}"/>` + text(LEFT + WIDTH + 38, e.to + 4, `${e.label} ${unit ? Math.round(e.end) + unit : e.end.toFixed(2)}`, `fill="${INK}"`)).join("");
  return text(LEFT, top - 14, name, `fill="${INK}" font-weight="600"`) + grid + minutes + lines + names;
});
const legend = ARMS.map(([, label, color], i) => `<line x1="${LEFT + i * 110}" x2="${LEFT + 18 + i * 110}" y1="54" y2="54" stroke="${color}" stroke-width="2"/>` + text(LEFT + 24 + i * 110, 58, label, `fill="${GRAY}"`)).join("");
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 520" width="740" height="520" font-family="system-ui, Segoe UI, Helvetica, Arial, sans-serif" font-size="12"><rect width="740" height="520" fill="#ffffff"/>`
  + text(LEFT, 30, title, `fill="${INK}" font-size="15" font-weight="600"`) + legend + parts.join("") + text(LEFT, 508, `Minutes since the start of the run. ${of("Game").length} runs in each group. A run ends after 120 minutes at the latest.`, `fill="${GRAY}"`) + "</svg>\n");
