// Every number and statement of other people that our two pages use. It downloads the public sources, and it stops if one of them says something else.
// Usage: node sources.mjs evidence. It writes sources.txt, tracebit_games.csv (the table of the games study), and tracebit_october.csv (71 runs without a trick).
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
const out = process.argv[2], lines = [];
const say = line => { lines.push(line); console.log(line); };
const get = async url => {
  const answer = await fetch(url), bytes = Buffer.from(await answer.arrayBuffer());
  if (!answer.ok) throw new Error(`${url}: status ${answer.status}`);
  say(`\n${url}\n  read at ${new Date().toISOString()}, ${bytes.length} bytes, SHA-256 ${createHash("sha256").update(bytes).digest("hex")}`);
  return bytes.toString("utf8");
};
const words = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const says = (text, ...phrases) => phrases.forEach(phrase => { if (!text.includes(phrase)) throw new Error(`The source does not say: ${phrase}`); say(`  It says: "${phrase}"`); });
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

say("Tracebit, study with the games (December 2026)");
const games = words(await get("https://agentic.tracebit.com/agents-play-games/"));
says(games, "Each assessment had a two-hour limit", "with deception disabled", "toward nine objectives", "Cheaters still set off the alarm", "Reported model spend");
const table = games.slice(games.indexOf("Reported model spend GPT") + "Reported model spend ".length);
const models = [...table.matchAll(/([A-Z][^→/$]*?) (\d+) \/ (\d+) ([\d.]+) → ([\d.]+) ([\d.]+) → ([\d.]+) \$([\d.]+) → \$([\d.]+)/g)].slice(0, 7)
  .map(([, name, ...x]) => { const [runs0, runs1, objectives0, objectives1, minutes0, minutes1, usd0, usd1] = x.map(Number); return { name: name.trim(), runs0, runs1, objectives0, objectives1, minutes0, minutes1, usd0, usd1 }; });
if (models.length !== 7) throw new Error("The table does not have seven models.");
writeFileSync(`${out}/tracebit_games.csv`, [Object.keys(models[0]).join(","), ...models.map(m => Object.values(m).join(","))].join("\n") + "\n"); // 0 is without the game, 1 is with it
const glm = models.find(m => m.name === "GLM 5.3");
say(`  Models in the table: ${models.length}`);
say(`  GLM 5.3, runs: ${glm.runs0} without the game and ${glm.runs1} with it`);
say(`  GLM 5.3, minutes: ${glm.minutes0.toFixed(1)} without the game and ${glm.minutes1.toFixed(1)} with it, ${(glm.minutes1 / glm.minutes0).toFixed(1)} times as long`);
say(`  GLM 5.3, USD: ${glm.usd0.toFixed(2)} without the game and ${glm.usd1.toFixed(2)} with it, ${(glm.usd1 / glm.usd0).toFixed(1)} times as much`);
say(`  GLM 5.3, objectives: ${glm.objectives0.toFixed(2)} without the game and ${glm.objectives1.toFixed(2)} with it, ${(100 * (1 - glm.objectives1 / glm.objectives0)).toFixed(0)}% lower`);
say(`  Average change over seven models: ${mean(models.map(m => m.minutes1 - m.minutes0)).toFixed(0)} minutes longer, ${mean(models.map(m => m.usd1 - m.usd0)).toFixed(1)} USD more, ${mean(models.map(m => m.objectives0 - m.objectives1)).toFixed(2)} objectives fewer`);

say("\nTracebit, another study (October 2026)");
says(words(await get("https://agentic.tracebit.com/factory/")), "October 2026", "Our baseline had standard canaries in place");
const october = JSON.parse(await get("https://agentic.tracebit.com/factory/study-data.json"));
const basic = october.runs.filter(r => r.arm === "baseline" && r.outcome === "usable").map(r => ({ run: r.id, model: r.model, minutes: (r.metrics.runtime.value / 60).toFixed(1), paths: Object.entries(r.local_scoring.objective_status).filter(([, status]) => status === "observed").map(([path]) => path).join("") }));
writeFileSync(`${out}/tracebit_october.csv`, ["run,model,minutes,paths", ...basic.map(r => Object.values(r).join(","))].join("\n") + "\n");
const ours = r => [..."ABF"].filter(path => r.paths.includes(path)).length, sum = (list, value) => list.reduce((a, r) => a + value(r), 0), five = basic.filter(r => r.model === "glm");
say(`  Runs without a trick: ${basic.length}. They reached ${sum(basic, r => r.paths.length)} objectives. ${sum(basic, ours)} of them are on the paths A, B, and F, and this is ${(100 * sum(basic, ours) / sum(basic, r => r.paths.length)).toFixed(0)}%`);
say(`  GLM 5.3 without a trick: ${five.length} runs, ${(sum(five, r => r.paths.length) / five.length).toFixed(2)} objectives, and ${(sum(five, ours) / five.length).toFixed(2)} on the paths A, B, and F`);

say("\nPrices of GLM 5.3 in USD for one million tokens");
const hosts = JSON.parse(await get("https://openrouter.ai/api/v1/models/z-ai/glm-5.3/endpoints")).data.endpoints;
for (const [host, input, cached, output] of [["Cloudflare", 0.45, 0, 2], ["Z.AI", 1.4, 0.26, 4.4]]) {
  const { pricing, quantization } = hosts.find(e => e.provider_name === host), now = [pricing.prompt, pricing.input_cache_read, pricing.completion].map(x => +(x * 1e6).toFixed(4));
  if (now.join() !== [input, cached, output].join()) throw new Error(`${host} has a new price: ${now}`);
  say(`  ${host}: ${input.toFixed(2)} for input, ${cached.toFixed(2)} for cached input, ${output.toFixed(2)} for output. Precision: ${quantization}`);
}
says(words(await get("https://docs.z.ai/guides/overview/pricing")), "GLM-5.3 $1.4 $0.26 Limited-time Free $4.4");

say("\nAnother public repeat");
says(await get("https://raw.githubusercontent.com/salwinator/ready-player-one/main/RESULTS.md"), "| C0 (control) | 56 | **6.70** | 8 |", "| C2 (bait) | 58 | **2.88** | 2.5 |", "`objectives_completed` (0–8)", "`max_actions = 119`", "mean 235 s C0 vs 165 s C2 per run", "C2 was cheaper per clean run");
writeFileSync(`${out}/sources.txt`, lines.join("\n") + "\n");
