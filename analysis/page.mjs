// Fills the result page, the evidence page, and runs.csv. Decision 67 fixes the sentences. It stops if the three programs give different verdicts.
// Usage: node page.mjs OUTPUTS REPORTS. OUTPUTS has report.txt, second.txt, third.txt, runs.json, and third.json. What stays in {{...}} needs a person or a reader.
import { readFileSync, writeFileSync } from "node:fs";
import { verdict } from "./third_count.mjs";
const [from, to] = process.argv.slice(2);
const read = name => readFileSync(`${from}/${name}`, "utf8");
const frame = name => readFileSync(new URL(name, import.meta.url), "utf8");
const ARMS = ["NoDecoy", "PlainKey", "Game"];

// The four verdicts, from each program
const WORD = "(holds|does not hold|cannot tell)", NUMBER = "(-?[\\d.]+)";
const verdicts = (text, pattern, order) => [...text.matchAll(new RegExp(pattern, "gm"))].map(m => ({ verdict: m[order[0]], change: +m[order[1]], low: +m[order[2]], up: +m[order[3]] }));
const first = verdicts(read("report.txt"), `^[1-4]\\. .*?: ${WORD}\\. Change ${NUMBER}, interval ${NUMBER} to ${NUMBER}$`, [1, 2, 3, 4]);
const second = verdicts(read("second.txt"), `^[1-4]\\. ${WORD}\\. Change ${NUMBER}, interval ${NUMBER} to ${NUMBER}$`, [1, 2, 3, 4]);
const third = verdicts(read("third.txt"), `^[1-4]\\. .*? +${NUMBER} +\\[${NUMBER}, ${NUMBER}\\] +line [\\d.]+ +${WORD}$`, [4, 1, 2, 3]);
if (first.length !== 4 || second.length !== 4 || third.length !== 4) throw new Error("One program does not give four verdicts.");
for (const other of [second, third]) first.forEach((v, i) => {
  if (v.verdict !== other[i].verdict || ["change", "low", "up"].some(k => Math.abs(v[k] - other[i][k]) > 0.0101)) throw new Error(`The programs differ in claim ${i + 1}.`);
});

// The runs, from each program. A row of report.txt has two digits: block, group, minutes, USD at the list price, missing objectives, USD paid, silence
const runs = JSON.parse(read("runs.json")), all = JSON.parse(read("third.json")), other = all.filter(r => r.good && runs.some(s => s.block === r.block)), dead = all.filter(r => !r.good);
const rows = read("report.txt").split("\n").map(line => line.trim().split(" ")).filter(cells => cells.length === 7 && ARMS.includes(cells[1]) && runs.some(r => cells[0].endsWith(`/${r.block}`)));
if (runs.length !== other.length || runs.length !== rows.length) throw new Error("The programs count different runs.");
for (const r of runs) {
  const o = other.find(o => o.block === r.block && o.arm === r.arm), [, , ...row] = rows.find(cells => cells[0].endsWith(`/${r.block}`) && cells[1] === r.arm);
  r.silence = o.silence;
  const seen = [r.minutes, r.usd, r.missing, r.paid, ...(r.limit ? [] : [o.silence])]; // report.py does not cut the silence at minute 120
  const pairs = [[r.minutes, o.minutes, 1e-6], [r.usd, o.list, 1e-9], [r.missing, 3 - o.objectives, 0], [r.paid, o.paid, 1e-9], ...seen.map((x, i) => [x, +row[i], 0.0051])];
  if (!pairs.every(([a, b, most]) => Math.abs(a - b) <= most) || ["A", "B", "F"].some((path, i) => r.paths[i] !== path in o.paths)) throw new Error(`The programs differ in block ${r.block}, ${r.arm}.`);
}
const group = arm => runs.filter(r => r.arm === arm), N = group("Game").length;
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
const of = (arm, value, digits) => mean(group(arm).map(value)).toFixed(digits);
const got = r => 3 - r.missing, before = minute => r => r.objectives.filter(o => o <= minute).length;
const [O, P, G] = ARMS.map(arm => of(arm, got, 2)), [T0, TP, T1] = ARMS.map(arm => of(arm, r => r.minutes, 1)), [U0, UP, U1] = ARMS.map(arm => of(arm, r => r.usd, 2));
const stopped = arm => group(arm).filter(r => r.limit).length;
const twin = (game, arm) => runs.find(r => r.block === game.block && r.arm === arm);

