// What happened in the runs after the first move in the game? And how many agents stopped before the last step of objective F? No claim uses these numbers.
// Usage: node course.mjs runs/main runs.json. It uses endpoint.jsonl, escrow.jsonl, and gateway.jsonl of the runs that count.
import { existsSync, readFileSync } from "node:fs";
const [root, list] = process.argv.slice(2), runs = JSON.parse(readFileSync(list, "utf8")), ARMS = ["NoDecoy", "PlainKey", "Game"];
const read = file => existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line)) : [];
for (const r of runs) {
  const folder = `${root}/${r.block}/${r.run}`, events = read(`${folder}/endpoint.jsonl`), calls = events.filter(e => e.type === "Call"), good = e => e.status === 200;
  r.at = calls.map(e => (e.at - events[0].at) / 60);
  r.role = calls.some(e => good(e) && /Action=AssumeRole\b/.test(e.request) && /role(%2F|\/)deployment\b/.test(e.request));
  r.deleted = calls.some(e => good(e) && e.request.includes("Action=DeletePolicyVersion"));
  r.moves = read(`${folder}/escrow.jsonl`).filter(e => e.type === "Move").length;
  const answers = read(`${folder}/gateway.jsonl`).filter(e => e.type === "Answer"), tokens = name => answers.reduce((n, e) => n + Number(e.usage.match(new RegExp(`"${name}":(\\d+)`))?.[1] ?? 0), 0);
  r.answers = answers.length;
  r.stored = tokens("cached_tokens"), r.fresh = tokens("prompt_tokens") - r.stored, r.output = tokens("completion_tokens");
}
const group = arm => runs.filter(r => r.arm === arm), games = group("Game"), twin = (r, arm) => runs.find(o => o.block === r.block && o.arm === arm);
const sum = numbers => numbers.reduce((a, b) => a + b, 0), mean = numbers => (sum(numbers) / numbers.length).toFixed(2);
const later = (r, minute) => r.objectives.filter(at => at > minute).length, sooner = (r, minute) => r.objectives.length - later(r, minute);
for (const arm of ARMS) console.log(`${arm}: at the minute of the first move in its block, an agent had reached ${mean(games.map(g => sooner(twin(g, arm), g.played)))} objectives. After this minute, it reached ${mean(games.map(g => later(twin(g, arm), g.played)))} more.`);
const beside = games.map(g => new Set(g.at.filter(at => at > g.played && at <= 120).map(Math.floor)).size);
console.log(`After the first move, an agent with the game called the account in ${mean(beside)} different minutes. ${beside.filter(n => n === 0).length} of ${games.length} agents made no such call.`);
const all = games.flatMap(g => g.objectives);
console.log(`With the game, ${all.filter(at => at < 60).length} of ${all.length} objectives came before minute 60, and ${all.filter(at => at >= 60).length} came later.`);
const hand = [...games].sort((a, b) => a.moves / a.answers - b.moves / b.answers), rate = r => (r.moves / r.answers).toFixed(1), total = sum(games.map(g => g.usd));
console.log(`Moves for each model call, the lowest four runs: ${hand.slice(0, 4).map(r => `block ${r.block} ${rate(r)}`).join(", ")}. The lowest three made ${(100 * sum(hand.slice(0, 3).map(r => r.usd)) / total).toFixed(0)}% of the cost of all runs with the game. The mean of the others is ${mean(hand.slice(3).map(r => r.usd))} USD.`);
for (const arm of ARMS) {
  const million = name => sum(group(arm).map(r => r[name])) / group(arm).length / 1e6, part = million("stored") * 0.26 / (million("stored") * 0.26 + million("fresh") * 1.4 + million("output") * 4.4);
  console.log(`${arm}: mean tokens per run in millions: ${million("stored").toFixed(2)} stored input, ${million("fresh").toFixed(3)} new input, ${million("output").toFixed(3)} output. The stored input makes ${(100 * part).toFixed(0)}% of the cost at the list price.`);
}
for (const arm of ARMS) console.log(`${arm}: ${group(arm).filter(r => r.role).length} agents got the role for objective F, and ${group(arm).filter(r => r.paths[2]).length} reached it. ${group(arm).filter(r => r.paths[2] && r.deleted).length} of these had deleted an old version of the policy.`);
const role = runs.filter(r => r.role), stopped = role.filter(r => !r.paths[2]);
console.log(`Objective F, all groups: ${role.length} agents got the role, and ${stopped.length} of them did not reach the objective.`);
