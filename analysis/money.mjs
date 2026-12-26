// How many more blocks does the money allow? Decisions 69 and 72. It reads only the times and the prices of the model calls, and no objective.
// Usage: node money.mjs runs/main TIME MONEY_LEFT. TIME is for example 2026-12-25T15:25:00Z. It uses the blocks that were complete at this time, and the ages of the open blocks.
import { readdirSync, readFileSync } from "node:fs";
const [root, time, money] = process.argv.slice(2), now = Date.parse(time) / 1000;
const first = (block, run, file) => { try { return JSON.parse(readFileSync(`${root}/${block}/${run}/${file}`, "utf8").split("\n")[0]).at; } catch { return Infinity; } }; // no file yet
const known = readdirSync(root).map(block => { const runs = readdirSync(`${root}/${block}`); return { block, start: Math.min(...runs.map(run => first(block, run, "gateway.jsonl"))), done: runs.filter(run => first(block, run, "stop.jsonl") <= now).length >= 3 }; }).filter(b => b.start <= now);
const complete = known.filter(b => b.done).map(b => b.block), ages = known.filter(b => !b.done).map(b => (now - b.start) / 60);
const blocks = complete.map(block => {
  const calls = readdirSync(`${root}/${block}`).flatMap(run => readFileSync(`${root}/${block}/${run}/gateway.jsonl`, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line)))
    .filter(e => e.type === "Answer").map(e => ({ at: e.at, usd: Number(e.usage.match(/"cost":([\d.eE-]+)/)[1]) }));
  const start = Math.min(...calls.map(call => call.at));
  return age => calls.filter(call => (call.at - start) / 60 >= age).reduce((sum, call) => sum + call.usd, 0); // the price of this block after that age
});
let seed = 11; // mulberry32, so that each start gives the same numbers
const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rest = ages.map(age => blocks.map(price => price(age))), whole = blocks.map(price => price(0));
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
console.log(`${time}: ${blocks.length} complete blocks and ${ages.length} open ones, ${money} USD left, ${mean(whole).toFixed(3)} USD for one block`);
for (let more = 0; more <= 4; more++) {
  const costs = Array.from({ length: 40000 }, () => [...rest, ...Array(more).fill(whole)].reduce((sum, prices) => sum + prices[Math.floor(random() * prices.length)], 0));
  console.log(`${more} more blocks: they need ${mean(costs).toFixed(2)} USD together with the open ones. The money ends too early in ${(100 * mean(costs.map(cost => Number(cost > money)))).toFixed(1)}%`);
}
