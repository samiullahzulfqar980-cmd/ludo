import { Chess, type Square } from 'chess.js';

// A small self-contained alpha-beta engine. Used when Stockfish WASM can't
// start (private-mode browsers, very old WebViews) and for variants that
// standard UCI Stockfish doesn't speak. Never blocks the UI thread for long:
// depths are capped at 3.

const VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Simple piece-square tables (white perspective, a8..h1 order matches chess.js board())
const PST: Record<string, number[]> = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};

function evaluate(chess: Chess): number {
  const board = chess.board();
  let score = 0;
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const cell = board[r][f];
    if (!cell) continue;
    const idx = cell.color === 'w' ? r * 8 + f : (7 - r) * 8 + f;
    const v = VALUES[cell.type] + (PST[cell.type]?.[idx] ?? 0);
    score += cell.color === 'w' ? v : -v;
  }
  return score;
}

function orderedMoves(chess: Chess) {
  const moves = chess.moves({ verbose: true });
  return moves.sort((a, b) => {
    const av = (a.captured ? VALUES[a.captured] * 10 - VALUES[a.piece] : 0) + (a.promotion ? 900 : 0);
    const bv = (b.captured ? VALUES[b.captured] * 10 - VALUES[b.piece] : 0) + (b.promotion ? 900 : 0);
    return bv - av;
  });
}

function search(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (depth === 0 || chess.isGameOver()) {
    if (chess.isCheckmate()) return chess.turn() === 'w' ? -100000 - depth : 100000 + depth;
    if (chess.isDraw() || chess.isStalemate()) return 0;
    return evaluate(chess);
  }
  const maximizing = chess.turn() === 'w';
  if (maximizing) {
    let best = -Infinity;
    for (const m of orderedMoves(chess)) {
      chess.move(m);
      best = Math.max(best, search(chess, depth - 1, alpha, beta));
      chess.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of orderedMoves(chess)) {
    chess.move(m);
    best = Math.min(best, search(chess, depth - 1, alpha, beta));
    chess.undo();
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export interface SimpleEngineResult { from: string; to: string; promotion?: string; uci: string; scoreCp: number; san: string }

export function findBestMoveSimple(fen: string, depth: number, blunderChance = 0): SimpleEngineResult | null {
  const chess = new Chess(fen);
  const moves = orderedMoves(chess);
  if (!moves.length) return null;
  if (blunderChance > 0 && Math.random() < blunderChance) {
    const m = moves[Math.floor(Math.random() * moves.length)];
    return { from: m.from, to: m.to, promotion: m.promotion, uci: m.lan, scoreCp: 0, san: m.san };
  }
  const maximizing = chess.turn() === 'w';
  let bestScore = maximizing ? -Infinity : Infinity;
  let best: (typeof moves)[number] | null = null;
  let alpha = -Infinity, beta = Infinity;
  for (const m of moves) {
    chess.move(m);
    const s = search(chess, depth - 1, alpha, beta);
    chess.undo();
    if (maximizing) { if (s > bestScore) { bestScore = s; best = m; } alpha = Math.max(alpha, s); }
    else { if (s < bestScore) { bestScore = s; best = m; } beta = Math.min(beta, s); }
  }
  if (!best) return null;
  const scoreCp = chess.turn() === 'w' ? bestScore : -bestScore;
  const normalisedPromotion = best.promotion as string | undefined;
  return { from: best.from as Square as string, to: best.to as string, promotion: normalisedPromotion, uci: best.lan, scoreCp, san: best.san };
}
