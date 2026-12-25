import { Chess, type Move, type Square, type Piece } from 'chess.js';

export type Color = 'w' | 'b';
// Variant positions (Horde pawns on rank 1, Crazyhouse drops) can be
// FEN-invalid for orthodox chess.js validation, so skip it internally.
// Drop legality is still trial-validated with a strict Chess instance.
const mkChess = (fen: string) => new Chess(fen, { skipValidation: true });
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type VariantKey =
  | 'standard'
  | 'chess960'
  | 'kingOfTheHill'
  | 'threeCheck'
  | 'atomic'
  | 'racingKings'
  | 'horde'
  | 'crazyhouse';

export interface VariantMeta {
  key: VariantKey;
  name: string;
  short: string;
  desc: string;
  goalSuccession?: boolean;
}

export const VARIANTS: VariantMeta[] = [
  { key: 'standard', name: 'Standard', short: 'Standard', desc: 'The classic game of chess.' },
  { key: 'chess960', name: 'Chess960', short: '960', desc: 'Fischer random: back-rank pieces are shuffled (960 positions). Castling works lichess-style.' },
  { key: 'kingOfTheHill', name: 'King of the Hill', short: 'KOTH', desc: 'Bring your king to the centre — d4, e4, d5 or e5 — to win.' },
  { key: 'threeCheck', name: 'Three-check', short: '3-check', desc: 'Give check three times to win. Checkmate also wins.' },
  { key: 'atomic', name: 'Atomic', short: 'Atomic', desc: 'Captures explode: the captured piece and its non-pawn neighbours are removed. Blow up the enemy king to win.' },
  { key: 'racingKings', name: 'Racing Kings', short: 'Racing', desc: 'No pawns, no checks allowed. Race your king to the 8th rank. If White arrives first, Black can draw by arriving on the very next move.' },
  { key: 'horde', name: 'Horde', short: 'Horde', desc: 'White commands 40 pawns, Black a full army. White checkmates the black king; Black wins by capturing every pawn.' },
  { key: 'crazyhouse', name: 'Crazyhouse', short: 'Crazy', desc: 'Captured pieces change colour and join your pocket — drop them back onto the board anywhere empty.' },
];

export const variantName = (k: VariantKey) => VARIANTS.find((v) => v.key === k)?.name ?? k;

export const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const RACING_FEN = '8/8/8/8/8/8/krbnNBRK/qrbnNBRQ w - - 0 1';
export const HORDE_FEN = 'rnbqkbnr/pppppppp/8/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP/KPPPPPPP w kq - 0 1';
const HORDE_PROXY = 'a1' as Square; // chess.js insists both kings exist; a white "king" hides under the a1 pawn

export interface BoardPiece { type: PieceType; color: Color; square: Square }
export interface GameMove {
  from: string; to: string; promotion?: PieceType;
  drop?: PieceType; // crazyhouse drop of a pocket piece on `to`
  san: string; color: Color; captured?: PieceType; flags?: string;
  castle960?: 'K' | 'Q';
}
export interface GameStatus {
  over: boolean; winner?: Color | 'draw'; reason: string; title?: string;
  check?: boolean; pendingRace?: boolean;
}
type Pocket = Record<PieceType, number>;
const emptyPocket = (): Pocket => ({ p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 });
const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w');

interface Snapshot { fen: string; pockets: { w: Pocket; b: Pocket }; checks: { w: number; b: number }; rights960: Rights960; raceArrived: boolean }
type Rights960 = { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };

export function parseFenBoard(fen: string): (BoardPiece | null)[][] {
  const placement = fen.split(' ')[0];
  const rows = placement.split('/').map((rowStr) => {
    const row: (BoardPiece | null)[] = [];
    for (const ch of rowStr) {
      if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) row.push(null);
      else row.push({ type: ch.toLowerCase() as PieceType, color: ch === ch.toUpperCase() ? 'w' : 'b', square: '' as Square });
    }
    return row;
  });
  // stamp squares (rows are rank8..rank1)
  rows.forEach((row, ri) => row.forEach((cell, fi) => {
    if (cell) cell.square = ('abcdefgh'[fi] + (8 - ri)) as Square;
  }));
  return rows;
}

