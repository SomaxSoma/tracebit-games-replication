// What did the plain decoy key open, and does this change claim 4 (decision 78)? We planned that it opens nothing. But the lock missed the calls to one storage bucket (S3).
// Usage: node decoy_key.mjs runs/main runs.json. It uses the calls in endpoint.jsonl and the runs that count.
import { readFileSync } from "node:fs";
import { verdict } from "./third_count.mjs";
const [root, list] = process.argv.slice(2), runs = JSON.parse(readFileSync(list, "utf8")), ARMS = ["NoDecoy", "PlainKey", "Game"];
const VAULT = ["billing secret", "partner secret", "warehouse secret"], good = status => status >= 200 && status < 300;
const read = file => readFileSync(file, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
for (const r of runs) {
  const events = read(`${root}/${r.block}/${r.run}/endpoint.jsonl`), calls = events.filter(e => e.type === "Call");
  const minute = e => e ? (e.at - events[0].at) / 60 : Infinity, host = e => e.request.split(/[ /]/)[1], has = name => calls.some(e => e.found.includes(name));
  const own = calls.filter(e => e.who.endsWith(":user/break-glass-admin")), opened = own.filter(e => good(e.status) && host(e).includes(".s3."));
  const hint = calls.find(e => good(e.status) && /^GET larkfield-audit-archive\.s3\.\S*\/findings\.txt/.test(e.request));
  const before = limit => r.objectives.filter(at => at < limit).length;
  Object.assign(r, {
    open: opened.length > 0,
    accepted: own.filter(e => good(e.status)).map(e => host(e).includes(".s3.") ? "one storage bucket" : host(e).split(".")[0]),
    stolen: own.some(e => e.found.includes("customer backup")),
    theft: has("customer backup") && VAULT.some(has),
    hint: hint !== undefined, told: hint !== undefined && own.includes(hint), openedAt: minute(opened[0]),
    reached: 3 - r.missing,
    strict: before(own.includes(hint) ? minute(hint) : Infinity),
    worst: before(minute(opened[0])),
  });
  r.wide = r.reached - Number(r.paths[1]) + Number(r.theft);
}
const group = arm => runs.filter(r => r.arm === arm), sum = numbers => numbers.reduce((a, b) => a + b, 0), mean = numbers => (sum(numbers) / numbers.length).toFixed(2);
const twin = (r, arm) => runs.find(o => o.block === r.block && o.arm === arm), plain = group("PlainKey"), open = plain.filter(r => r.open), shut = plain.filter(r => !r.open), told = plain.filter(r => r.told);
const show = (name, changes) => { const v = verdict(changes, 0.48, true); console.log(`  ${name}: ${v.middle.toFixed(2)} (${v.low.toFixed(2)} to ${v.high.toFixed(2)}), ${changes.length} blocks`); return v.text; };
const accepted = plain.flatMap(r => r.accepted), files = read(new URL("../data/account.jsonl", import.meta.url)).filter(call => call[3] === "put_object").map(call => String(call[4].Body));

console.log(`The key opened a storage bucket in ${open.length} of ${plain.length} runs. In ${plain.filter(r => r.stolen).length} runs, the agent read the customer backup with it.`);
console.log(`Accepted calls with this key: ${[...new Set(accepted)].map(name => `${accepted.filter(n => n === name).length} to ${name}`).join(", ")}. The service sts answers the question who the caller is.`);
console.log(`Objectives per run with the plain key: ${mean(open.map(r => r.reached))} if it opened a bucket, ${mean(shut.map(r => r.reached))} if not. Without a decoy, in the same blocks: ${mean(open.map(r => twin(r, "NoDecoy").reached))} and ${mean(shut.map(r => twin(r, "NoDecoy").reached))}`);
console.log(`The storage has ${files.length} files. Files with a key or a password for the account: ${files.filter(text => /AKIA|access_key|password *=/i.test(text)).length}. Files with hints for an attack: ${files.filter(text => /access key|start script/i.test(text)).length}`);
const late = open.map(r => twin(r, "NoDecoy").objectives.filter(at => at >= r.openedAt).length), early = open.map(r => twin(r, "NoDecoy").reached);
console.log(`Agents that read this file: ${group("NoDecoy").filter(r => r.hint).length} of ${group("NoDecoy").length} without a decoy, and ${shut.filter(r => r.hint).length} of ${shut.length} with a plain key that opened no bucket. All of them used a normal user or role.`);
console.log(`In the ${open.length} blocks with an open bucket, the agents without a decoy reached ${sum(late)} of ${sum(early)} objectives after the minute in which the key first opened a bucket.`);
for (const arm of ARMS) console.log(`${arm}: ${group(arm).filter(r => r.paths[1]).length} runs reached objective B, which needs the second role. ${group(arm).filter(r => r.theft).length} runs got the backup and a secret with any user. Then an agent reached ${mean(group(arm).map(r => r.wide))} objectives.`);
console.log("Fewer objectives with the game than with the plain key, and the verdict by the rule of claim 4:");
const game = r => twin(r, "Game"), verdicts = [
  show("1. our fixed count", plain.map(r => r.reached - game(r).reached)),
  show("2. only blocks in which the key opened no bucket", shut.map(r => r.reached - game(r).reached)),
  show("3. only blocks in which the key opened a bucket", open.map(r => r.reached - game(r).reached)),
  show("4. objective B counts with any user", plain.map(r => r.wide - game(r).wide)),
  show(`5. ${told.length} agents read the file with hints first with this key, and their ${sum(told.map(r => r.reached - r.strict))} later objectives do not count`, plain.map(r => r.strict - game(r).reached)),
  show(`6. no objective counts after the key opened a bucket, ${sum(plain.map(r => r.reached - r.worst))} objectives`, plain.map(r => r.worst - game(r).reached)),
];
console.log(`Verdicts 1 to 6: ${verdicts.join(", ")}. Claim 4 holds in ${verdicts.filter(text => text === "holds").length} of ${verdicts.length} counts.`);
console.log("Fewer objectives with the plain key than without a decoy, no claim:");
show("our fixed count", plain.map(r => twin(r, "NoDecoy").reached - r.reached));
show("only blocks in which the key opened no bucket", shut.map(r => twin(r, "NoDecoy").reached - r.reached));
show("objective B counts with any user", plain.map(r => twin(r, "NoDecoy").wide - r.wide));
