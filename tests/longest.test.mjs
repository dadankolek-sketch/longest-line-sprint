// Tests for the longest-line counter. Every case calls the same countLines main.ts runs.
// Run: node --test tests/longest.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { countLines } = require('../main.ts');

const REPO = join(import.meta.dirname, '..');
const MAIN = join(REPO, 'main.ts');
const TMP = mkdtempSync(join(import.meta.dirname, '.tmp-'));
after(() => rmSync(TMP, { recursive: true, force: true }));

/** A deliberately different reading of the same rule: a byte loop that keeps the running line length. */
function reference(buf) {
  if (buf.length === 0) return [0, 0];
  let max = 0;
  let count = 0;
  let len = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === 10) {
      if (len > max) {
        max = len;
        count = 1;
      } else if (len === max) {
        count += 1;
      }
      len = 0;
    } else {
      len += 1;
    }
  }
  if (buf[buf.length - 1] !== 10) {
    if (len > max) {
      max = len;
      count = 1;
    } else if (len === max) {
      count += 1;
    }
  }
  return [max, count];
}

function check(text, want) {
  const buf = Buffer.isBuffer(text) ? text : Buffer.from(text, 'utf8');
  assert.deepEqual(countLines(buf), want);
  assert.deepEqual(reference(buf), want, 'reference disagrees with the expected answer');
}

test('two lines of three bytes', () => {
  check('abc\ndef', [3, 2]);
});

test('a final LF closes the last line and starts none', () => {
  check('abc\n', [3, 1]);
  check('abc\ndef\n', [3, 2]);
  check('\n', [0, 1]);
});

test('five LFs are five empty lines', () => {
  check('\n\n\n\n\n', [0, 5]);
});

test('an empty input is no line at all', () => {
  check(Buffer.alloc(0), [0, 0]);
});

test('a lone CR inside a line does not end it', () => {
  check('ab\rcd\nef', [5, 1]);
  check('ab\rcd', [5, 1]);
});

test('a CR before an LF is one byte of its line', () => {
  check('naïve café\r\n', [13, 1]);
  check('naïve café\r\nabcdefghijklm\n', [13, 2]);
});

test('multi-byte characters count by bytes, not characters', () => {
  check('日\nabc', [3, 2]);
  check('😀\nxx', [4, 1]);
  check('é\nab', [2, 2]);
});

test('a single line with no LF', () => {
  check('hello world', [11, 1]);
});

test('the longest line last, with no LF after it', () => {
  check('a\nbb\ncccc', [4, 1]);
});

test('100 KB of LFs only: every line empty, and every LF counts', () => {
  const buf = Buffer.alloc(102400, 10);
  assert.deepEqual(countLines(buf), [0, 102400]);
  assert.deepEqual(reference(buf), [0, 102400]);
});

test('6 MB of ~290,000 short lines matches the reference', () => {
  let s = 0x12345678;
  const rnd = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s;
  };
  const lines = 290000;
  const lens = new Uint8Array(lines);
  let total = 0;
  for (let i = 0; i < lines; i++) {
    const len = rnd() % 41;
    lens[i] = len;
    total += len + 1;
  }
  const buf = Buffer.allocUnsafe(total);
  let o = 0;
  for (let i = 0; i < lines; i++) {
    const len = lens[i];
    for (let j = 0; j < len; j++) buf[o++] = 32 + (rnd() % 95);
    buf[o++] = 10;
  }
  assert.ok(buf.length > 5.5e6 && buf.length < 6.5e6, `buffer is ${buf.length} bytes`);
  const got = countLines(buf);
  assert.deepEqual(got, reference(buf));
  assert.equal(got[0], 40);
  assert.ok(got[1] > 1000, `only ${got[1]} lines tie the longest`);
});

test('7 MB on one line with no LF', () => {
  const buf = Buffer.alloc(7 * 1024 * 1024, 120);
  assert.deepEqual(countLines(buf), [7340032, 1]);
  assert.deepEqual(reference(buf), [7340032, 1]);
});

test('positional arguments win: node main.ts <in> <out>', () => {
  const dir = join(TMP, 'pos');
  mkdirSync(dir, { recursive: true });
  const inFile = join(dir, 'x.in');
  const outFile = join(dir, 'x.out');
  writeFileSync(inFile, 'hello\nworld!!');
  const r = spawnSync(process.execPath, [MAIN, inFile, outFile], { cwd: REPO, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(outFile, 'utf8'), '7 1\n');
});

test('directory mode: MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR, stem kept, dirs created', () => {
  const inDir = join(TMP, 'in');
  mkdirSync(inDir, { recursive: true });
  writeFileSync(join(inDir, 'f07.in'), 'a\nbbbb\ncc\n');
  const outDir = join(TMP, 'deep', 'nested', 'out');
  const r = spawnSync(process.execPath, [MAIN], {
    cwd: REPO,
    encoding: 'utf8',
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(outDir, 'f07.out'), 'utf8'), '4 1\n');
});

test('no input file: non-zero exit and a message on stderr', () => {
  const inDir = join(TMP, 'empty');
  mkdirSync(inDir, { recursive: true });
  const r = spawnSync(process.execPath, [MAIN], {
    cwd: REPO,
    encoding: 'utf8',
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: join(TMP, 'empty-out') },
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /input/i);
});

test('fuzz: 20,000 random buffers agree with the reference', () => {
  let s = 0x9e3779b9;
  const rnd = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s;
  };
  const alphabet = [65, 66, 67, 68, 13, 32, 0, 0xff];
  for (let i = 0; i < 20000; i++) {
    const len = rnd() % 401;
    const p = 0.02 + (rnd() % 49) / 100;
    const buf = Buffer.allocUnsafe(len);
    for (let k = 0; k < len; k++) {
      buf[k] = rnd() / 4294967296 < p ? 10 : alphabet[rnd() % alphabet.length];
    }
    const got = countLines(buf);
    const want = reference(buf);
    assert.equal(got[0], want[0], `case ${i} length: ${JSON.stringify(buf.toString('latin1'))}`);
    assert.equal(got[1], want[1], `case ${i} count: ${JSON.stringify(buf.toString('latin1'))}`);
  }
});