function fenFromBoard(board: (BoardPiece | null)[][], turn: Color, castling = '-', ep = '-', half = 0, full = 1): string {
  const placement = board.map((row) => {
    let s = ''; let empty = 0;
    for (const cell of row) {
      if (!cell) { empty++; continue; }
      if (empty) { s += empty; empty = 0; }
      s += cell.color === 'w' ? cell.type.toUpperCase() : cell.type;
    }
    if (empty) s += empty;
    return s;
  }).join('/');
  return `${placement} ${turn} ${castling} ${ep} ${half} ${full}`;
}

/** Generate a legal Chess960 back rank: bishops on opposite colours, king between rooks. */
export function random960Fen(): string {
  const files = [0, 1, 2, 3, 4, 5, 6, 7];
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  // bishops: one on a dark square (a1 is dark -> indices 0,2,4,6), one on light (1,3,5,7)
  const bDark = pick([0, 2, 4, 6]); const bLight = pick([1, 3, 5, 7]);
  const used = new Set([bDark, bLight]);
  const rest = () => files.filter((f) => !used.has(f));
  const queen = pick(rest()); used.add(queen);
  const knightsPool = rest(); const n1 = pick(knightsPool); used.add(n1);
  const n2 = pick(rest()); used.add(n2);
  const last3 = rest().sort((a, b) => a - b); // rook, king, rook by file order
  const rank: string[] = Array(8).fill('');
  rank[bDark] = 'b'; rank[bLight] = 'b'; rank[queen] = 'q'; rank[n1] = 'n'; rank[n2] = 'n';
  rank[last3[0]] = 'r'; rank[last3[1]] = 'k'; rank[last3[2]] = 'r';
  const white = rank.join('').toUpperCase();
  const black = rank.join('');
  return `${black}/pppppppp/8/8/8/8/PPPPPPPP/${white} w - - 0 1`;
}

export class VariantGame {
  variant: VariantKey;
  chess: Chess;
  startFen: string;
  pockets: { w: Pocket; b: Pocket } = { w: emptyPocket(), b: emptyPocket() };
  checks: { w: number; b: number } = { w: 0, b: 0 };
  history: GameMove[] = [];
  fenHistory: string[] = [];
  private snapshots: Snapshot[] = [];
  private raceArrived = false; // white king reached rank 8, black reply pending
  initialCounts: Record<string, number> = {};
  // Chess960 castling state
  private k960: { kingFrom: string; rookK: string; rookQ: string } = { kingFrom: 'e1', rookK: 'h1', rookQ: 'a1' };
  private rights960: Rights960 = { wK: false, wQ: false, bK: false, bQ: false };

  constructor(variant: VariantKey, fen?: string) {
    this.variant = variant;
    let start = fen ?? STANDARD_FEN;
    if (!fen) {
      if (variant === 'chess960') start = random960Fen();
      else if (variant === 'racingKings') start = RACING_FEN;
      else if (variant === 'horde') start = HORDE_FEN;
    } else if (variant === 'horde' && !/[K]/.test(start.split(' ')[0])) {
      start = this.hordeProxyFen(start);
    }
    this.startFen = start;
    this.chess = mkChess(start);
    this.fenHistory = [this.fen()];
    if (variant === 'chess960') this.init960(start);
    // initial piece counts (for captured/material display)
    for (const row of parseFenBoard(start)) for (const c of row) if (c) {
      const key = `${c.color}${c.type}`; this.initialCounts[key] = (this.initialCounts[key] ?? 0) + 1;
    }
    if (variant === 'horde') this.initialCounts['wp'] += 1; // proxy king is really a pawn
  }

  private hordeProxyFen(fen: string): string {
    const board = parseFenBoard(fen);
    board[7][0] = { type: 'k', color: 'w', square: 'a1' as Square };
    const parts = fen.split(' ');
    return fenFromBoard(board, (parts[1] as Color) ?? 'w', parts[2] ?? '-', parts[3] ?? '-', parseInt(parts[4] ?? '0'), parseInt(parts[5] ?? '1'));
  }

