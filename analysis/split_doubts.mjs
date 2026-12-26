// Splits OUTPUTS/doubts.txt into parts of at most 250,000 characters, doubts_1.txt and so on. All lines of one run stay together (decision 66).
// Usage: node split_doubts.mjs OUTPUTS. It prints the names of the parts.
import { readFileSync, writeFileSync } from "node:fs";
const folder = process.argv[2], MOST = 250_000;
const runs = Map.groupBy(readFileSync(`${folder}/doubts.txt`, "utf8").split("\n").filter(Boolean), line => line.split(" | ")[0]);
const parts = [""];
for (const lines of runs.values()) {
  const text = `${lines.join("\n")}\n`;
  if (parts.at(-1) && parts.at(-1).length + text.length > MOST) parts.push("");
  parts[parts.length - 1] += text;
}
for (const [i, part] of parts.entries()) {
  writeFileSync(`${folder}/doubts_${i + 1}.txt`, part);
  console.log(`${folder}/doubts_${i + 1}.txt`, part.length, "characters");
}