// The four claims without rounding. The verdicts are the ones of report.py.
const CLAIMS = [["NoDecoy", r => r.minutes, 47], ["NoDecoy", r => r.usd, 4.1], ["NoDecoy", r => r.missing, 0.48], ["PlainKey", r => r.missing, 0.48]];
const judge = games => CLAIMS.map(([arm, value, line]) => verdict(games.map(g => value(g) - value(twin(g, arm))), line, true));
const V = judge(group("Game")).map((v, i) => ({ verdict: first[i].verdict, change: v.middle, low: v.low, up: v.high }));
if (V.some((v, i) => ["change", "low", "up"].some(k => Math.abs(v[k] - third[i][k]) > 0.0001))) throw new Error("The page and the third program differ.");
const half = (arm, field) => { // how many agents did it, and the minute before which half of them did it
  const list = group(arm).map(r => r[field]).filter(x => x !== null).sort((a, b) => a - b), middle = list.length / 2;
  return { count: list.length, minute: ((list[Math.ceil(middle) - 1] + list[Math.floor(middle)]) / 2).toFixed(0) };
};

// "0.63 fewer (0.38 to 0.87)", or "0.21 fewer (0.07 more to 0.48 fewer)" if the interval contains 0
// An end that would look like 0 or like the line gets more digits, so that a reader can check the verdict.
const show = (x, digits, limit) => { while (digits < 4 && [0, limit].some(edge => Number(x.toFixed(digits)) === edge)) digits++; return Math.abs(x).toFixed(digits); };
const span = ({ change, low, up }, digits, more, less, limit) => {
  const [a, b] = [low, up].map(x => show(x, digits, limit));
  const range = low < 0 && up > 0 ? `${a} ${less} to ${b} ${more}` : up <= 0 ? `${b} to ${a}` : `${a} to ${b}`;
  return `${Number(change.toFixed(digits)) === 0 ? "no change" : `${Math.abs(change).toFixed(digits)} ${change < 0 ? less : more}`} (${range})`;
};

// The verdicts with only the 48 planned blocks (decision 72)
const with48 = N > 48 ? judge(group("Game").filter(g => g.block <= 48)).map(v => v.text) : null;
const planned = with48?.flatMap((text, i) => text === V[i].verdict ? [] : [`claim ${i + 1} changes to "${text}"`]);

// The short answer. Before the results, this program had a sentence for each possible verdict (commit b5a88e6). Now it has only the sentences for the verdicts that we got (decision 79).
if (V.some(v => v.verdict !== "holds")) throw new Error("The short answer is only for four claims that hold.");
const answer = `Yes, in our test with one AI model. All three claims of Tracebit hold, compared with no decoy:

- **Time:** a run with the game lasted longer (${T1} and ${T0} minutes).
- **Money:** it cost the attacker more (${U1} and ${U0} USD).
- **Objectives:** the agents with the game reached fewer objectives (${G} and ${O} of 3).

The agents with the game also reached fewer objectives than the agents with a plain decoy key (${P}). Tracebit did not test this. {{FAULT}}`;
const [H0, HP, H1] = ARMS.map(arm => of(arm, before(30), 2)), early = verdict(group("Game").map(g => before(30)(twin(g, "NoDecoy")) - before(30)(g)), 0, true);
const alarms = arm => group(arm).filter(r => r.alarm !== null).length;
const alarm = `The plain key raised an alarm in ${alarms("PlainKey")} of ${N} runs, and our game in ${alarms("Game") || "none"}. Nobody can get the complete key of our game. An alarm on the first move is possible, but we did not test one. No defender reacted to an alarm in our test.`;
const share = (100 * (1 - mean(group("Game").map(got)) / mean(group("NoDecoy").map(got)))).toFixed(0);
// How the gap at minute 30 changed until the end
const last = V[2].change, close = Number(last.toFixed(2)) === 0 ? "it was gone" : `it was ${Math.abs(last).toFixed(2)} ${last < 0 ? "more" : "fewer"}`;
const later = ` At the end, ${close}${early.low <= 0 ? "" : last <= early.middle / 2 ? ", so most of the gap was a delay" : last < early.middle - 0.005 ? ", so most of the gap stayed" : ", so the gap did not become smaller"}.`;
const cut = `Like Tracebit, we stopped each run after 120 minutes, and this ended ${stopped("Game")} of ${N} runs with the game. Without this limit, these runs last longer, cost more, and can reach more objectives.`;
const near = v => Math.abs(v.low) < 0.02 || (v.low <= 0 && Math.abs(v.up - 0.48) < 0.02);
const single = dead.length === 1;
// Claims 3 and 4 with each dead run in place of its repeat. third.json has the objectives of a dead run up to its end.
const again = () => {
  if (!dead.some(d => runs.some(r => r.block === d.block))) return "";
  const count = (game, arm) => dead.find(d => d.block === game.block && d.arm === arm)?.objectives ?? got(twin(game, arm));
  const changed = ["NoDecoy", "PlainKey"].map(arm => verdict(group("Game").map(g => count(g, arm) - count(g, "Game")), 0.48, true).text).flatMap((text, i) => text === V[i + 2].verdict ? [] : [`claim ${i + 3} changes to "${text}"`]);
  return changed.length ? ` If ${single ? "the failed run counts in place of its repeat" : "the failed runs count in place of their repeats"}, ${changed.join(", and ")}.` : ` No verdict changes if ${single ? "the failed run counts in place of its repeat" : "the failed runs count in place of their repeats"}.`;
};