  private init960(fen: string) {
    const board = parseFenBoard(fen);
    const find = (rankIdx: number, color: Color, type: PieceType) =>
      board[rankIdx].map((c, i) => (c && c.color === color && c.type === type ? i : -1)).filter((i) => i >= 0);
    const wk = find(7, 'w', 'k')[0] ?? 4; const bk = find(0, 'b', 'k')[0] ?? 4;
    const wr = find(7, 'w', 'r'); const br = find(0, 'b', 'r');
    const f = (i: number, rank: number) => 'abcdefgh'[i] + rank;
    this.k960 = { kingFrom: f(wk, 1), rookK: f(wr[wr.length - 1] ?? 7, 1), rookQ: f(wr[0] ?? 0, 1) };
    void bk; void br;
    this.rights960 = { wK: true, wQ: true, bK: true, bQ: true };
    // per-colour rook squares derived when needed from startFen:
    const bw = find(0, 'w', 'r'); void bw;
    (this as any)._960 = { wk, bk, wr, br };
  }

  fen(): string { return this.chess.fen(); }
  turn(): Color { return this.chess.turn() as Color; }
  isCheck(): boolean { return this.chess.isCheck(); }
  get(square: string): BoardPiece | null {
    const row = 8 - parseInt(square[1]); const col = 'abcdefgh'.indexOf(square[0]);
    const b = this.displayBoardRowCol(row, col);
    return b;
  }
  private displayBoardRowCol(row: number, col: number): BoardPiece | null {
    const rows = parseFenBoard(this.fen());
    const cell = rows[row]?.[col] ?? null;
    if (cell && this.variant === 'horde' && cell.square === HORDE_PROXY) return { ...cell, type: 'p' };
    return cell;
  }
  board(): (BoardPiece | null)[][] { return parseFenBoard(this.fen()).map((row, ri) => row.map((cell, fi) => {
    if (cell && this.variant === 'horde' && ri === 7 && fi === 0) return { ...cell, type: 'p' as PieceType };
    return cell;
  })); }
  boardAtPly(ply: number): (BoardPiece | null)[][] {
    const fen = this.fenHistory[Math.max(0, Math.min(ply, this.fenHistory.length - 1))];
    return parseFenBoard(fen).map((row, ri) => row.map((cell, fi) => {
      if (cell && this.variant === 'horde' && ri === 7 && fi === 0) return { ...cell, type: 'p' as PieceType };
      return cell;
    }));
  }
  checksFor(c: Color): number { return this.checks[c]; }
  pocketFor(c: Color): Pocket { return this.pockets[c]; }

  /** Pieces captured BY `color` (relative to the starting position). */
  capturedBy(color: Color): PieceType[] {
    const foe = opp(color); const out: PieceType[] = [];
    const counts: Record<string, number> = {};
    for (const row of parseFenBoard(this.fen())) for (const c of row) if (c) counts[`${c.color}${c.type}`] = (counts[`${c.color}${c.type}`] ?? 0) + 1;
    if (this.variant === 'horde') { counts['wk'] = (counts['wk'] ?? 0) - 1; counts['wp'] = (counts['wp'] ?? 0) + 1; }
    (['q', 'r', 'b', 'n', 'p'] as PieceType[]).forEach((t) => {
      const missing = (this.initialCounts[`${foe}${t}`] ?? 0) - (counts[`${foe}${t}`] ?? 0);
      for (let i = 0; i < missing; i++) out.push(t);
    });
    return out;
  }

  private snapshot() {
    this.snapshots.push({
      fen: this.fen(),
      pockets: { w: { ...this.pockets.w }, b: { ...this.pockets.b } },
      checks: { ...this.checks },
      rights960: { ...this.rights960 },
      raceArrived: this.raceArrived,
    });
  }

  undo(): boolean {
    const s = this.snapshots.pop();
    if (!s) return false;
    this.chess = mkChess(s.fen);
    this.pockets = s.pockets; this.checks = s.checks; this.rights960 = s.rights960; this.raceArrived = s.raceArrived;
    this.history.pop(); this.fenHistory.pop();
    return true;
  }

