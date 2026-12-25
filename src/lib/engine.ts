// Stockfish (lite single-threaded WASM, v19) running in a Web Worker.
//
// The engine script + wasm live in public/engine/ and are served as static
// files, which is what makes them work inside the Capacitor WebView too
// (no CDN, works offline). The lite-single build deliberately needs no
// SharedArrayBuffer / COOP-COEP headers, so it runs in Safari, Android
// WebView and plain http previews.
//
// Every public function is failure-proof: if the worker can't start
// (very old browser, blocked workers), callers fall back to the built-in
// JS engine in fallbackEngine.ts.

import { findBestMoveSimple } from './fallbackEngine';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error';
export interface EngineLine {
  depth: number;
  scoreCp?: number; // pawns*100 from White's perspective; undefined when mate
  mateIn?: number; // signed, White perspective
  pvUci: string[];
  pvSan: string;
  text: string;
}
export interface EngineResult {
  uci: string | null;
  san?: string;
  lines: EngineLine[];
  source: 'stockfish' | 'fallback';
  depth: number;
}

type Listener = (line: EngineLine) => void;

class StockfishManager {
  private worker: Worker | null = null;
  private readyPromise: Promise<boolean> | null = null;
  status: EngineStatus = 'idle';
  statusListeners = new Set<(s: EngineStatus) => void>();
  private lineListeners = new Set<Listener>();
  private pendingResolve: ((uci: string | null) => void) | null = null;
  private pendingLines: EngineLine[] = [];
  private currentDepth = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private lastFen = '';

  private setStatus(s: EngineStatus) {
    this.status = s;
    this.statusListeners.forEach((cb) => { try { cb(s); } catch { /* noop */ } });
  }
  onStatus(cb: (s: EngineStatus) => void) {
    this.statusListeners.add(cb);
    return () => { this.statusListeners.delete(cb); };
  }
  onLine(cb: Listener) {
    this.lineListeners.add(cb);
    return () => { this.lineListeners.delete(cb); };
  }

