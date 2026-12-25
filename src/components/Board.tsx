import { useEffect, useRef, useState } from 'react';
import type { BoardPiece, Color, GameMove } from '../lib/variantGame';
import type { BoardTheme } from '../lib/store';

export const GLYPH: Record<Color, Record<string, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};
export const pieceClass = (c: Color) => (c === 'w' ? 'pw' : 'pb');

interface BoardProps {
  board: (BoardPiece | null)[][];
  orientation: Color;
  turn: Color;
  theme: BoardTheme;
  showCoords?: boolean;
  interactive?: boolean;
  movableColor?: Color | 'both' | null;
  selected?: string | null;
  legalMoves?: GameMove[];
  lastMove?: { from: string; to: string } | null;
  checkSquare?: string | null;
  dropMode?: boolean;
  arrow?: { from: string; to: string } | null;
  onTapSquare?: (sq: string) => void;
  className?: string;
}

const FILES = 'abcdefgh';

export function Board(props: BoardProps) {
  const { board, orientation, turn, theme, showCoords = true, interactive = false, movableColor = null,
    selected = null, legalMoves = [], lastMove = null, checkSquare = null, dropMode = false, arrow = null, onTapSquare } = props;
  const boardRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: string; x: number; y: number; piece: BoardPiece } | null>(null);

  const dispIndex = (sq: string) => {
    const f = FILES.indexOf(sq[0]); const r = parseInt(sq[1]);
    const col = orientation === 'w' ? f : 7 - f;
    const row = orientation === 'w' ? 8 - r : r - 1;
    return { col, row };
  };
  const squareAtPoint = (x: number, y: number): string | null => {
    const el = boardRef.current; if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null;
    const col = Math.floor(((x - rect.left) / rect.width) * 8);
    const row = Math.floor(((y - rect.top) / rect.height) * 8);
    const f = orientation === 'w' ? col : 7 - col;
    const r = orientation === 'w' ? 8 - row : row + 1;
    return FILES[f] + r;
  };

  const targetSquares = new Set(legalMoves.filter((m) => !m.drop && m.from === selected).map((m) => m.to));
  const isCaptureTarget = (sq: string) => {
    const f = FILES.indexOf(sq[0]); const r = parseInt(sq[1]);
    const cell = board[8 - r]?.[f];
    return !!cell;
  };

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
    const up = (e: PointerEvent) => {
      const from = drag.from;
      setDrag(null);
      const sq = squareAtPoint(e.clientX, e.clientY);
      if (sq && sq !== from) onTapSquare?.(sq);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag?.from]);

  const onPointerDown = (e: React.PointerEvent, sq: string, piece: BoardPiece | null) => {
    if (!interactive || !onTapSquare) return;
    e.preventDefault();
    if (dropMode) { onTapSquare(sq); return; }
    if (selected && targetSquares.has(sq)) { onTapSquare(sq); return; }
    if (piece && (movableColor === 'both' || movableColor === piece.color) && piece.color === turn) {
      onTapSquare(sq); // select (shows legal dots)
      setDrag({ from: sq, x: e.clientX, y: e.clientY, piece });
      return;
    }
    onTapSquare(sq);
  };

  const squares: React.ReactNode[] = [];
  for (let dRow = 0; dRow < 8; dRow++) for (let dCol = 0; dCol < 8; dCol++) {
    const f = orientation === 'w' ? dCol : 7 - dCol;
    const r = orientation === 'w' ? 8 - dRow : dRow + 1;
    const sq = FILES[f] + r;
    const piece = board[8 - r]?.[f] ?? null;
    const light = (f + r) % 2 === 0;
    const classes = ['sq', light ? 'light' : 'dark'];
    if (selected === sq) classes.push('sel');
    if (lastMove && (lastMove.from === sq || lastMove.to === sq)) classes.push('lastmove');
    if (checkSquare === sq) classes.push('checksq');
    if (dropMode && !piece) classes.push('drop-hint');
    const isTarget = targetSquares.has(sq) || (dropMode && !piece);
    squares.push(
      <div
        key={sq} data-square={sq} className={classes.join(' ')}
        style={{ left: `${dCol * 12.5}%`, top: `${dRow * 12.5}%` }}
        onPointerDown={(e) => onPointerDown(e, sq, piece)}
      >
        {showCoords && dCol === 0 && <span className="coord-r">{r}</span>}
        {showCoords && dRow === 7 && <span className="coord-f">{FILES[f]}</span>}
        {isTarget && ((dropMode && !piece) ? <span className="dot" /> : isCaptureTarget(sq) ? <span className="ring" /> : <span className="dot" />)}
        {piece && !(drag && drag.from === sq) && (
          <span className={`piece ${pieceClass(piece.color)}`}>{GLYPH[piece.color][piece.type]}</span>
        )}
      </div>,
    );
  }

  const arrowEl = arrow ? (() => {
    const a = dispIndex(arrow.from); const b = dispIndex(arrow.to);
    const x1 = a.col * 100 + 50, y1 = a.row * 100 + 50, x2 = b.col * 100 + 50, y2 = b.row * 100 + 50;
    const dx = x2 - x1, dy = y2 - y1; const len = Math.hypot(dx, dy) || 1;
    const ex = x2 - (dx / len) * 34, ey = y2 - (dy / len) * 34;
    return (
      <svg className="board-arrow" viewBox="0 0 800 800" preserveAspectRatio="none">
        <defs>
          <marker id="arr" markerWidth="10" markerHeight="10" refX="6" refY="3" orient="auto">
            <path d="M0,0 L8,3 L0,6 Z" fill="rgba(98,153,36,.8)" />
          </marker>
        </defs>
        <line x1={x1} y1={y1} x2={ex} y2={ey} stroke="rgba(98,153,36,.75)" strokeWidth="16" strokeLinecap="round" markerEnd="url(#arr)" />
      </svg>
    );
  })() : null;

  const dragPiece = drag ? boardFlat(board, drag.from) : null;

  return (
    <>
      <div ref={boardRef} className={`board ${props.className ?? ''}`} data-theme={theme}>
        {squares}
        {arrowEl}
      </div>
      {drag && dragPiece && (
        <span className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          <span className={`piece ${pieceClass(dragPiece.color)}`}>{GLYPH[dragPiece.color][dragPiece.type]}</span>
        </span>
      )}
    </>
  );
}