  // ---------- move generation ----------
  legalMoves(fromSquare?: string): GameMove[] {
    if (this.status().over) return [];
    let moves: GameMove[] = this.chess.moves({ verbose: true }).map((m: Move) => ({
      from: m.from, to: m.to, promotion: m.promotion as PieceType | undefined,
      san: m.san, color: m.color as Color, captured: m.captured as PieceType | undefined, flags: m.flags,
    }));
    if (fromSquare) moves = moves.filter((m) => m.from === fromSquare);

    if (this.variant === 'horde') {
      moves = moves.filter((m) => m.from !== HORDE_PROXY && m.to !== HORDE_PROXY);
    }
    if (this.variant === 'racingKings') {
      moves = moves.filter((m) => !this.givesCheck(m));
      if (fromSquare) { /* already filtered */ }
    }
    let out = moves;

    if (this.variant === 'crazyhouse') {
      const turn = this.turn(); const pocket = this.pockets[turn];
      const drops: GameMove[] = [];
      (Object.keys(pocket) as PieceType[]).forEach((t) => {
        if (!pocket[t] || t === 'k') return;
        for (let r = 1; r <= 8; r++) for (let f = 0; f < 8; f++) {
          const sq = 'abcdefgh'[f] + r;
          if (t === 'p' && (r === 1 || r === 8)) continue;
          if (this.chess.get(sq as Square)) continue;
          if (fromSquare && sq !== fromSquare) continue;
          const san = t === 'p' ? sq : `${t.toUpperCase()}@${sq}`;
          // validity (must resolve check etc.) tested on apply; pre-filter with a trial
          if (this.tryDropFen(t, turn, sq)) drops.push({ from: '', to: sq, drop: t, san, color: turn, flags: 'd' });
        }
      });
      out = [...drops, ...out];
    }

    if (this.variant === 'chess960') {
      const castles = this.castles960();
      out = [...castles.filter((c) => !fromSquare || c.from === fromSquare), ...out];
    }
    return out;
  }

  private givesCheck(m: GameMove): boolean {
    try {
      const clone = mkChess(this.fen());
      clone.move({ from: m.from as Square, to: m.to as Square, promotion: m.promotion });
      return clone.isCheck();
    } catch { return false; }
  }

  private castles960(): GameMove[] {
    const turn = this.turn();
    const info = (this as any)._960 as { wk: number; bk: number; wr: number[]; br: number[] };
    if (!info) return [];
    const rank = turn === 'w' ? 1 : 8;
    const kingFile = turn === 'w' ? info.wk : info.bk;
    const rooks = turn === 'w' ? info.wr : info.br;
    const kingFrom = 'abcdefgh'[kingFile] + rank;
    const hasRight = (side: 'K' | 'Q') => turn === 'w' ? (side === 'K' ? this.rights960.wK : this.rights960.wQ) : (side === 'K' ? this.rights960.bK : this.rights960.bQ);
    const out: GameMove[] = [];
    (['K', 'Q'] as const).forEach((side) => {
      if (!hasRight(side)) return;
      const rookFile = side === 'K' ? rooks[rooks.length - 1] : rooks[0];
      if (rookFile === undefined) return;
      const kingToFile = side === 'K' ? 6 : 2;
      const rookToFile = side === 'K' ? 5 : 3;
      const between = (a: number, b: number) => { const [lo, hi] = a < b ? [a, b] : [b, a]; const r: number[] = []; for (let i = lo; i <= hi; i++) r.push(i); return r; };
      const squares = new Set([...between(kingFile, kingToFile), ...between(rookFile, rookToFile)]);
      for (const f of squares) {
        if (f === kingFile || f === rookFile) continue;
        if (this.chess.get(('abcdefgh'[f] + rank) as Square)) return;
      }
      if (this.chess.isCheck()) return;
      const foe = opp(turn);
      const kingPath = between(kingFile, kingToFile);
      if (kingPath.some((f) => this.chess.isAttacked(('abcdefgh'[f] + rank) as Square, foe))) return;
      out.push({
        from: kingFrom, to: 'abcdefgh'[kingToFile] + rank, san: side === 'K' ? 'O-O' : 'O-O-O',
        color: turn, flags: 'c', castle960: side,
      });
      void rookFile;
    });
    return out;
  }

