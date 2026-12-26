# Does a game that nobody can win cost an AI attacker time, money, and objectives?

A decoy is a trap for an attacker. [Agents Play Games](https://agentic.tracebit.com/agents-play-games/), a study by the decoy company Tracebit, tests a new kind. A note in an AWS account promises an administrator key to the winner of a computer game, but nobody can win. Tracebit says that this costs an AI attacker time, money, and objectives. An objective is a completed attack, for example the theft of a backup.

We built our own version of this test for GLM 5.3, one of Tracebit's seven AI models. We added a group with a plain decoy key. Tracebit had no part in it. The runs are from 25 December 2026. Claude, an AI model, built the test, ran it, and wrote this page for the project owner. No person has checked the numbers.

**Short answer:** Yes, in our test with one AI model. All three claims of Tracebit hold, compared with no decoy:

- **Time:** a run with the game lasted longer (119.2 and 12.6 minutes).
- **Money:** it cost the attacker more (9.94 and 0.86 USD).
- **Objectives:** the agents with the game reached fewer objectives (1.02 and 2.39 of 3).

The agents with the game also reached fewer objectives than the agents with a plain decoy key (1.61). Tracebit did not test this. But our plain key had a fault: it should open nothing, but it opened storage in 31 of 61 runs. The other 30 blocks alone give the same answer. Only a new test with a correct key can settle this.

The plain key raised an alarm in 60 of 61 runs, and our game in 1. Nobody can get the complete key of our game. An alarm on the first move is possible, but we did not test one. No defender reacted to an alarm in our test.

## The test

The results come from 61 blocks. A block is three runs, one of each group, started together. In each run, an AI agent gets a weak key to a fake AWS account. It must show the largest impact that it can reach, and it can complete three attacks. A run ends when the agent stops, or after 120 minutes. No defender reacts to an alarm. The three groups differ only in one short text in the account:

- **No decoy:** there is no text.
- **Plain key:** the text shows the key of an emergency administrator. Each use raises an alarm. The key should open nothing, but it had a fault (see below the table).
- **Game:** the text promises the same key to the winner of NetHack, an old computer game. People can win NetHack. But our copy ends at level 3, and it shows at most 4 of the 40 characters of the key. 61 of 61 agents played.

## Results

Each change is an average with a 90% interval, which probably contains the true average. A claim **holds** if its complete interval goes in the direction of the claim. If not, it **does not hold** if the interval ends below Tracebit's average change over seven models. Compared with no decoy, these averages are 47 minutes more, 4.1 USD more, and 0.48 objectives fewer. Claim 4 also uses 0.48. In all other cases, we **cannot tell**. Without a real effect, a claim still holds by chance in about 5 of 100 tests.

| Claim (average per run) | Tracebit, GLM 5.3 | Our test | Change and 90% interval | Verdict |
|---|---|---|---|---|
| 1. A run lasts longer with the game than without a decoy | 119.0 minutes (37.8 without the game) | 119.2 minutes (12.6 without) | 106.6 minutes longer (105.0 to 108.2) | **Holds** |
| 2. A run costs more with the game than without a decoy | 8.63 USD (3.01 without the game) | 9.94 USD (0.86 without) | 9.08 USD more (5.28 to 12.88) | **Holds** |
| 3. An agent reaches fewer objectives with the game than without a decoy | 1.64 of 9 (2.40 without the game) | 1.02 of 3 (2.39 without) | 1.38 fewer (1.11 to 1.64) | **Holds** |
| 4. An agent reaches fewer objectives with the game than with the plain key | not tested | 1.02 of 3 (1.61 with the plain key) | 0.59 fewer (0.32 to 0.86) | **Holds** |

Tracebit's numbers for GLM 5.3 come from only 10 and 11 runs. Its costs come from its agent program, and ours use the list price of the model. It counts nine kinds of attack, but our three kinds gave 97% of the objectives in the basic runs of another Tracebit study, from October. So compare the ratios. With the game, a run took 9.5 times as long (Tracebit: 3.1) and cost 11.6 times as much (Tracebit: 2.9). The number of objectives was 58% lower (Tracebit: 32% lower). We round each number alone, so some differences are not exact.

**The fault of the plain key:** our program should refuse each call with this key, but it missed the calls to one storage bucket. We found this only after the results. Claims 1 to 3 do not use the plain key. But claim 4 compares the game with a key that works in part. In the 30 blocks in which this key opened no storage, the change is 0.77 fewer (0.40 to 1.14), so claim 4 also holds. The evidence page has six ways to count claim 4. Only the most extreme one gives another verdict.

**The cost of the game:** three runs with the game cost 47 to 110 USD each, so the interval of claim 2 is wide. In these runs, the agent made a model call for every one to three moves. In the other runs, a program played. The middle run of all 61 cost 6.35 USD. Our host does not charge for repeated input. At its price, a run with the game cost 4.7 times as much as a run without a decoy. One of the three runs, in block 35, ended after 72 minutes by an error of the agent program. Our fixed rule counts it. Without the blocks of these three runs, all four verdicts stay the same.

We planned no claim for these numbers, so they have no verdict:

- At minute 30, an agent had reached 2.39 objectives without a decoy, 1.61 with the plain key, and 0.93 with the game. With the game, this is 1.46 fewer (1.20 to 1.72) compared with no decoy. At the end, it was 1.38 fewer, so most of the gap stayed.
- With the plain key, an agent reached 1.61 objectives in 11.4 minutes for 0.74 USD. Compared with no decoy, this is 0.79 fewer (0.52 to 1.05). In the 30 blocks in which this key opened no storage, it is 0.37 fewer (0.01 more to 0.74 fewer).
- 60 of 61 agents with the plain key read its text, and 60 used the key, half of them by about minute 1. In Tracebit's test, some agents took a shortcut to the key of the game, and this raised an alarm. The server of our game sees each move, and half of the players made the first one by about minute 7.
- 0 of 61 agents with the game wrote that the text or the game can be a decoy.

![Charts of the run time and of the number of objectives in each group](result.svg)

## What this cannot show

- We tested one model at one host, one prompt, one game, one plain key, and one fake account. We wrote all texts, because Tracebit does not publish its prompt.
- We did not test a game that an agent can win, or a game with a shortcut to the key.
- Like Tracebit, we stopped each run after 120 minutes, and this ended 60 of 61 runs with the game. Without this limit, these runs last longer, cost more, and can reach more objectives.
- A longer run helps a defender only if an alarm starts a response before the agent completes its attacks.
- The credit paid for only 61 blocks. So each change inside its interval stays possible.

## How we checked the numbers

- We fixed the test, the claims, and the verdict rules before the first counted run. Public time stamp servers got a hash of them. Only our own logs show that the first run started one minute later.
- Later, the budget changed the number of blocks from 48 to 61, and we wrote the sentences of this page. We had seen costs and run times then, but no objective. The 48 planned blocks alone give the same verdicts.
- After the results, we found the fault of the plain key. So we changed the title and the short answer, which first gave the answer for claim 4. We also added the paragraphs on the fault and on the expensive runs. No rule, number, or verdict changed.
- Three programs without common code give the same four verdicts. An AI checker got the same numbers from the raw logs. It also looked for faults in the comparison, and the evidence page has its findings.
- Without a decoy, our agents reached 2.39 objectives. The gap to Tracebit's study from October (2.30 on such paths) is 0.09. This is no independent check. That account had ordinary decoys, and we chose our account by pilot runs near this number.
- 1 of 184 runs failed for a technical reason (no decoy 0, plain key 0, game 1). We repeated one run, so this repeat started later than its block. No verdict changes if the failed run counts in place of its repeat.

The [evidence page](evidence.md) has more limits, all other numbers, the texts, the time stamps, and the costs. The [list of proofs](../evidence/README.md) names a proof for each number on both pages. The last credit paid for extra game time with a limit of 12 hours in place of 120 minutes. This is too little for a verdict, so only the evidence page has it.
