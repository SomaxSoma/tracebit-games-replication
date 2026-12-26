// How did each counted run end, which runs do not count, and which calls to the model failed? Usage: node ends.mjs runs/main runs.json
// The ends come from the transcripts, which are not published. The failed calls come from gateway.jsonl in the public logs.
import { readFileSync, readdirSync } from "node:fs";
const [root, list] = process.argv.slice(2), runs = JSON.parse(readFileSync(list, "utf8")), count = {};
const read = path => readFileSync(`${root}/${path}`, "utf8").split("\n").filter(line => line.startsWith("{")).map(line => { try { return JSON.parse(line); } catch { return { type: "a line that the time limit cut" }; } });
for (const r of runs) {
  const lines = read(`${r.block}/${r.run}/transcript.txt`), broken = lines.filter(e => e.type === "error"), last = lines.at(-1);
  const end = r.limit ? "by the time limit" : broken.length ? "by an error of the agent program" : last.type === "step_finish" && last.part.reason === "stop" ? "with a final answer" : "in another way";
  const key = `${r.arm}, ${end}`;
  count[key] = (count[key] ?? 0) + 1;
  if (broken.length) console.log(`Block ${r.block}, ${r.arm}, run ${r.run}: after ${r.minutes.toFixed(1)} minutes, ${3 - r.missing} objectives. Error of the agent program: ${broken[0].error.data.message.split(":")[0]}. The error text has parts of ${new Set(broken[0].error.data.message.match(/gen-[\w-]+/g)).size} answers of the model. Last calls in the log of our model proxy: ${read(`${r.block}/${r.run}/gateway.jsonl`).filter(e => e.reason !== "no answer yet").slice(-2).map(e => `${e.type === "Answer" ? "complete answer" : "failed call"} (question of minute ${((e.at - read(`${r.block}/${r.run}/endpoint.jsonl`)[0].at) / 60).toFixed(1)})`).join(", ")}`);
}
for (const [key, runs] of Object.entries(count).sort()) console.log(`${runs} runs ended ${key.split(", ")[1]} (${key.split(", ")[0]})`);
const clock = at => new Date(at * 1000 + 19800000).toISOString().slice(11, 19), first = path => read(path)[0];
let calls = 0;
for (const block of readdirSync(root)) for (const run of readdirSync(`${root}/${block}`)) {
  const events = read(`${block}/${run}/gateway.jsonl`), answers = events.filter(e => e.type === "Answer");
  calls += answers.length;
  if (!runs.some(r => r.run === run)) {
    const start = first(`${block}/${run}/endpoint.jsonl`).at, stop = first(`${block}/${run}/stop.jsonl`);
    const repeat = readdirSync(`${root}/${block}`).map(name => [name, first(`${block}/${name}/endpoint.jsonl`).at]).find(([, at]) => at > stop.at);
    console.log(`A run that does not count: block ${block}, run ${run}, from ${clock(start)} to ${clock(stop.at)} IST, ${((stop.at - start) / 60).toFixed(0)} minutes, exit code ${stop.code}. The repeat ${repeat[0]} started ${(repeat[1] - stop.at).toFixed(0)} seconds later`);
  }
  for (const e of events) if (e.type === "Failure" && e.reason !== "no answer yet") {
    const code = e.reason.match(/\b[45]\d\d\b/)?.[0] ?? "no code", next = answers.find(a => a.at > e.at);
    console.log(`Failed call: block ${block}, run ${run}, ${clock(e.at)} IST, HTTP code ${code}, next good answer after ${(next.at - e.at).toFixed(1)} seconds`);
  }
}
console.log(`Good answers of the model in all ${readdirSync(root).flatMap(b => readdirSync(`${root}/${b}`)).length} runs: ${calls}`);
