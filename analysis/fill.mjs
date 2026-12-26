// Fills the places {{NAME}} on a page by hand-written texts. It stops if a text has no place, and it lists the places that stay open.
// Usage: node fill.mjs PAGE TEXTS.json
import { readFileSync, writeFileSync } from "node:fs";
const [page, texts] = process.argv.slice(2);
let words = readFileSync(page, "utf8");
for (const [name, text] of Object.entries(JSON.parse(readFileSync(texts, "utf8")))) {
  if (!words.includes(`{{${name}}}`)) throw new Error(`No place {{${name}}} on this page.`);
  words = words.replaceAll(`{{${name}}}`, () => text);
}
writeFileSync(page, words);
console.log("Open places:", words.match(/\{\{\w+\}\}/g) ?? "none");
