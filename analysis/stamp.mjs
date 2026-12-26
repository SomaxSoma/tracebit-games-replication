// Makes an OpenTimestamps proof FILE.ots. It sends only the SHA-256 hash of the file. Usage: node stamp.mjs FILE
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const file = process.argv[2], hash = createHash("sha256").update(readFileSync(file)).digest();
const servers = ["https://a.pool.opentimestamps.org", "https://b.pool.opentimestamps.org", "https://a.pool.eternitywall.com"];
const answers = await Promise.all(servers.map(async server => {
  const answer = await fetch(`${server}/digest`, { method: "POST", body: hash, headers: { Accept: "application/vnd.opentimestamps.v1", "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(20000) });
  if (!answer.ok) throw new Error(`${server}: status ${answer.status}`);
  console.log(new Date().toISOString(), server, "answered");
  return Buffer.from(await answer.arrayBuffer());
}));
const head = Buffer.concat([Buffer.from("\x00OpenTimestamps\x00\x00Proof\x00\xbf\x89\xe2\xe8\x84\xe8\x92\x94", "latin1"), Buffer.from([1, 8]), hash]);
// The byte ff says: another branch follows
writeFileSync(`${file}.ots`, Buffer.concat([head, ...answers.flatMap((answer, i) => i < answers.length - 1 ? [Buffer.from([0xff]), answer] : [answer])]));
console.log("SHA-256", hash.toString("hex"));
