// Checks the time stamps of this project. Each proof must belong to the files of its commit and end in a public Bitcoin block (or in a promise of a time stamp server).
// The commits are in the private working repository. Without them, the program checks only the way from the hash in the proof to the Bitcoin block.
// Usage in the root of the repository: node check_stamps.mjs. It asks blockstream.info for the public data of the blocks.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
const STAMPS = [["plan.tar.ots", "9ffbe2a"], ["rules.tar.ots", "43da44f"], ["pages.tar.ots", "b5a88e6"]];
const sha = bytes => createHash("sha256").update(bytes).digest(), utc = seconds => new Date(seconds * 1000).toISOString().replace(".000", "");
for (const [file, commit] of STAMPS) {
  const proof = readFileSync(new URL(`../evidence/time_stamps/${file}`, import.meta.url));
  const files = (() => { try { return execFileSync("git", ["archive", "--format=tar", commit], { maxBuffer: 2 ** 28, stdio: "pipe" }); } catch { return null; } })();
  let at = 33; // the header has 31 bytes, one byte for the version, and one for the kind of hash
  const take = n => proof.subarray(at, at += n), digest = take(32), wanted = files ? sha(files) : digest, ends = [];
  const number = (next = () => take(1)[0]) => { let value = 0, shift = 0, byte; do { byte = next(); value += (byte & 127) * 2 ** shift; shift += 7; } while (byte & 128); return value; };
  const block = () => take(number());
  const walk = message => { for (;;) {
    const step = take(1)[0];
    if (step === 0xff) walk(message);
    else if (step === 0xf0) message = Buffer.concat([message, block()]);
    else if (step === 0xf1) { const start = block(); if (start.length === 4) ends.push(`  a time stamp server got the hash at ${utc(start.readUInt32BE())}`); message = Buffer.concat([start, message]); }
    else if (step === 0x08) message = sha(message);
    else if (step === 0x00) {
      const kind = take(8).toString("hex"), text = block();
      if (kind === "0588960d73d71901") { let i = 0; ends.push({ height: number(() => text[i++]), root: Buffer.from(message).reverse().toString("hex") }); }
      else ends.push(`  open promise of ${text.subarray(1)}`);
      return;
    } else throw new Error(`${file}: unknown step ${step}`);
  } };
  walk(digest);
  console.log(`${file}, commit ${commit}, SHA-256 ${wanted.toString("hex")}`);
  if (!digest.equals(wanted) || at !== proof.length) throw new Error(`${file} does not belong to commit ${commit}.`);
  console.log(files ? "  the proof belongs to the files of this commit" : "  the files of this commit are not public");
  for (const end of ends) {
    if (typeof end === "string") { console.log(end); continue; }
    const id = await (await fetch(`https://blockstream.info/api/block-height/${end.height}`)).text(), { merkle_root, timestamp } = await (await fetch(`https://blockstream.info/api/block/${id}`)).json();
    if (merkle_root !== end.root) throw new Error(`Block ${end.height} has another Merkle root.`);
    console.log(`  Bitcoin block ${end.height} of ${utc(timestamp)} contains the hash (Merkle root ${end.root})`);
  }
}