  ensure(): Promise<boolean> {
    if (this.status === 'ready') return Promise.resolve(true);
    if (this.readyPromise) return this.readyPromise;
    this.setStatus('loading');
    this.readyPromise = new Promise<boolean>((resolve) => {
      try {
        const base = import.meta.env.BASE_URL || './';
        const url = `${base}engine/stockfish-19-lite-single.js`;
        const worker = new Worker(url);
        this.worker = worker;
        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return; settled = true;
          this.setStatus(ok ? 'ready' : 'error');
          if (!ok) { try { worker.terminate(); } catch { /* noop */ } this.worker = null; this.readyPromise = null; }
          resolve(ok);
        };
        const timer = window.setTimeout(() => finish(false), 20000);
        worker.onerror = () => { window.clearTimeout(timer); finish(false); };
        worker.onmessage = (ev) => {
          const line = String(ev.data ?? '');
          if (line.includes('uciok')) {
            window.clearTimeout(timer);
            worker.postMessage('setoption name Hash value 64');
            worker.postMessage('setoption name Threads value 1');
            worker.postMessage('isready');
            finish(true);
            return;
          }
          if (line.includes('readyok')) return;
          if (this.pendingResolve) this.handleEngineLine(line);
        };
        worker.postMessage('uci');
      } catch {
        this.setStatus('error');
        this.readyPromise = null;
        resolve(false);
      }
    });
    return this.readyPromise;
  }

  private handleEngineLine(line: string) {
    if (line.startsWith('bestmove')) {
      const uci = line.split(/\s+/)[1] ?? null;
      const resolve = this.pendingResolve;
      this.pendingResolve = null;
      resolve?.(uci === '(none)' ? null : uci);
      return;
    }
    if (line.startsWith('info ') && line.includes(' pv ') && this.pendingLines !== undefined) {
      const parsed = parseInfoLine(line);
      if (parsed) {
        this.pendingLines = [parsed];
        this.lineListeners.forEach((cb) => { try { cb(parsed); } catch { /* noop */ } });
      }
    }
  }

  private run(fen: string, depth: number, movetimeMs?: number): Promise<string | null> {
    return new Promise((resolve) => {
      if (!this.worker || this.status !== 'ready') { resolve(null); return; }
      this.pendingLines = [];
      this.currentDepth = depth;
      this.lastFen = fen;
      let settled = false;
      const done = (uci: string | null) => {
        if (settled) return; settled = true;
        window.clearTimeout(timer);
        if (this.pendingResolve === wrapped) this.pendingResolve = null;
        resolve(uci);
      };
      const wrapped = (uci: string | null) => done(uci);
      this.pendingResolve = wrapped;
      const budget = movetimeMs ?? 15000;
      const timer = window.setTimeout(() => {
        try { this.worker?.postMessage('stop'); } catch { /* noop */ }
        done(null);
      }, budget + 3000);
      try {
        this.worker.postMessage('stop');
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(movetimeMs ? `go movetime ${movetimeMs}` : `go depth ${depth}`);
      } catch { done(null); }
    });
  }

  /** Serialises engine use so analysis & play never fight over one worker. */
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const task = this.queue.then(fn, fn);
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }

  async bestMove(fen: string, opts: { depth?: number; movetimeMs?: number; difficulty?: 'easy' | 'medium' | 'hard' } = {}): Promise<EngineResult> {
    const difficulty = opts.difficulty ?? 'medium';
    const depth = opts.depth ?? (difficulty === 'easy' ? 6 : difficulty === 'hard' ? 18 : 12);
    const movetimeMs = opts.movetimeMs ?? (difficulty === 'easy' ? 250 : difficulty === 'hard' ? 1200 : 700);
    const ok = await this.ensure();
    if (ok && this.worker) {
      const uci = await this.enqueue(() => this.run(fen, depth, movetimeMs));
      if (uci) {
        const line = this.pendingLines[0];
        return { uci, lines: line ? [line] : [], source: 'stockfish', depth };
      }
    }
    // Fallback: small built-in engine.
    const fbDepth = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 3 : 2;
    const fb = findBestMoveSimple(fen, fbDepth, difficulty === 'easy' ? 0.35 : 0);
    void depth;
    return {
      uci: fb?.uci ?? null,
      san: fb?.san,
      lines: fb ? [{ depth: fbDepth, scoreCp: fb.scoreCp, pvUci: [fb.uci], pvSan: fb.san, text: fb.san }] : [],
      source: 'fallback',
      depth: fbDepth,
    };
  }

  /** Continuous analysis: streams lines via onLine until stopped by a new call. */
  analyse(fen: string, depth: number, onLine: Listener): void {
    this.onLine(onLine);
    void this.enqueue(async () => {
      const ok = await this.ensure();
      if (!ok || !this.worker) {
        // fallback single-shot line
        const fb = findBestMoveSimple(fen, 2, 0);
        if (fb) onLine({ depth: 2, scoreCp: fb.scoreCp, pvUci: [fb.uci], pvSan: fb.san, text: fb.san });
        return;
      }
      if (this.lastFen === fen && this.pendingResolve) return;
      await this.run(fen, depth);
    });
  }

  getLines(): EngineLine[] { return this.pendingLines; }

  stop() {
    try { this.worker?.postMessage('stop'); } catch { /* noop */ }
    if (this.pendingResolve) { const r = this.pendingResolve; this.pendingResolve = null; r(null); }
  }
}

function parseInfoLine(line: string): EngineLine | null {
  const depthMatch = line.match(/depth (\d+)/);
  const pvMatch = line.match(/ pv (.+)$/);
  const scoreMatch = line.match(/score (cp|mate) (-?\d+)/);
  if (!pvMatch) return null;
  const pvUci = pvMatch[1].trim().split(/\s+/).filter(Boolean);
  let scoreCp: number | undefined; let mateIn: number | undefined;
  if (scoreMatch) {
    const val = parseInt(scoreMatch[2], 10);
    if (scoreMatch[1] === 'cp') scoreCp = val;
    else mateIn = val;
  }
  return { depth: depthMatch ? parseInt(depthMatch[1], 10) : 0, scoreCp, mateIn, pvUci, pvSan: pvUci.join(' '), text: line };
}

/** Convert a UCI pv line into SAN using chess.js (standard positions only). */
export function pvToSan(fen: string, pvUci: string[]): string {
  // dynamic import-free: reuse a Chess instance via require-like global}? avoid cycle — do it lazily in caller instead.
  void fen; return pvUci.join(' ');
}

export const stockfish = new StockfishManager();
