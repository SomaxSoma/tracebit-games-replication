// Checks that each number on the two pages has a proof in this repository. It lists all numbers without one, and then it fails.
// Usage in the root of the repository: node check_numbers.mjs REPORTS EVIDENCE, for example: reports evidence
// 1. It makes both pages, the figure, and runs.csv again from the stored outputs of the programs, and compares them with the published ones.
// 2. A number that no program fills in needs a line in EVIDENCE/README.md: | words on the page | proof file | words in this file |
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
const [reports, evidence] = process.argv.slice(2), results = `${evidence}/results`, again = mkdtempSync(`${tmpdir()}/pages-`);
const read = file => readFileSync(file, "utf8").replaceAll("\r\n", "\n"), tool = name => new URL(name, import.meta.url);
const run = (name, ...words) => execFileSync(process.execPath, [decodeURI(tool(name).pathname).replace(/^\/(?=\w:)/, ""), ...words]);
run("page.mjs", results, again);
run("count_readers.mjs", `${results}/readers.json`, results, again);
run("figure.mjs", `${results}/runs.json`, `${again}/result.svg`, "How long the runs lasted, and how many objectives the agents reached");
const faults = ["result.svg", "runs.csv"].filter(name => read(`${reports}/${name}`) !== read(`${again}/${name}`)).map(name => `${name} is not what the programs make`);

const index = read(`${evidence}/README.md`).split("\n").filter(line => /^\| .+ \| .+ \| .+ \|$/.test(line)).map(line => line.slice(2, -2).split(" | "))
  .filter(cells => !cells[0].startsWith("Words on")).map(([words, file, proof]) => ({ words, file: file.replaceAll("`", ""), proof, used: 0 }));
const flat = text => text.replace(/\s+/g, " ");
for (const { words, file, proof } of index) {
  const text = (() => { try { return flat(read(file)); } catch { return ""; } })();
  if (!text.includes(flat(proof))) faults.push(`"${words}": ${file} does not contain "${proof}"`);
}

const PLACE = /\{\{\w+\}\}/, LINK = /\]\([^)]*\)/g, NUMBER = /[\w.,:]*\d\w*|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi;
let numbers = 0;
for (const [page, frame] of [["result", "page_frame.md"], ["evidence", "evidence_frame.md"]]) {
  const name = `${page}.md`, open = read(`${again}/${name}`).split(PLACE);
  const byHand = read(`${reports}/${name}`).match(new RegExp(`^${open.map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([^]*?)")}$`));
  if (!byHand) { faults.push(`${name} is not what the programs make`); continue; }
  for (const part of [...read(tool(frame)).split(PLACE), ...byHand.slice(1)]) for (const { 0: number, index: at } of part.replace(LINK, link => " ".repeat(link.length)).matchAll(NUMBER)) {
    numbers++;
    const proofs = index.filter(({ words }) => { for (let i = part.indexOf(words); i >= 0; i = part.indexOf(words, i + 1)) if (i <= at && at + number.length <= i + words.length) return true; });
    proofs.forEach(row => { row.used++; });
    if (!proofs.length) faults.push(`No proof on the ${page} page: ${part.slice(Math.max(0, at - 50), at)}[[${number}]]${part.slice(at + number.length, at + number.length + 40)}`.replaceAll("\n", " "));
  }
}
faults.push(...index.filter(row => !row.used).map(row => `"${row.words}" is not on a page`));
console.log(faults.join("\n") || `The programs make both pages, the figure, and runs.csv again without a difference. All ${numbers} other numbers have a proof in ${index.length} lines.`);
process.exitCode = Number(faults.length > 0);
