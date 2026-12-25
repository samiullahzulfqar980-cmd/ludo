import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, Lightbulb, RotateCcw, Target, Trophy } from 'lucide-react';
import { Board, MiniBoard } from '../components/Board';
import { useBoardController } from '../lib/controller';
import type { Color, GameMove, PieceType, VariantGame } from '../lib/variantGame';
import { PUZZLES, type Puzzle } from '../lib/data';
import { useSettings, setSettings, getSettings } from '../lib/store';
import { sounds } from '../lib/sound';
import { PromotionModal } from './Game';

export function PuzzleList({ go }: { go: (h: string) => void }) {
  const settings = useSettings();
  const solved = new Set(settings.puzzlesSolved);
  return (
    <div>
      <h1 style={{ fontSize: 24 }}>Puzzles</h1>
      <p className="muted" style={{ maxWidth: 620 }}>Train tactics with hand-checked puzzles: mates, forks, discovered attacks and more. Your puzzle rating moves as you solve and miss.</p>
      <div className="stat-grid mb14" style={{ maxWidth: 640 }}>
        <div className="stat"><div className="v">{settings.puzzleRating}</div><div className="k">Puzzle rating</div></div>
        <div className="stat"><div className="v">{solved.size}<span className="muted" style={{ fontSize: 14 }}>/{PUZZLES.length}</span></div><div className="k">Solved</div></div>
        <div className="stat"><div className="v">{Math.round((solved.size / PUZZLES.length) * 100)}%</div><div className="k">Complete</div></div>
      </div>
      <div className="grid2">
        {PUZZLES.map((p) => (
          <button key={p.id} className="list-row" onClick={() => go(`#/puzzle/${p.id}`)} style={{ alignItems: 'center' }}>
            <span style={{ width: 72, flex: 'none' }}><MiniBoard fen={p.fen} /></span>
            <span className="grow">
              <span style={{ color: 'var(--heading)', fontWeight: 600, display: 'block' }}>{p.title}</span>
              <span className="small muted">{p.theme} · Puzzle rating {p.rating}</span>
            </span>
            {solved.has(p.id)
              ? <span className="row" style={{ color: 'var(--green-hi)', gap: 4 }}><CheckCircle2 size={17} /> Solved</span>
              : <span className="tag">Play</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function uciOf(m: GameMove): string {
  return m.drop ? `${m.drop}@${m.to}` : `${m.from}${m.to}${m.promotion ?? ''}`;
}
function parseUci(u: string) {
  return { from: u.slice(0, 2), to: u.slice(2, 4), promotion: (u[4] as PieceType) || undefined };
}

export function PuzzlePlayer({ puzzle, go }: { puzzle: Puzzle; go: (h: string) => void }) {
  const settings = useSettings();
  const playerColor: Color = (puzzle.fen.split(' ')[1] as Color) === 'b' ? 'b' : 'w';
  const idxRef = useRef(0);
  const [idx, setIdx] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: 'good' | 'bad' | 'info'; text: string } | null>(null);
  const [solved, setSolved] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const scriptedRef = useRef(false);
  const awardedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const ctrl = useBoardController({
    variant: 'standard',
    fen: puzzle.fen,
    movableColor: solved ? null : playerColor,
    active: !solved,
    onAfterMove: (m: GameMove, game: VariantGame) => {
      void game;
      if (scriptedRef.current) {
        scriptedRef.current = false;
        const next = idxRef.current + 1;
        idxRef.current = next; setIdx(next);
        if (next >= puzzle.solution.length) finish(true);
        else setFeedback({ kind: 'info', text: 'Good. Keep going…' });
        return;
      }
      const expected = puzzle.solution[idxRef.current];
      if (uciOf(m).toLowerCase() === expected.toLowerCase()) {
        sounds.success();
        setFeedback({ kind: 'good', text: idxRef.current + 1 >= puzzle.solution.length ? '' : 'Correct! Opponent replies…' });
        const next = idxRef.current + 1;
        idxRef.current = next; setIdx(next);
        if (next >= puzzle.solution.length) { finish(true); return; }
        // scripted opponent reply
        const oppUci = puzzle.solution[next];
        timerRef.current = window.setTimeout(() => {
          scriptedRef.current = true;
          const u = parseUci(oppUci);
          ctrlRef.current?.applyInput({ from: u.from, to: u.to, promotion: u.promotion });
        }, 700);
      } else {
        // wrong move: take it back
        sounds.illegal();
        setShakeKey((k) => k + 1);
        setAttempts((a) => a + 1);
        setFeedback({ kind: 'bad', text: 'Not the best move — try again. Tap the piece to take it back automatically.' });
        window.setTimeout(() => { ctrl.game.undo(); ctrl.bump(); }, 350);
        if (!awardedRef.current) {
          awardedRef.current = true;
          const s = getSettings();
          setSettings({ puzzleRating: Math.max(100, s.puzzleRating - 6) });
        }
      }
    },
  });
  const ctrlRef = useRef(ctrl);
  ctrlRef.current = ctrl;

  function finish(_won: boolean) {
    setSolved(true);
    setFeedback({ kind: 'good', text: puzzle.explanation });
    sounds.win();
    const s = getSettings();
    const already = s.puzzlesSolved.includes(puzzle.id);
    setSettings({
      puzzleRating: s.puzzleRating + (already ? 0 : 14),
      puzzlesSolved: already ? s.puzzlesSolved : [...s.puzzlesSolved, puzzle.id],
    });
  }

  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);
  // reset when puzzle id changes
  useEffect(() => {
    idxRef.current = 0; setIdx(0); setSolved(false); setFeedback(null); setAttempts(0); awardedRef.current = false; scriptedRef.current = false;
    ctrl.reset('standard', puzzle.fen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const nextUci = puzzle.solution[idx];
  const hint = () => {
    if (!nextUci) return;
    ctrl.setSelected(nextUci.slice(0, 2));
    setFeedback({ kind: 'info', text: puzzle.hint });
    sounds.move();
  };
  const resetPuzzle = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    idxRef.current = 0; setIdx(0); setSolved(false); setFeedback(null); setAttempts(0); scriptedRef.current = false;
    ctrl.reset('standard', puzzle.fen);
  };

  const game = ctrl.game;
  const checkSq = game.isCheck() ? game.kingSquare(game.turn()) : null;
  void settings;

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <button className="btn btn-ghost btn-sm mb14" onClick={() => go('#/puzzles')}><ChevronLeft size={16} /> All puzzles</button>
      <div className="row spread wrap">
        <div>
          <h1 style={{ fontSize: 23, marginBottom: 2 }}>{puzzle.title}</h1>
          <p className="muted small" style={{ margin: 0 }}><Target size={14} style={{ verticalAlign: -2 }} /> {puzzle.theme} · Rated {puzzle.rating} · You play {playerColor === 'w' ? 'White' : 'Black'}</p>
        </div>
        <span className="tag rated"><Trophy size={12} style={{ verticalAlign: -1 }} /> {settings.puzzleRating} rating</span>
      </div>

      <div key={shakeKey} className={feedback?.kind === 'bad' ? 'shake' : ''} style={{ marginTop: 14 }}>
        <Board
          board={game.board()}
          orientation={playerColor}
          turn={game.turn()}
          theme={settings.boardTheme}
          showCoords={settings.showCoordinates}
          interactive={!solved}
          movableColor={playerColor}
          selected={ctrl.selected}
          legalMoves={ctrl.legalMoves}
          lastMove={ctrl.lastMove && !ctrl.lastMove.drop ? { from: ctrl.lastMove.from, to: ctrl.lastMove.to } : null}
          checkSquare={checkSq}
          onTapSquare={ctrl.tapSquare}
        />
      </div>

      {feedback && (
        <div className="card mt14" style={{ borderColor: feedback.kind === 'bad' ? 'rgba(214,79,79,.5)' : feedback.kind === 'good' ? 'rgba(98,153,36,.55)' : undefined }}>
          <p style={{ margin: 0, color: feedback.kind === 'bad' ? '#ff9d97' : 'var(--heading)' }}>{feedback.text}</p>
          {solved && <p className="small muted mt8" style={{ marginBottom: 0 }}>Solved{attempts ? ` with ${attempts} wrong attempt${attempts > 1 ? 's' : ''}` : ''} · Puzzle rating {settings.puzzleRating}</p>}
        </div>
      )}
      {!feedback && <p className="muted small mt14 center">Find the best move. {puzzle.solution.length > 1 ? 'Your opponent replies, then you finish it.' : ''}</p>}

      <div className="control-row">
        <button className="btn btn-secondary" onClick={hint} disabled={solved}><Lightbulb size={16} /> Hint</button>
        <button className="btn btn-secondary" onClick={resetPuzzle}><RotateCcw size={16} /> Restart</button>
        <button className="btn" onClick={() => {
          const next = PUZZLES[(PUZZLES.indexOf(puzzle) + 1) % PUZZLES.length];
          go(`#/puzzle/${next.id}`);
        }}>Next puzzle</button>
      </div>

      {ctrl.pendingPromo && (
        <PromotionModal color={ctrl.pendingPromo.color} onPick={ctrl.confirmPromotion}
          onCancel={() => { const from = ctrl.pendingPromo?.from; ctrl.setPendingPromo(null); if (from) ctrl.setSelected(from); }} />
      )}
    </div>
  );
}