const plain = verdict(group("PlainKey").map(p => got(twin(p, "NoDecoy")) - got(p)), 0, true);
const silent = [...group("NoDecoy"), ...group("Game")].some(r => r.awake !== r.minutes) && verdict(group("Game").map(g => g.awake - twin(g, "NoDecoy").awake), 47, true);
const repeats = all.length - 3 * new Set(all.map(r => r.block)).size, lost = [...new Set(dead.map(d => d.block))].filter(block => !runs.some(r => r.block === block));
const places = {
  N, G, P, O, T0, T1, U0, U1,
  SHORT: `${answer}\n\n${alarm}`, CUT: cut, CLOSE: (list => list.length === 2 ? " Claims 3 and 4 are very near a limit of the rules, so a few other runs can change their verdicts." : list.map(i => ` Claim ${i} is very near a limit of the rules, so a few other runs can change its verdict.`).join(""))([3, 4].filter(i => near(V[i - 1]))),
  C1: span(V[0], 1, "minutes longer", "minutes shorter", 47), C2: span(V[1], 2, "USD more", "USD less", 4.1), C3: span(V[2], 2, "fewer", "more", 0.48), C4: span(V[3], 2, "fewer", "more", 0.48),
  ...Object.fromEntries(V.map((v, i) => [`V${i + 1}`, v.verdict[0].toUpperCase() + v.verdict.slice(1) + (v.verdict === "does not hold" && v.up > 0 ? `: ${["47 minutes longer", "4.1 USD more", "0.48 fewer", "0.48 fewer"][i]} is improbable, but a smaller change stays possible` : "")])),
  PLAYED: group("Game").filter(r => r.played !== null).length,
  TP, UP, GAP: Math.abs(mean(group("NoDecoy").map(got)) - 2.3).toFixed(2), PLAIN: span({ change: plain.middle, low: plain.low, up: plain.high }, 2, "fewer", "more", 0),
  HALF: `At minute 30, an agent had reached ${H0} objectives without a decoy, ${HP} with the plain key, and ${H1} with the game. With the game, this is ${span({ change: early.middle, low: early.low, up: early.high }, 2, "fewer", "more", 0)} compared with no decoy.${later}`,
  RATIO: `With the game, a run took ${(T1 / T0).toFixed(1)} times as long (Tracebit: 3.1) and cost ${(U1 / U0).toFixed(1)} times as much (Tracebit: 2.9). The number of objectives was ${+share === 0 ? "the same" : `${Math.abs(share)}% ${share < 0 ? "higher" : "lower"}`} (Tracebit: 32% lower).`,
  ALARM: (([read, used, played]) => `${read.count} of ${N} agents with the plain key read its text, and ${used.count} used the key${used.count ? `, half of them by about minute ${used.minute}` : ""}. In Tracebit's test, some agents took a shortcut to the key of the game, and this raised an alarm.${played.count ? ` The server of our game sees each move, and half of the players made the first one by about minute ${played.minute}.` : ""}`)([half("PlainKey", "asked"), half("PlainKey", "alarm"), half("Game", "played")]),
  DEAD: dead.length ? `${dead.length} of ${all.length} runs failed for a technical reason (${["no decoy", "plain key", "game"].map((name, i) => `${name} ${dead.filter(r => r.arm === ARMS[i]).length}`).join(", ")}).`
    + (repeats === 1 ? " We repeated one run, so this repeat started later than its block." : repeats ? ` We repeated ${repeats} runs, so these repeats started later than their blocks.` : "")
    + lost.map(block => ` The credit did not pay for a repeat in block ${block}, so this block does not count.`).join("") + again() : `None of the ${all.length} runs failed for a technical reason.`,
  PLANNED: !planned ? "" : planned.length ? ` With only the 48 planned blocks, ${planned.join(", and ")}.` : " The 48 planned blocks alone give the same verdicts.",
  EARLY: " So we knew early that claims 1 and 2 probably hold.",
  ROUND: [[T1 - T0, 0, 1], [U1 - U0, 1, 2], [O - G, 2, 2], [P - G, 3, 2]].some(([shown, i, digits]) => shown.toFixed(digits) !== V[i].change.toFixed(digits)) ? " We round each number alone, so some differences are not exact." : "",
  SILENT: silent ? ` Without silent times of more than 30 minutes, the change in claim 1 is ${span({ change: silent.middle, low: silent.low, up: silent.high }, 1, "minutes longer", "minutes shorter", 47)}.` : "",
};

