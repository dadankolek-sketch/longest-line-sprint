// Longest-line counter: one read of the whole file, then a native LF scan over its raw bytes.
// No decoding, no split, no per-line array: the answer is two numbers tracked in one branch.
const { mkdirSync, readFileSync, readdirSync, writeFileSync } = require('node:fs');

const LF = 10;

/**
 * [longest line in bytes, how many lines have that length].
 * A line is the bytes before an LF, between two LFs, or after the last LF; a final LF closes the
 * last line and starts no new one, so "abc\n" holds one line and "\n\n\n\n\n" holds five empty ones.
 *
 * Once a line of length `max` is known, a line starting at `s` can only tie or beat it when the
 * `max` bytes at `s` hold no LF. One look at that window either proves a whole run of shorter
 * lines (jump past the last LF in it) or proves the line at `s` is at least `max` long.
 */
function countLines(buf: Buffer): [number, number] {
  const n = buf.length;
  if (n === 0) return [0, 0];
  let max = -1;
  let count = 0;
  let s = 0;
  let clean = 0;
  let tie = false;
  for (;;) {
    if (max < 0) {
      // First line: nothing is known yet, so measure it directly.
      const j = buf.indexOf(LF, s);
      if (j < 0) {
        max = n - s;
        count = 1;
        break;
      }
      max = j - s;
      count = 1;
      s = j + 1;
      clean = s;
      if (s >= n) break;
      continue;
    }
    if (s >= n) break; // a final LF starts no line
    if (tie) {
      // The line just counted tied `max`, so lines here run at the maximum: a window probe would be
      // paid for and thrown away. Measure this line directly instead, and stay here while it ties.
      const j = buf.indexOf(LF, s);
      const len = (j < 0 ? n : j) - s;
      if (len > max) {
        max = len;
        count = 1;
        tie = false;
      } else if (len === max) {
        count += 1;
      } else {
        tie = false;
      }
      if (j < 0) break;
      s = j + 1;
      clean = s;
      continue;
    }
    const e = s + max - 1;
    if (e >= n) {
      // At most `max` bytes are left; the last line can only tie when it is exactly `max` long.
      if (n - s === max && buf.indexOf(LF, s) < 0) count += 1;
      break;
    }
    // The last LF in [clean, e]: everything after it up to e is LF-free, so `clean` may jump to e+1.
    let p = buf.lastIndexOf(LF, e);
    if (p < clean) p = -1;
    if (p >= 0) {
      clean = e + 1;
      s = p + 1;
      continue;
    }
    // No LF in the window: the line at `s` is at least `max` long, so find where it really ends.
    const j = buf.indexOf(LF, s + max);
    const len = (j < 0 ? n : j) - s;
    if (len > max) {
      max = len;
      count = 1;
    } else {
      count += 1;
      tie = true;
    }
    if (j < 0) break;
    s = j + 1;
    clean = s;
  }
  return [max, count];
}

/** The answer line: longest length, one space, the count, an LF. */
function answer(buf: Buffer): string {
  const [max, count] = countLines(buf);
  return max + ' ' + count + '\n';
}

/** Directory part of a path, without node:path. */
function dirOf(p: string): string {
  const i = p.lastIndexOf('/');
  if (i < 0) return '.';
  return i === 0 ? '/' : p.slice(0, i);
}

/** File part of a path, without node:path. */
function baseOf(p: string): string {
  const i = p.lastIndexOf('/');
  return i < 0 ? p : p.slice(i + 1);
}

/** Name without its last extension, matching basename(name, extname(name)). */
function stemOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(0, i) : name;
}

/** Write into dir/file; an unwritable output directory falls back to <repo>/output/file. */
function emit(dir: string, file: string, text: string): void {
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(dir + '/' + file, text);
  } catch {
    const fallback = REPO_DIR + '/output';
    mkdirSync(fallback, { recursive: true });
    writeFileSync(fallback + '/' + file, text);
  }
}

/** The single regular file in the input directory. */
function onlyFile(dir: string): string {
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) if (entry.isFile()) return entry.name;
  throw new Error('no input file in ' + dir);
}

const REPO_DIR: string = __dirname;

function main(): void {
  const inFile = process.argv[2];
  const outFile = process.argv[3];
  if (inFile !== undefined && outFile !== undefined) {
    emit(dirOf(outFile), baseOf(outFile), answer(readFileSync(inFile)));
    return;
  }
  const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const name = onlyFile(inDir);
  emit(outDir, stemOf(name) + '.out', answer(readFileSync(inDir + '/' + name)));
}

/** Run only when this file is the entry point, so a test can require countLines without a run. */
if (require.main === module) {
  try {
    main();
  } catch (err) {
    process.exitCode = 1;
    process.stderr.write('longest-line: ' + (err instanceof Error ? err.message : String(err)) + '\n');
  }
}

module.exports = { countLines };
