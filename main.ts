// Longest-line counter: one unpooled read of the whole file, then a native LF scan over its raw bytes.
// No decoding, no split, no per-line array: the answer is two numbers tracked in one branch.
import { closeSync, fstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';

const LF = 10;

/**
 * [longest line in bytes, how many lines have that length].
 * A line is the bytes before an LF, between two LFs, or after the last LF; a final LF closes the
 * last line and starts no new one, so "abc\n" holds one line and "\n\n\n\n\n" holds five empty ones.
 */
export function countLines(buf: Buffer): [number, number] {
  const n = buf.length;
  if (n === 0) return [0, 0];
  let max = 0;
  let count = 0;
  let pos = 0;
  for (;;) {
    const nl = buf.indexOf(LF, pos);
    const len = (nl === -1 ? n : nl) - pos;
    if (len > max) {
      max = len;
      count = 1;
    } else if (len === max) {
      count += 1;
    }
    if (nl === -1) break;
    pos = nl + 1;
    if (pos === n) break;
  }
  return [max, count];
}

/** The whole file in one buffer whose byteOffset is 0: an explicit unpooled read, never a pool slice. */
function readAll(file: string): Buffer {
  const fd = openSync(file, 'r');
  try {
    const size = fstatSync(fd).size;
    const buf = Buffer.allocUnsafeSlow(size);
    let off = 0;
    while (off < size) {
      const got = readSync(fd, buf, off, size - off, off);
      if (got === 0) break;
      off += got;
    }
    return off === size ? buf : buf.subarray(0, off);
  } finally {
    closeSync(fd);
  }
}

/** The answer line: longest length, one space, the count, an LF. */
function answer(buf: Buffer): string {
  const [max, count] = countLines(buf);
  return max + ' ' + count + '\n';
}

/** Write into dir/file; an unwritable output directory falls back to <repo>/output/file. */
function emit(dir: string, file: string, text: string): void {
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, file), text);
  } catch {
    const fallback = join(REPO_DIR, 'output');
    mkdirSync(fallback, { recursive: true });
    writeFileSync(join(fallback, file), text);
  }
}

/** The single regular file in the input directory. */
function onlyFile(dir: string): string {
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) if (entry.isFile()) return entry.name;
  throw new Error('no input file in ' + dir);
}

const REPO_DIR: string = import.meta.dirname;

function main(): void {
  const inFile = process.argv[2];
  const outFile = process.argv[3];
  if (inFile !== undefined && outFile !== undefined) {
    emit(dirname(outFile), basename(outFile), answer(readAll(inFile)));
    return;
  }
  const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const name = onlyFile(inDir);
  const stem = basename(name, extname(name));
  emit(outDir, stem + '.out', answer(readAll(join(inDir, name))));
}

/** Run only when this file is the entry point, so a test can import countLines without a run. */
function isEntryPoint(): boolean {
  const self: string | undefined = import.meta.filename;
  if (self === undefined) return true;
  const arg = process.argv[1];
  if (arg === undefined) return false;
  return resolve(arg) === self;
}

if (isEntryPoint()) {
  try {
    main();
  } catch (err) {
    process.exitCode = 1;
    process.stderr.write('longest-line: ' + (err instanceof Error ? err.message : String(err)) + '\n');
  }
}