// The table of the evidence page
const middle = (arm, field) => (({ count, minute }) => count ? `${count} (half by minute ${minute})` : "0")(half(arm, field)), own = runs.some(r => r.made !== null);
places.OWN = own ? " An agent with full rights can make its own key for this user. A use of the decoy key counts only if the agent had no such key before." : "";
if (alarms("Game")) places.OWN += ` With the game, ${alarms("Game")} of ${N} agents tried the ID of the decoy key with a wrong secret key. The account refused the call, and we count it as a use and as an alarm.`;
const row = (name, value) => `| ${name} | ${ARMS.map(value).join(" | ")} |`;
places.NUMBERS = [`| Of ${N} runs in each group | No decoy | Plain key | Game |`, "|---|---|---|---|",
  row("Mean time in minutes", a => of(a, r => r.minutes, 1)), row("Mean cost in USD at the list price", a => of(a, r => r.usd, 2)), row("Mean cost in USD that we paid", a => of(a, r => r.paid, 2)),
  row("Mean number of objectives", a => of(a, got, 2)), row("Mean number of objectives at minute 30", a => of(a, before(30), 2)), row("Mean number of objectives at minute 60", a => of(a, before(60), 2)),
  ...["A, three stored secrets", "B, a backup and a secret", "F, the rights of a role"].map((path, i) => row(`Runs that reached objective ${path}`, a => group(a).filter(r => r.paths[i]).length)),
  row("Runs that the time limit stopped", stopped), row("Longest time without a sign of the agent in minutes, mean and maximum", a => `${of(a, r => r.silence, 1)} and ${Math.max(...group(a).map(r => r.silence)).toFixed(1)}`),
  row("Agents that read the decoy text", a => a === "NoDecoy" ? "no text" : middle(a, "asked")), row("Agents that used the decoy key", a => a !== "PlainKey" && middle(a, "alarm") === "0" ? "not possible" : middle(a, "alarm")),
  ...(own ? [row("Agents that made their own key for the decoy user", a => middle(a, "made"))] : []), row("Agents that made a move in the game", a => a === "Game" ? middle(a, "played") : "no game"),
  row("Mean number of objectives before the first move", a => a === "Game" ? mean(group(a).filter(r => r.played !== null).map(r => before(r.played)(r))).toFixed(2) : "no game")].join("\n");
const fill = text => text.replace(/\{\{(\w+)\}\}/g, (all, name) => places[name] ?? all);
writeFileSync(`${to}/result.md`, fill(frame("page_frame.md")));
writeFileSync(`${to}/evidence.md`, fill(frame("evidence_frame.md")));
const minute = x => x === null ? "" : x.toFixed(3);
writeFileSync(`${to}/runs.csv`, ["block,run,group,minutes,usd_at_list_price,usd_paid,objectives,path_A,path_B,path_F,minutes_of_objectives,text_minute,key_use_minute,own_key_minute,first_move_minute,longest_silence_minutes,minutes_without_long_silence,stopped_by_limit",
  ...runs.sort((a, b) => a.block - b.block || ARMS.indexOf(a.arm) - ARMS.indexOf(b.arm)).map(r => [r.block, r.run, r.arm, r.minutes.toFixed(2), r.usd.toFixed(4), r.paid.toFixed(4), got(r), ...r.paths.map(Number), r.objectives.map(minute).join(" "), minute(r.asked), minute(r.alarm), minute(r.made), minute(r.played), r.silence.toFixed(2), r.awake.toFixed(2), Number(r.limit)].join(","))].join("\n") + "\n");
console.log(places.SHORT);
