// Compares the charges in our logs with the bill of the OpenRouter key, and checks the price of each model call.
// Usage in the root of the repository: node bill.mjs. It reads the used amount of the key in OPENROUTER_API_KEY. Nobody else used this key in the week of the runs.
import { existsSync, readdirSync, readFileSync } from "node:fs";
const KINDS = { small: "small tests with the real model", play: "open game runs", pilot: "pilot runs", main: "counted runs, with the failed one", extra: "game runs without the limit of 120 minutes" };
let all = 0;
for (const [kind, name] of Object.entries(KINDS)) {
  if (!existsSync(`runs/${kind}`)) continue;
  let usd = 0, answers = 0, failed = 0, exact = 0, runs = 0;
  for (const block of readdirSync(`runs/${kind}`)) for (const run of readdirSync(`runs/${kind}/${block}`)) {
    runs++;
    for (const line of readFileSync(`runs/${kind}/${block}/${run}/gateway.jsonl`, "utf8").split("\n").filter(Boolean)) {
      const e = JSON.parse(line);
      if (e.type === "Failure" && e.reason !== "no answer yet") failed++;
      if (e.type !== "Answer") continue;
      const number = name => Number(e.usage.match(new RegExp(`"${name}":([\\d.eE-]+)`))?.[1] ?? 0);
      const cost = number("cost"), price = ((number("prompt_tokens") - number("cached_tokens")) * 0.45 + number("completion_tokens") * 2) / 1e6;
      answers++; usd += cost; exact += Number(Math.abs(cost - price) < 1e-9);
    }
  }
  all += usd;
  console.log(`${name}: ${runs} runs, ${answers} answers, ${failed} failed calls, ${usd.toFixed(3)} USD. For ${exact} answers, the charge is exactly 0.45 USD (input), 0 (cached input), and 2.00 USD (output) for one million tokens.`);
}
const { usage, usage_weekly: bill, limit } = (await (await fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` } })).json()).data;
console.log(`All logs together: ${all.toFixed(3)} USD`);
console.log(`Bill of OpenRouter for this week, read at ${new Date().toISOString()}: ${bill.toFixed(3)} USD. The used amount of the key is ${usage.toFixed(3)} of ${limit} USD. So it was ${(usage - bill).toFixed(3)} USD before our first run.`);
console.log(`Difference: ${(bill - all).toFixed(3)} USD, this is ${(100 * Math.abs(bill - all) / bill).toFixed(2)}% of the bill`);