function boardFlat(board: (BoardPiece | null)[][], sq: string): BoardPiece | null {
  const f = FILES.indexOf(sq[0]); const r = parseInt(sq[1]);
  return board[8 - r]?.[f] ?? null;
}

export function MiniBoard({ fen, orientation = 'w', onDark = false }: { fen: string; orientation?: Color; onDark?: boolean }) {
  void onDark;
  const placement = fen.split(' ')[0];
  const rows = placement.split('/').map((rowStr) => {
    const row: (BoardPiece | null)[] = [];
    for (const ch of rowStr) {
      if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) row.push(null);
      else row.push({ type: ch.toLowerCase() as BoardPiece['type'], color: ch === ch.toUpperCase() ? 'w' : 'b', square: '' as BoardPiece['square'] });
    }
    return row;
  });
  for (let i = 0; i < 8; i++) while (rows[i].length < 8) rows[i].push(null);
  const displayRows = orientation === 'w' ? rows : [...rows].reverse().map((r) => [...r].reverse());
  const cells: React.ReactNode[] = [];
  displayRows.forEach((row, ri) => row.forEach((cell, fi) => {
    const light = (fi + ri) % 2 === 0;
    cells.push(
      <span key={`${ri}-${fi}`} className={light ? 'l' : 'd'}>
        {cell && <span className={pieceClass(cell.color)} style={{ fontFamily: '"Segoe UI Symbol","Noto Sans Symbols 2","DejaVu Sans",serif' }}>{GLYPH[cell.color][cell.type]}</span>}
      </span>,
    );
  }));
  return <div className="mini-board">{cells}</div>;
}