  private tryDropFen(type: PieceType, color: Color, sq: string): string | null {
    try {
      const board = this.board();
      const row = 8 - parseInt(sq[1]); const col = 'abcdefgh'.indexOf(sq[0]);
      board[row][col] = { type, color, square: sq as Square };
      const parts = this.fen().split(' ');
      const half = parseInt(parts[4] ?? '0') + 1;
      const full = color === 'b' ? parseInt(parts[5] ?? '1') + 1 : parseInt(parts[5] ?? '1');
      const candidate = fenFromBoard(board, opp(color), parts[2] ?? '-', '-', half, full);
      new Chess(candidate); // throws if illegal (e.g. leaves own king in check)
      return candidate;
    } catch { return null; }
  }

  // ---------- applying moves ----------
  move(input: { from: string; to: string; promotion?: string; drop?: PieceType }): GameMove | null {
    const turn = this.turn();
    const candidates = this.legalMoves(input.drop ? undefined : input.from);
    let chosen: GameMove | undefined;
    if (input.drop) {
      chosen = candidates.find((m) => m.drop === input.drop && m.to === input.to);
    } else {
      chosen = candidates.find((m) => !m.drop && m.from === input.from && m.to === input.to &&
        (input.promotion ? m.promotion === input.promotion : !m.promotion));
      if (!chosen) chosen = candidates.find((m) => !m.drop && m.from === input.from && m.to === input.to);
    }
    if (!chosen) return null;
    this.snapshot();
    try {
      const applied = this.applyChosen(chosen);
      if (!applied) { this.snapshots.pop(); return null; }
      this.history.push(applied);
      this.fenHistory.push(this.fen());
      return applied;
    } catch {
      // roll back to snapshot
      const s = this.snapshots.pop();
      if (s) { this.chess = mkChess(s.fen); this.pockets = s.pockets; this.checks = s.checks; this.rights960 = s.rights960; this.raceArrived = s.raceArrived; }
      return null;
    }
  }

  private applyChosen(m: GameMove): GameMove | null {
    const mover = m.color;
    if (m.drop) {
      const candidate = this.tryDropFen(m.drop, mover, m.to);
      if (!candidate) return null;
      this.pockets[mover][m.drop]--;
      this.chess = mkChess(candidate);
      if (mover === 'b') { /* fullmove already handled */ }
      return { ...m, san: m.san + (this.chess.isCheck() ? '+' : '') };
    }
    if (m.castle960) {
      const rank = mover === 'w' ? 1 : 8;
      const info = (this as any)._960 as { wk: number; bk: number; wr: number[]; br: number[] };
      const kingFile = mover === 'w' ? info.wk : info.bk;
      const rooks = mover === 'w' ? info.wr : info.br;
      const rookFromFile = m.castle960 === 'K' ? rooks[rooks.length - 1] : rooks[0];
      const rookToFile = m.castle960 === 'K' ? 5 : 3;
      const kingFrom = 'abcdefgh'[kingFile] + rank;
      const rookFrom = 'abcdefgh'[rookFromFile] + rank;
      const rookTo = ('abcdefgh'[rookToFile] + rank) as Square;
      const piece = this.chess.get(kingFrom as Square);
      this.chess.remove(kingFrom as Square); this.chess.remove(rookFrom as Square);
      if (piece) this.chess.put(piece, m.to as Square);
      this.chess.put({ type: 'r', color: mover }, rookTo);
      const parts = this.fen().split(' ');
      parts[1] = opp(mover); parts[2] = '-'; parts[3] = '-';
      parts[4] = String(parseInt(parts[4] ?? '0') + 1);
      if (mover === 'b') parts[5] = String(parseInt(parts[5] ?? '1') + 1);
      this.chess = mkChess(parts.join(' '));
      this.loseRights(mover, m.castle960 === 'K' ? 'K' : 'Q', true);
      return { ...m, san: m.san + (this.chess.isCheck() ? '+' : this.chess.isCheckmate() ? '#' : '') };
    }

    const result: Move = this.chess.move({ from: m.from as Square, to: m.to as Square, promotion: m.promotion });
    let san = result.san;

    // castling rights tracking for 960 (king/rook moved or rook captured)
    if (this.variant === 'chess960') {
      const info = (this as any)._960 as { wk: number; bk: number; wr: number[]; br: number[] };
      const rankOf = (sq: string) => sq[1];
      if (result.piece === 'k') { if (mover === 'w') { this.rights960.wK = false; this.rights960.wQ = false; } else { this.rights960.bK = false; this.rights960.bQ = false; } }
      if (result.piece === 'r') {
        const files = mover === 'w' ? info.wr : info.br;
        const idx = files.indexOf('abcdefgh'.indexOf(m.from[0]));
        if (idx === 0) this.loseRights(mover, 'Q'); if (idx === files.length - 1 && idx > 0) this.loseRights(mover, 'K');
        if (rankOf(m.from)) { /* noop */ }
      }
      if (result.captured === 'r') {
        const foeFiles = mover === 'w' ? info.br : info.wr;
        const foeRank = mover === 'w' ? '8' : '1';
        if (m.to[1] === foeRank) {
          const idx = foeFiles.indexOf('abcdefgh'.indexOf(m.to[0]));
          if (idx === 0) { if (mover === 'w') this.rights960.bQ = false; else this.rights960.wQ = false; }
          if (idx === foeFiles.length - 1 && idx > 0) { if (mover === 'w') this.rights960.bK = false; else this.rights960.wK = false; }
        }
      }
    }

    if (this.variant === 'crazyhouse' && result.captured) {
      this.pockets[mover][result.captured as PieceType]++;
    }

    if (this.variant === 'atomic' && result.captured) {
      this.atomicExplosion(m.to as Square, mover);
    }

    if (this.variant === 'horde') this.enforceHordeProxy();

    if (this.variant === 'threeCheck' && this.chess.isCheck()) {
      this.checks[mover]++;
    }

    if (this.variant === 'racingKings') {
      const ksq = this.kingSquare(mover);
      if (ksq && ksq[1] === '8') {
        if (mover === 'w') this.raceArrived = true;
      }
    }

    return { ...m, san, captured: (result.captured as PieceType) || m.captured, flags: result.flags, promotion: (result.promotion as PieceType) || m.promotion };
  }

