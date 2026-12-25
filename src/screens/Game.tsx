import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRightLeft, Bot, Flag, Handshake, RotateCcw, Share2, Undo2, X } from 'lucide-react';
import { Board, GLYPH, pieceClass } from '../components/Board';
import { useBoardController } from '../lib/controller';
import { opponentOf, variantName, type Color, type GameMove, type PieceType, type VariantKey } from '../lib/variantGame';
import { parseTc } from '../lib/data';
import { stockfish, type EngineLine } from '../lib/engine';
import { useSettings, setSettings } from '../lib/store';
import { sounds } from '../lib/sound';
import { haptic, shareText } from '../lib/native';

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export function formatClock(ms: number): string {
  if (!isFinite(ms)) return '∞';
  const s = Math.max(0, ms / 1000);
  const m = Math.floor(s / 60); const sec = s - m * 60;
  if (s < 20) return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
  return `${m}:${String(Math.floor(sec)).padStart(2, '0')}`;
}

export function PromotionModal({ color, onPick, onCancel }: { color: Color; onPick: (p: PieceType) => void; onCancel: () => void }) {
  return (
    <div className="overlay" onClick={onCancel}>
      <div className="modal center" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Promote pawn to">
        <h3>Promote to</h3>
        <div className="promo-row">
          {(['q', 'n', 'r', 'b'] as PieceType[]).map((t) => (
            <button key={t} className="promo-btn" onClick={() => onPick(t)} aria-label={`Promote to ${t}`}>
              <span className={`piece ${pieceClass(color)}`} style={{ fontSize: 52 }}>{GLYPH[color][t]}</span>
            </button>
          ))}
        </div>
        <button className="btn btn-ghost btn-sm mt14" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function CapturedRow({ pieces, color, diff }: { pieces: PieceType[]; color: Color; diff: number }) {
  const glyphColor: Color = opponentOf(color);
  return (
    <div className="captured" aria-label="Captured pieces">
      {pieces.slice(0, 18).map((t, i) => (
        <span key={i} className={`piece ${pieceClass(glyphColor)}`} style={{ fontSize: 19 }}>{GLYPH[glyphColor][t]}</span>
      ))}
      {pieces.length > 18 && <span className="plus">+{pieces.length - 18}</span>}
      {diff > 0 && <span className="plus">+{diff}</span>}
    </div>
  );
}

function botPickVariant(game: ReturnType<typeof useBoardController>['game'], difficulty: string): GameMove | null {
  const moves = game.legalMoves();
  if (!moves.length) return null;
  const bot = game.turn();
  if (difficulty === 'easy' && Math.random() < 0.45) return moves[Math.floor(Math.random() * moves.length)];
  let best: GameMove | null = null; let bestScore = -Infinity;
  const evalFor = (g: typeof game) => {
    let s = 0;
    for (const row of g.board()) for (const c of row) if (c) {
      const v = VALUES[c.type]; s += c.color === bot ? v : -v;
    }
    if (bot === 'w') s += (g.checks.w - g.checks.b) * 0.4; else s += (g.checks.b - g.checks.w) * 0.4;
    if (g.variant === 'kingOfTheHill') {
      const ksq = g.kingSquare(bot);
      if (ksq && ['d4', 'e4', 'd5', 'e5'].includes(ksq)) s += 100;
    }
    if (g.variant === 'racingKings') {
      const ksq = g.kingSquare(bot);
      if (ksq) s += (parseInt(ksq[1]) - 1) * 2;
      if (ksq && ksq[1] === '8') s += 100;
    }
    return s;
  };
  for (const m of moves) {
    const clone = game.cloneForSearch();
    const applied = clone.move({ from: m.from, to: m.to, promotion: m.promotion, drop: m.drop });
    if (!applied) continue;
    let score = evalFor(clone) * 10;
    const st = clone.status();
    if (st.over && st.winner === bot) score += 100000;
    if (applied.captured) score += VALUES[applied.captured] * 2;
    if (clone.isCheck()) score += 3;
    if (difficulty === 'easy') score += Math.random() * 60;
    else if (difficulty === 'medium') score += Math.random() * 6;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best ?? moves[0];
}

export default function GameScreen({ params, go }: { params: URLSearchParams; go: (h: string) => void }) {
  const settings = useSettings();
  const variant = (params.get('variant') as VariantKey) || 'standard';
  const tcLabel = params.get('tc') || 'unlimited';
  const { base, inc } = useMemo(() => parseTc(tcLabel), [tcLabel]);
  const mode = params.get('mode') === 'friend' ? 'friend' : 'computer';
  const humanColor: Color = params.get('color') === 'b' ? 'b' : 'w';
  const opponentName = params.get('opponent') || 'Stockfish-ish';
  const opponentRating = params.get('rating') || '2400';
  const difficulty = params.get('difficulty') || 'medium';

  const initialFen = params.get('fen') || undefined;
  const ctrl = useBoardController({
    variant,
    fen: initialFen,
    movableColor: mode === 'computer' ? humanColor : 'both',
    onAfterMove: (m) => {
      if (isFinite(base)) setClocks((c) => ({ ...c, [m.color]: c[m.color] + inc * 1000 }));
    },
  });
  const { game } = ctrl;
  const [orientation, setOrientation] = useState<Color>(mode === 'computer' ? humanColor : 'w');
  const [clocks, setClocks] = useState<{ w: number; b: number }>({ w: base * 1000, b: base * 1000 });
  const [resultOverride, setResultOverride] = useState<{ over: true; winner: Color | 'draw'; reason: string; title: string } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [drawOffer, setDrawOffer] = useState<null | 'pending' | 'declined'>(null);
  const [showAnaly, setShowAnaly] = useState(false);
  const [engLine, setEngLine] = useState<EngineLine | null>(null);
  const [toast, setToast] = useState('');
  const [resultDismissed, setResultDismissed] = useState(false);
  const countedRef = useRef(false);
  const lastTickRef = useRef<number>(Date.now());

  const status = resultOverride ?? game.status();
  const over = status.over;
  const live = viewPly === null;
  const turn = game.turn();

  useEffect(() => { setClocks({ w: base * 1000, b: base * 1000 }); setResultOverride(null); setViewPly(null); countedRef.current = false; }, [variant, base]);

  // clocks
  useEffect(() => {
    if (!isFinite(base) || over || game.history.length === 0) { lastTickRef.current = Date.now(); return; }
    const id = window.setInterval(() => {
      const now = Date.now(); const dt = now - lastTickRef.current; lastTickRef.current = now;
      if (over) return;
      setClocks((c) => {
        const t = game.turn();
        const next = { ...c, [t]: c[t] - dt };
        if (next[t] <= 0) {
          window.setTimeout(() => {
            const winner = opponentOf(t);
            setResultOverride((prev) => prev ?? { over: true, winner, reason: `${t === 'w' ? 'White' : 'Black'} ran out of time`, title: `${winner === 'w' ? 'White' : 'Black'} wins on time` });
            sounds.lose();
          }, 0);
          return { ...next, [t]: 0 };
        }
        return next;
      });
    }, 120);
    return () => { window.clearInterval(id); lastTickRef.current = Date.now(); };
  }, [base, over, game, turn]);

  // game-over bookkeeping
  useEffect(() => {
    if (status.over && !countedRef.current) {
      countedRef.current = true;
      setSettings({ gamesPlayed: settings.gamesPlayed + 1 });
      if (status.winner === humanColor && mode === 'computer') sounds.win();
      else if (status.winner !== 'draw') sounds.lose();
      else sounds.success();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.over]);

  // bot move
  useEffect(() => {
    if (mode !== 'computer' || over || live === false) return;
    if (turn === humanColor || game.history.length >= 0 && turn === humanColor) return;
    let cancelled = false;
    const fenAtStart = game.fen();
    setBotThinking(true);
    const think = async () => {
      await new Promise((r) => window.setTimeout(r, difficulty === 'easy' ? 350 : 650));
      if (cancelled) return;
      let applied: GameMove | null = null;
      if (game.supportsStockfish() && variant !== 'chess960') {
        try {
          const res = await stockfish.bestMove(game.fen(), { difficulty: difficulty as 'easy' | 'medium' | 'hard' });
          if (cancelled || game.fen() !== fenAtStart) return;
          if (res.uci && res.uci.length >= 4) {
            applied = ctrl.applyInput({ from: res.uci.slice(0, 2), to: res.uci.slice(2, 4), promotion: (res.uci[4] as PieceType) || undefined });
          }
        } catch { /* fall through */ }
      }
      if (!applied && !cancelled && game.fen() === fenAtStart) {
        const pick = botPickVariant(game, difficulty);
        if (pick) ctrl.applyInput({ from: pick.from, to: pick.to, promotion: pick.promotion, drop: pick.drop });
      }
      if (!cancelled) setBotThinking(false);
    };
    void think();
    return () => { cancelled = true; setBotThinking(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, over, mode, game.history.length]);

  // in-game engine line
  useEffect(() => {
    if (!showAnaly || over) return;
    let cancelled = false;
    const fen = game.fen();
    const t = window.setTimeout(async () => {
      const res = await stockfish.bestMove(fen, { depth: Math.min(16, settings.engineDepth), movetimeMs: 900 });
      if (cancelled) return;
      const line = res.lines[0];
      if (line && res.source === 'stockfish') {
        try {
          const c = new Chess(fen);
          const sans: string[] = [];
          for (const u of line.pvUci) { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: (u[4] as PieceType) || undefined }); if (!m) break; sans.push(m.san); }
          setEngLine({ ...line, pvSan: sans.join(' ') });
        } catch { setEngLine(line); }
      } else if (line) setEngLine(line);
    }, 250);
    return () => { cancelled = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAnaly, game.history.length, over]);

  const showToast = (t: string) => { setToast(t); window.setTimeout(() => setToast(''), 2600); };

  const rematch = () => {
    ctrl.reset(variant, initialFen);
    setClocks({ w: base * 1000, b: base * 1000 });
    setResultOverride(null); setViewPly(null); countedRef.current = false; setEngLine(null); setResultDismissed(false);
    sounds.start();
  };

  const undo = () => {
    if (botThinking) return;
    setResultOverride(null); setViewPly(null); countedRef.current = false;
    if (mode === 'computer') { game.undo(); if (game.turn() !== humanColor) game.undo(); }
    else game.undo();
    stockfish.stop();
    ctrl.bump();
    sounds.move();
  };

  const offerDraw = () => {
    if (mode === 'computer') {
      setDrawOffer('pending');
      window.setTimeout(() => {
        // Bot accepts when not clearly winning.
        let mat = 0;
        for (const row of game.board()) for (const c of row) if (c) mat += (c.color === opponentOf(humanColor) ? VALUES[c.type] : -VALUES[c.type]);
        const botAhead = mat > 1.5;
        if (!botAhead && game.history.length > 20) {
          setResultOverride({ over: true, winner: 'draw', reason: 'Draw by agreement', title: 'Draw' });
          setDrawOffer(null); sounds.success();
        } else { setDrawOffer('declined'); window.setTimeout(() => setDrawOffer(null), 2400); }
      }, 900);
    } else {
      setDrawOffer('pending');
    }
  };

  const shareResult = async () => {
    const pgn = game.pgn();
    const text = `${status.title ?? 'Chess game'} (${variantName(variant)} ${tcLabel})\n${pgn}`;
    const r = await shareText('Chess game', text);
    showToast(r === 'clipboard' ? 'PGN copied to clipboard' : r === 'failed' ? 'Sharing unavailable' : 'Shared!');
  };

  const capturedW = game.capturedBy('w'); const capturedB = game.capturedBy('b');
  const matDiff = useMemo(() => {
    const sum = (arr: PieceType[]) => arr.reduce((a, t) => a + VALUES[t], 0);
    return sum(capturedW) - sum(capturedB);
  }, [capturedW, capturedB]);

  const boardToShow = live ? game.board() : game.boardAtPly(viewPly ?? 0);
  const checkSq = live && game.isCheck() && !over ? game.kingSquare(turn) : (over && game.isCheck() ? game.kingSquare(turn) : null);
  const lastMoveShown = live ? ctrl.lastMove : (viewPly && viewPly > 0 ? game.history[viewPly - 1] : null);

  const topColor: Color = opponentOf(orientation);
  const bottomColor: Color = orientation;
  const playerName = (c: Color) => mode === 'computer'
    ? (c === humanColor ? `${settings.username} (you)` : opponentName)
    : (c === 'w' ? 'White' : 'Black');
  const playerRating = (c: Color) => mode === 'computer' ? (c === humanColor ? '1500' : opponentRating) : (c === 'w' ? 'White' : 'Black');

  const pocketRow = (c: Color) => {
    if (variant !== 'crazyhouse') return null;
    const pocket = game.pocketFor(c);
    const entries = (Object.keys(pocket) as PieceType[]).filter((t) => pocket[t] > 0);
    if (!entries.length) return null;
    const canDrop = live && !over && game.turn() === c && (mode === 'friend' || c === humanColor);
    return (
      <div className="pocket-row" aria-label={`${playerName(c)} pocket`}>
        <span className="tiny muted">Pocket:</span>
        {entries.map((t) => (
          <button key={t} className={`pocket-piece ${ctrl.dropPiece === t && canDrop ? 'sel' : ''}`} disabled={!canDrop}
            onClick={() => { ctrl.setDropPiece(ctrl.dropPiece === t ? null : t); ctrl.setSelected(null); void haptic('light'); }}
            aria-label={`Drop ${t}`}>
            <span className={`piece ${pieceClass(c)}`} style={{ fontSize: 30 }}>{GLYPH[c][t]}</span>
            {pocket[t] > 1 && <span className="cnt">×{pocket[t]}</span>}
          </button>
        ))}
        {ctrl.dropPiece && canDrop && <span className="tiny" style={{ color: 'var(--green-hi)' }}>Tap a square to drop</span>}
      </div>
    );
  };

  const playerBar = (c: Color) => (
    <div>
      <div className="player-bar">
        <span className="p-avatar">{mode === 'computer' && c !== humanColor ? GLYPH[c].k : playerName(c).slice(0, 1)}</span>
        <div style={{ minWidth: 0 }}>
          <div className="p-name">{playerName(c)} <span className="p-rating">{playerRating(c) === 'White' || playerRating(c) === 'Black' ? '' : `(${playerRating(c)})`}</span>
            {variant === 'threeCheck' && <span className="tiny" style={{ color: 'var(--gold)', marginLeft: 5 }}>{'✓'.repeat(game.checksFor(c))}{'○'.repeat(Math.max(0, 3 - game.checksFor(c)))}</span>}
            {mode === 'computer' && c !== humanColor && botThinking && <span className="thinking" style={{ marginLeft: 8 }}><i /><i /><i /> thinking</span>}
          </div>
          <CapturedRow pieces={c === 'w' ? capturedW : capturedB} color={c} diff={c === 'w' ? matDiff : -matDiff} />
        </div>
        <div className={`clockbox ${!over && live && turn === c && isFinite(base) ? 'active' : ''} ${isFinite(base) && clocks[c] < 20000 ? 'low' : ''}`}>
          {formatClock(clocks[c])}
        </div>
      </div>
      {pocketRow(c)}
    </div>
  );

  const arrowMove = engLine && showAnaly && live && engLine.pvUci[0] && engLine.pvUci[0].length >= 4
    ? { from: engLine.pvUci[0].slice(0, 2), to: engLine.pvUci[0].slice(2, 4) } : null;

  return (
    <div className="game-layout">
      <div>
        {playerBar(topColor)}
        <div className="board-frame" style={{ maxWidth: 'min(94vw, 640px)' }}>
          <Board
            board={boardToShow}
            orientation={orientation}
            turn={turn}
            theme={settings.boardTheme}
            showCoords={settings.showCoordinates}
            interactive={live && !over && !botThinking}
            movableColor={mode === 'computer' ? humanColor : 'both'}
            selected={live ? ctrl.selected : null}
            legalMoves={live ? ctrl.legalMoves : []}
            lastMove={lastMoveShown ? { from: lastMoveShown.from || lastMoveShown.to, to: lastMoveShown.to } : null}
            checkSquare={over ? null : checkSq}
            dropMode={live && !!ctrl.dropPiece}
            arrow={arrowMove}
            onTapSquare={(sq) => { if (!live) setViewPly(null); ctrl.tapSquare(sq); }}
          />
        </div>
        {playerBar(bottomColor)}
        {variant === 'threeCheck' && <p className="tiny muted center" style={{ marginTop: 2 }}>First to give 3 checks wins · White {game.checksFor('w')}/3 — Black {game.checksFor('b')}/3</p>}
        {variant === 'kingOfTheHill' && <p className="tiny muted center" style={{ marginTop: 2 }}>Bring your king to d4, e4, d5 or e5 to win.</p>}
        {variant === 'atomic' && <p className="tiny muted center" style={{ marginTop: 2 }}>Captures explode non-pawn neighbours. Blow up the enemy king!</p>}
        {variant === 'racingKings' && <p className="tiny muted center" style={{ marginTop: 2 }}>Race your king to rank 8. Giving check is illegal.{!resultOverride && game.status().pendingRace ? ' White reached the 8th rank — Black must reply now or lose!' : ''}</p>}

        {!over && (
          <div className="control-row">
            <button className="btn btn-danger" onClick={() => setConfirmResign(true)}><Flag size={16} /> Resign</button>
            <button className="btn btn-secondary" onClick={offerDraw} disabled={drawOffer === 'pending'}><Handshake size={16} /> {drawOffer === 'pending' ? 'Offer sent…' : 'Offer draw'}</button>
            <button className="btn btn-secondary" onClick={() => { setOrientation(opponentOf(orientation)); void haptic('light'); }}><ArrowRightLeft size={16} /> Flip</button>
            <button className="btn btn-secondary" onClick={undo} disabled={!game.history.length || botThinking}><Undo2 size={16} /> Takeback</button>
          </div>
        )}
        {drawOffer === 'declined' && <p className="small center mt8" style={{ color: '#ff9d97' }}>Draw declined</p>}
        {showAnaly && engLine && (
          <div className="engine-line mt14">
            <Bot size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            {engLine.mateIn !== undefined ? `Mate ${engLine.mateIn > 0 ? 'for White' : 'for Black'} in ${Math.abs(engLine.mateIn)}` : `Eval ${((engLine.scoreCp ?? 0) / 100).toFixed(1)}`}
            {' · '}<strong style={{ color: 'var(--heading)' }}>{engLine.pvSan}</strong>
            <span className="muted"> (depth {engLine.depth})</span>
          </div>
        )}
      </div>

      <aside>
        <div className="moves-panel">
          <div className="moves-head">
            <div>
              <div style={{ color: 'var(--heading)', fontWeight: 600 }}>{variantName(variant)} · {tcLabel === 'unlimited' ? '∞' : tcLabel}</div>
              <div className="tiny muted">{mode === 'computer' ? `vs ${opponentName} (${difficulty})` : 'Two players, this device'}</div>
            </div>
            <button className="icon-btn" onClick={shareResult} aria-label="Share game (PGN)"><Share2 size={18} /></button>
          </div>
          {over && (
            <div className="result-banner" style={{ padding: '14px 14px 4px' }}>
              <div className="big">{status.title}</div>
              <div className="small muted">{status.reason} · {game.history.length} moves</div>
            </div>
          )}
          <div className="moves-list">
            {game.history.length === 0 && <p className="muted small center" style={{ padding: 14 }}>{mode === 'computer' && humanColor === 'b' ? `${opponentName} is thinking…` : 'Make your move — tap a piece, then a highlighted square.'}</p>}
            {Array.from({ length: Math.ceil(game.history.length / 2) }).map((_, i) => (
              <div className="move-pair" key={i}>
                <span className="move-no">{i + 1}.</span>
                {[game.history[i * 2], game.history[i * 2 + 1]].map((m, j) => (
                  <button key={j} className={`move-san ${(live ? game.history.length : (viewPly ?? 0)) === i * 2 + j + 1 ? 'cur' : ''}`}
                    onClick={() => setViewPly(i * 2 + j + 1 === game.history.length ? null : i * 2 + j + 1)}>
                    {m?.san ?? ''}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', display: 'grid', gap: 8 }}>
            {!live && <button className="btn btn-secondary btn-sm" onClick={() => setViewPly(null)}>Back to live position</button>}
            <div className="row">
              <button className={`btn btn-sm grow ${showAnaly ? '' : 'btn-secondary'}`} onClick={() => setShowAnaly(!showAnaly)}><Bot size={15} /> Engine {showAnaly ? 'on' : 'off'}</button>
              <button className="btn btn-secondary btn-sm grow" onClick={() => go('#/analysis')}><RotateCcw size={15} /> Analysis board</button>
            </div>
            {over && resultDismissed && <button className="btn btn-secondary btn-sm" onClick={() => setResultDismissed(false)}>Show result</button>}
            {over && (
              <div className="row">
                <button className="btn btn-sm grow" onClick={rematch}><RotateCcw size={15} /> Rematch</button>
                <button className="btn btn-secondary btn-sm grow" onClick={() => go('#/')}>New game</button>
              </div>
            )}
          </div>
        </div>
        <p className="tiny muted mt8 center">Engine: local Stockfish (WASM) with on-device fallback · Sounds & haptics in Settings</p>
      </aside>

      {ctrl.pendingPromo && (
        <PromotionModal color={ctrl.pendingPromo.color} onPick={ctrl.confirmPromotion}
          onCancel={() => { const from = ctrl.pendingPromo?.from; ctrl.setPendingPromo(null); if (from) ctrl.setSelected(from); }} />
      )}

      {confirmResign && (
        <div className="overlay" onClick={() => setConfirmResign(false)}>
          <div className="modal center" onClick={(e) => e.stopPropagation()}>
            <h3>Resign the game?</h3>
            <p className="muted small">{mode === 'computer' ? `${opponentName} will win.` : `${turn === 'w' ? 'White' : 'Black'} resigns.`}</p>
            <div className="row mt14">
              <button className="btn btn-ghost grow" onClick={() => setConfirmResign(false)}>Cancel</button>
              <button className="btn grow" style={{ background: 'var(--red)' }} onClick={() => {
                const winner: Color = mode === 'computer' ? opponentOf(humanColor) : opponentOf(turn);
                setResultOverride({ over: true, winner, reason: `${mode === 'computer' ? 'You resigned' : `${turn === 'w' ? 'White' : 'Black'} resigned`}`, title: `${winner === 'w' ? 'White' : 'Black'} wins` });
                setConfirmResign(false); sounds.lose();
              }}><Flag size={16} /> Resign</button>
            </div>
          </div>
        </div>
      )}

      {drawOffer === 'pending' && mode === 'friend' && (
        <div className="overlay">
          <div className="modal center">
            <Handshake size={30} color="var(--green-hi)" />
            <h3 className="mt8">Draw offered</h3>
            <p className="muted small">{turn === 'w' ? 'Black' : 'White'}, accept the draw?</p>
            <div className="row mt14">
              <button className="btn btn-ghost grow" onClick={() => { setDrawOffer('declined'); window.setTimeout(() => setDrawOffer(null), 2000); }}>Decline</button>
              <button className="btn grow" onClick={() => { setResultOverride({ over: true, winner: 'draw', reason: 'Draw by agreement', title: 'Draw' }); setDrawOffer(null); sounds.success(); }}>Accept draw</button>
            </div>
          </div>
        </div>
      )}

      {over && !resultDismissed && (
        <div className="overlay" style={{ background: 'rgba(10,9,8,.45)' }} onClick={() => setResultDismissed(true)}>
          <div className="modal center" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn" style={{ float: 'right', marginTop: -8, marginRight: -8 }} onClick={() => setResultDismissed(true)} aria-label="Review final position"><X size={19} /></button>
            <div style={{ fontSize: 40 }}>{status.winner === 'draw' ? '🤝' : mode === 'computer' && status.winner === humanColor ? '🏆' : '♟️'}</div>
            <h2 style={{ fontSize: 24, marginTop: 4 }}>{status.title}</h2>
            <p className="muted">{status.reason}</p>
            <p className="small">PGN: <span className="muted">{game.pgn() || '—'}</span></p>
            <div className="row mt14">
              <button className="btn grow" onClick={rematch}><RotateCcw size={16} /> Rematch</button>
              <button className="btn btn-secondary grow" onClick={() => go('#/')}>New game</button>
            </div>
            <div className="row mt8">
              <button className="btn btn-ghost btn-sm grow" onClick={shareResult}><Share2 size={14} /> Share PGN</button>
              <button className="btn btn-ghost btn-sm grow" onClick={() => go('#/analysis')}><Bot size={14} /> Analyse</button>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
