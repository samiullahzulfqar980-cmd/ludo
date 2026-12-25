#!/usr/bin/env node
/**
 * Re-download the Stockfish lite-single WASM engine used by this app
 * (public/engine/stockfish-19-lite-single.js + .wasm) from the npm
 * `stockfish` package and extract only those two files (+ GPL licence).
 *
 * The full npm tarball is ~150 MB (it also contains the 99 MB full-strength
 * engine); only the ~1.8 MB lite-single build is kept. That build was
 * chosen because it is single-threaded: it needs no SharedArrayBuffer and
 * no COOP/COEP headers, so it runs in Safari, Android WebView and Capacitor.
 *
 * Usage: npm run engine:fetch
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '19.0.2';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const destDir = join(root, 'public', 'engine');
const tmp = mkdtempSync(join(tmpdir(), 'stockfish-'));

try {
  console.log(`Downloading stockfish@${VERSION} from npm (this tarball is large, ~150 MB)…`);
  execFileSync('npm', ['pack', `stockfish@${VERSION}`, '--silent'], { cwd: tmp, stdio: 'inherit' });
  const tgz = readdirSync(tmp).find((f) => f.endsWith('.tgz'));
  if (!tgz) throw new Error('npm pack produced no tarball');
  execFileSync('tar', ['-xzf', join(tmp, tgz), '-C', tmp,
    'package/bin/stockfish-19-lite-single.js',
    'package/bin/stockfish-19-lite-single.wasm',
    'package/Copying.txt'], { stdio: 'inherit' });
  for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm', 'Copying.txt']) {
    const src = join(tmp, 'package', f === 'Copying.txt' ? 'Copying.txt' : join('bin', f));
    if (!existsSync(src)) throw new Error(`Missing ${src} in tarball`);
    copyFileSync(src, join(destDir, f));
    console.log('installed public/engine/' + f);
  }
  console.log('Done. Run `npm run build` (these files are copied from public/ at build time).');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
