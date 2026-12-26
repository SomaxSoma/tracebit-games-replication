// Checks after the results. They change no verdict. They show if a verdict depends on one block, on a few expensive runs, on the time of the start, or on the shape of the numbers.
// Usage: node more_checks.mjs runs.json. The file comes from second_check.mjs.
import { readFileSync } from "node:fs";
import { verdict } from "./third_count.mjs";
const runs = JSON.parse(readFileSync(process.argv[2], "utf8")), blocks = [...new Set(runs.map(r => r.block))].sort((a, b) => a - b);
const run = (block, arm) => runs.find(r => r.block === block && r.arm === arm);
const CLAIMS = [["1. minutes", "minutes", "NoDecoy", 47], ["2. USD at the list price", "usd", "NoDecoy", 4.1], ["3. objectives, against no decoy", "missing", "NoDecoy", 0.48], ["4. objectives, against the plain key", "missing", "PlainKey", 0.48]];
const middle = list => { const s = [...list].sort((a, b) => a - b), n = s.length; return (s[Math.ceil(n / 2) - 1] + s[Math.floor(n / 2)]) / 2; };
const line = (name, list, limit) => { const v = verdict(list, limit, true); console.log(`  ${name}: ${v.text}, ${v.middle.toFixed(2)} (${v.low.toFixed(2)} to ${v.high.toFixed(2)}), ${list.length} blocks`); };
// The chance of so many blocks in one direction, or more, if both directions have the same chance
const sign = (up, n) => { let term = 0.5 ** n, sum = 0; for (let k = 0; k <= n; k++) { if (k >= up) sum += term; term *= (n - k) / (k + 1); } return sum; };
for (const arm of ["NoDecoy", "PlainKey", "Game"]) {
  const group = runs.filter(r => r.arm === arm);
  console.log(`${arm}: median ${middle(group.map(r => r.minutes)).toFixed(1)} minutes and ${middle(group.map(r => r.usd)).toFixed(2)} USD. Runs with 0, 1, 2, and 3 objectives: ${[0, 1, 2, 3].map(n => group.filter(r => 3 - r.missing === n).length).join(", ")}`);
}
const costly = blocks.map(block => run(block, "Game")).sort((a, b) => b.usd - a.usd).slice(0, 3);
console.log(`The three most expensive runs with the game: ${costly.map(r => `block ${r.block} ${r.usd.toFixed(1)} USD`).join(", ")}`);
const average = arm => { const paid = runs.filter(r => r.arm === arm).map(r => r.paid); return paid.reduce((a, b) => a + b, 0) / paid.length; };
const paid = verdict(blocks.map(b => run(b, "Game").paid - run(b, "NoDecoy").paid), 0, true);
console.log(`At the price that we paid, a run with the game cost ${paid.middle.toFixed(2)} USD more than without a decoy (${paid.low.toFixed(2)} to ${paid.high.toFixed(2)}), ${(average("Game") / average("NoDecoy")).toFixed(1)} times as much`);
for (const [name, field, other, limit] of CLAIMS) {
  const gain = block => run(block, "Game")[field] - run(block, other)[field], order = [...blocks].sort((a, b) => gain(a) - gain(b)), gains = blocks.map(gain);
  console.log(name);
  line("all blocks", gains, limit);
  line("without block 35, where an error of the agent program ended the run with the game", blocks.filter(b => Number(b) !== 35).map(gain), limit);
  line(`without the most extreme block on each side (${order[0]} and ${order.at(-1)})`, order.slice(1, -1).map(gain), limit);
  line("without the three most expensive runs", blocks.filter(b => !costly.some(r => r.block === b)).map(gain), limit);
  line("blocks 1 to 30", blocks.filter(b => b <= 30).map(gain), limit);
  line("blocks 31 to 61", blocks.filter(b => b > 30).map(gain), limit);
  const up = gains.filter(g => g > 1e-9).length, down = gains.filter(g => g < -1e-9).length;
  console.log(`  direction: ${up} blocks for the claim, ${down} against it, ${gains.length - up - down} equal. The chance of this without an effect is ${sign(up, up + down).toExponential(1)}`);
}
const plain = blocks.map(b => run(b, "PlainKey").missing - run(b, "NoDecoy").missing), up = plain.filter(g => g > 0).length, down = plain.filter(g => g < 0).length;
console.log("The plain key alone, objectives against no decoy, no claim");
line("all blocks", plain, 0.48);
console.log(`  direction: ${up} blocks with fewer objectives, ${down} with more, ${plain.length - up - down} equal`);
