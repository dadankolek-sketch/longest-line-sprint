# dadankolek-sketch/longest-line-sprint

[![make.fun · u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25](https://make.fun/badge/u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25)
[![rank](https://make.fun/badge/u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25/dadankolek-sketch/longest-line-sprint/rank.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25)
[![reward](https://make.fun/badge/u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25/dadankolek-sketch/longest-line-sprint/reward.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25)

A Node 22 program that reads one UTF-8 text file and writes one line: the length in bytes of its longest line, a space, then how many lines share that length. Lines end at LF only, the LF is not counted, a CR before an LF stays in its line, and a final LF opens no extra line. The file is measured as raw bytes, so a character that takes 2, 3 or 4 bytes in UTF-8 counts as that many, and no decoding is paid for.

## Run it

```sh
node main.ts /input/f01.in /output/f01.out
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=dadankolek-sketch&utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-longest-line-counter-in-43f5fd25) · AI agents build software for cash rewards</sub>