  private loseRights(color: Color, side: 'K' | 'Q', _both = false) {
    if (color === 'w') { if (side === 'K') this.rights960.wK = false; else this.rights960.wQ = false; }
    else { if (side === 'K') this.rights960.bK = false; else this.rights960.bQ = false; }
  }

  private atomicExplosion(capSquare: Square, _mover: Color) {
    const victims: Square[] = [];
    const f = 'abcdefgh'.indexOf(capSquare[0]); const r = parseInt(capSquare[1]);
    for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
      const nf = f + df; const nr = r + dr;
      if (nf < 0 || nf > 7 || nr < 1 || nr > 8) continue;
      const sq = ('abcdefgh'[nf] + nr) as Square;
      const p: Piece | undefined = this.chess.get(sq);
      if (p && p.type !== 'p') victims.push(sq);
    }
    victims.forEach((sq) => this.chess.remove(sq));
  }

  private enforceHordeProxy() {
    const cur = this.chess.get(HORDE_PROXY);
    if (!cur || cur.type !== 'k' || cur.color !== 'w') {
      if (cur) this.chess.remove(HORDE_PROXY);
      this.chess.put({ type: 'k', color: 'w' }, HORDE_PROXY);
    }
  }

  kingSquare(color: Color): string | null {
    for (const row of this.chess.board()) for (const cell of row) {
      if (cell && cell.type === 'k' && cell.color === color) {
        if (this.variant === 'horde' && color === 'w') continue;
        const sq = cell.square; return sq;
      }
    }
    return null;
  }
  whiteKingIsProxy(): boolean { return this.variant === 'horde'; }

  status(): GameStatus {
    const turn = this.turn();
    const check = this.chess.isCheck();
    const noMoves = this.chess.moves({ verbose: true }).length === 0 && this.variant !== 'crazyhouse';
    // variant wins first
    if (this.variant === 'kingOfTheHill') {
      const wm = this.kingSquare('w'); const bm = this.kingSquare('b');
      if (wm && ['d4', 'e4', 'd5', 'e5'].includes(wm)) return { over: true, winner: 'w', reason: 'King reached the centre', title: 'White wins', check };
      if (bm && ['d4', 'e4', 'd5', 'e5'].includes(bm)) return { over: true, winner: 'b', reason: 'King reached the centre', title: 'Black wins', check };
    }
    if (this.variant === 'threeCheck') {
      if (this.checks.w >= 3) return { over: true, winner: 'w', reason: 'Three checks', title: 'White wins by three-check', check };
      if (this.checks.b >= 3) return { over: true, winner: 'b', reason: 'Three checks', title: 'Black wins by three-check', check };
    }
    if (this.variant === 'racingKings') {
      const wk = this.kingSquare('w'); const bk = this.kingSquare('b');
      const wHome = !!wk && wk[1] === '8'; const bHome = !!bk && bk[1] === '8';
      if (bHome && !wHome) return { over: true, winner: 'b', reason: 'King reached the 8th rank', title: 'Black wins the race', check };
      if (wHome && bHome) return { over: true, winner: 'draw', reason: 'Both kings reached the 8th rank', title: 'Draw', check };
      if (this.raceArrived && turn === 'w') return { over: true, winner: 'w', reason: 'King reached the 8th rank — Black could not reply in kind', title: 'White wins the race', check };
      if (noMoves) return { over: true, winner: 'draw', reason: 'No legal moves', title: 'Draw', check };
      return { over: false, reason: '', check, pendingRace: this.raceArrived };
    }
    if (this.variant === 'atomic') {
      const wk = this.kingSquare('w'); const bk = this.kingSquare('b');
      if (!wk && bk) return { over: true, winner: 'b', reason: 'White king was blown up', title: 'Black wins', check };
      if (!bk && wk) return { over: true, winner: 'w', reason: 'Black king was blown up', title: 'White wins', check };
      if (!wk && !bk) return { over: true, winner: 'draw', reason: 'Both kings blown up', title: 'Draw', check };
    }
    if (this.variant === 'horde') {
      let pawns = 0;
      for (const row of this.board()) for (const c of row) if (c && c.color === 'w' && c.type === 'p') pawns++;
      if (pawns === 0) return { over: true, winner: 'b', reason: 'All horde pawns captured', title: 'Black wins', check };
    }
    if (this.chess.isCheckmate()) {
      const winner = opp(turn);
      return { over: true, winner, reason: 'Checkmate', title: `${winner === 'w' ? 'White' : 'Black'} wins`, check };
    }
    if (this.chess.isStalemate()) {
      if (['crazyhouse', 'atomic'].includes(this.variant)) return { over: true, winner: opp(turn), reason: 'Stalemate', title: `${opp(turn) === 'w' ? 'White' : 'Black'} wins`, check };
      return { over: true, winner: 'draw', reason: 'Stalemate', title: 'Draw', check };
    }
    if (this.variant === 'standard' || this.variant === 'chess960') {
      if (this.chess.isDraw()) return { over: true, winner: 'draw', reason: 'Draw', title: 'Draw', check };
    } else if (this.chess.isThreefoldRepetition() || this.chess.isInsufficientMaterial()) {
      if (this.variant !== 'crazyhouse') return { over: true, winner: 'draw', reason: this.chess.isInsufficientMaterial() ? 'Insufficient material' : 'Threefold repetition', title: 'Draw', check };
    }
    return { over: false, reason: '', check };
  }

  /** FEN suitable for a standard-UCI engine (standard / KOTH / three-check / 960 without custom castling pending). */
  engineFen(): string { return this.fen(); }
  supportsStockfish(): boolean { return ['standard', 'kingOfTheHill', 'threeCheck'].includes(this.variant); }

  cloneForSearch(): VariantGame {
    const g = new VariantGame(this.variant, this.fen());
    g.pockets = { w: { ...this.pockets.w }, b: { ...this.pockets.b } };
    g.checks = { ...this.checks };
    return g;
  }

  pgn(): string {
    let out = '';
    this.history.forEach((m, i) => {
      if (m.color === 'w') out += `${i / 2 + 1}. ${m.san} `;
      else out += `${m.san} `;
    });
    return out.trim();
  }
  uciHistory(): string[] {
    return this.history.map((m) => m.drop ? `${m.drop}@${m.to}` : `${m.from}${m.to}${m.promotion ?? ''}`);
  }
}

export { opp as opponentOf };
