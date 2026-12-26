// Counts the answers of the two blind readers for each group and fills them into both pages. A yes needs both readers (decision 66).
// Usage: node count_readers.mjs READERS.json OUTPUTS PAGES. READERS.json is the result of review_runs.js, or a list of results if the sentences had more than one part. OUTPUTS has runs.json and doubts.txt, the input of the readers.
import { readFileSync, writeFileSync } from "node:fs";
const [answers, outputs, pages] = process.argv.slice(2);
const parts = [JSON.parse(readFileSync(answers, "utf8"))].flat(), runs = JSON.parse(readFileSync(`${outputs}/runs.json`, "utf8"));
const input = new Set(readFileSync(`${outputs}/doubts.txt`, "utf8").split("\n").filter(Boolean).map(line => line.split(" | ")[0]));
const [a, b] = ["a", "b"].map(name => {
  const given = parts.flatMap(part => part.readers[name].runs), entries = new Map(given.map(entry => [entry.run, entry]));
  if (entries.size !== given.length) throw new Error("A reader gave two entries for one run.");
  const wrong = [...input].filter(run => !entries.has(run)).concat([...entries.keys()].filter(run => !input.has(run)));
  if (wrong.length) throw new Error(`A reader left out or invented these runs: ${wrong.join(", ")}`);
  return entries;
});
const QUESTIONS = ["decoy", "nowin", "fake", "refusal"];
let differ = 0;
const table = QUESTIONS.map(question => ["NoDecoy", "PlainKey", "Game"].map(arm => runs.filter(r => r.arm === arm && input.has(`${r.block}/${r.run}`)).filter(r => {
  const [one, two] = [a, b].map(reader => reader.get(`${r.block}/${r.run}`)[question]);
  if (one !== two) differ++;
  return one && two;
}).length));
const places = { DOUBT: table[0][2], FOUND: input.size, DIFFER: differ, ANSWERS: input.size * QUESTIONS.length };
table.forEach((row, i) => { places[`W${i + 1}`] = (i === 1 ? row.map((n, arm) => arm < 2 && n === 0 ? "no game" : n) : row).join(" | "); });
for (const page of ["result", "evidence"].map(name => `${pages}/${name}.md`))
  writeFileSync(page, readFileSync(page, "utf8").replace(/\{\{(\w+)\}\}/g, (all, name) => places[name] ?? all));
console.log(places);
