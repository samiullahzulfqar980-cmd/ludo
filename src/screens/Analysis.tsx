import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRightLeft, Bot, ClipboardCopy, Play, RotateCcw, Shuffle, Undo2 } from 'lucide-react';
import { Board } from '../components/Board';
import { useBoardController } from '../lib/controller';
import { VARIANTS, variantName, type Color, type PieceType, type VariantKey } from '../lib/variantGame';
import { stockfish, type EngineLine, type EngineStatus } from '../lib/engine';
import { useSettings } from '../lib/store';
import { shareText } from '../lib/native';
import { PromotionModal } from './Game';
import { buildGameHash } from './Home';

function cpToWhitePercent(line: EngineLine | null): number {
  if (!line) return 50;
  if (line.mateIn !== undefined) return line.mateIn > 0 ? 100 : 0;
  const cp = line.scoreCp ?? 0;
  return Math.round(50 + 50 * (2 / (1 + Math.exp(-0.0045 * cp)) - 1));
}
function evalText(line: EngineLine | null): string {
  if (!line) return '—';
  if (line.mateIn !== undefined) return line.mateIn > 0 ? `M${line.mateIn}` : `-M${Math.abs(line.mateIn)}`;
  return ((line.scoreCp ?? 0) / 100).toFixed(1);
}

export default function Analysis({ params, go }: { params: URLSearchParams; go: (h: string) => void }) {
  const settings = useSettings();
  const initialFen = params.get('fen') || undefined;
  const initialVariant = (params.get('variant') as VariantKey) || 'standard';
  const [variant, setVariant] = useState<VariantKey>(initialVariant);
  const ctrl = useBoardController({ variant: initialVariant, fen: initialFen, movableColor: 'both' });
  const { game } = ctrl;
  const [orientation, setOrientation] = useState<Color>('w');
  const [engineOn, setEngineOn] = useState(true);
  const [line, setLine] = useState<EngineLine | null>(null);
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(stockfish.status);
  const [engineSource, setEngineSource] = useState<string>('');
  const [fenInput, setFenInput] = useState('');
  const [pgnInput, setPgnInput] = useState('');
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => stockfish.onStatus(setEngineStatus), []);
  useEffect(() => { void stockfish.ensure(); }, []);

  const showToast = (t: string) => { setToast(t); window.setTimeout(() => setToast(''), 2800); };

  // engine analysis (debounced, per position)
  useEffect(() => {
    if (!engineOn) { setLine(null); return; }
    if (!game.supportsStockfish()) { setLine(null); setEngineSource('Local bot evaluates variants material-wise'); return; }
    let cancelled = false;
    const fen = game.fen();
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      const res = await stockfish.bestMove(fen, { depth: settings.engineDepth, movetimeMs: 1600 });
      if (cancelled || !res.lines.length) return;
      const l = res.lines[0];
      setEngineSource(res.source === 'stockfish' ? 'Stockfish 19 lite (local WASM)' : 'Built-in JS engine (Stockfish unavailable)');
      if (res.source === 'stockfish') {
        try {
          const c = new Chess(fen); const sans: string[] = [];
          for (const u of l.pvUci) { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: (u[4] as PieceType) || undefined }); if (!m) break; sans.push(m.san); }
          setLine({ ...l, pvSan: sans.join(' ') });
        } catch { setLine(l); }
      } else setLine(l);
    }, 350);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineOn, game.history.length, variant, game.fen()]);

  const changeVariant = (v: VariantKey) => {
    setVariant(v); setViewPly(null); setLine(null);
    ctrl.reset(v);
  };

  const loadFen = () => {
    const fen = fenInput.trim();
    if (!fen) return;
    try {
      ctrl.reset(variant, fen); // VariantGame constructor throws on an invalid FEN
      setViewPly(null); setFenInput('');
      showToast('Position loaded');
    } catch {
      showToast('Invalid FEN — check the string and try again');
    }
  };
  const loadPgn = () => {
    try {
      const c = new Chess();
      c.loadPgn(pgnInput.trim());
      const verbose = c.history({ verbose: true });
      if (!verbose.length) throw new Error('no moves');
      ctrl.reset('standard');
      setVariant('standard'); setViewPly(null);
      const g = ctrl.game;
      for (const m of verbose) {
        const applied = g.move({ from: m.from, to: m.to, promotion: m.promotion });
        if (!applied) throw new Error(`Illegal move ${m.san}`);
      }
      ctrl.bump();
      showToast(`PGN loaded — ${verbose.length} half-moves`);
    } catch {
      showToast('Could not parse that PGN (standard chess only)');
    }
  };

  const copyFen = async () => {
    const r = await shareText('FEN', game.fen());
    showToast(r === 'clipboard' || r === 'web' || r === 'native' ? 'FEN copied / shared' : 'Copy unavailable here');
  };

  const live = viewPly === null;
  const boardToShow = live ? game.board() : game.boardAtPly(viewPly ?? 0);
  const wp = cpToWhitePercent(line);
  const arrow = engineOn && line?.pvUci[0] && line.pvUci[0].length >= 4 && live
    ? { from: line.pvUci[0].slice(0, 2), to: line.pvUci[0].slice(2, 4) } : null;

  return (
    <div>
      <div className="row spread wrap mb14">
        <div>
          <h1 style={{ fontSize: 23, marginBottom: 2 }}>Analysis board</h1>
          <p className="muted small" style={{ margin: 0 }}>Free board · {variantName(variant)} · Local Stockfish engine</p>
        </div>
        <span className={`tag ${engineStatus === 'ready' ? 'rated' : ''}`}>
          <Bot size={12} style={{ verticalAlign: -1 }} /> Stockfish: {engineStatus === 'ready' ? 'ready' : engineStatus === 'loading' ? 'loading…' : engineStatus === 'error' ? 'unavailable (JS fallback)' : 'idle'}
        </span>
      </div>

      <div className="game-layout" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}>
        <div>
          <div className="board-outer">
            {orientation === 'w' && (
              <div className="evalbar" aria-label="Evaluation">
                <div className="white-part" style={{ height: `${wp}%` }} />
                <span className="eval-label" style={{ bottom: wp > 50 ? 4 : undefined, top: wp <= 50 ? 4 : undefined, color: wp > 50 ? '#111' : '#ddd' }}>{evalText(line)}</span>
              </div>
            )}
            <div className="board-col">
              <Board
                board={boardToShow}
                orientation={orientation}
                turn={game.turn()}
                theme={settings.boardTheme}
                showCoords={settings.showCoordinates}
                interactive={live}
                movableColor="both"
                selected={live ? ctrl.selected : null}
                legalMoves={live ? ctrl.legalMoves : []}
                lastMove={ctrl.lastMove && live ? { from: ctrl.lastMove.from || ctrl.lastMove.to, to: ctrl.lastMove.to } : null}
                checkSquare={live && game.isCheck() ? game.kingSquare(game.turn()) : null}
                dropMode={live && !!ctrl.dropPiece}
                arrow={arrow}
                onTapSquare={(sq) => { if (!live) setViewPly(null); ctrl.tapSquare(sq); }}
              />
              {variant === 'crazyhouse' && (
                <div className="pocket-row mt8">
                  <span className="tiny muted">Pocket ({game.turn() === 'w' ? 'White' : 'Black'}):</span>
                  {(Object.keys(game.pocketFor(game.turn())) as PieceType[]).filter((t) => game.pocketFor(game.turn())[t] > 0).map((t) => (
                    <button key={t} className={`pocket-piece ${ctrl.dropPiece === t ? 'sel' : ''}`} onClick={() => ctrl.setDropPiece(ctrl.dropPiece === t ? null : t)}>
                      <span style={{ fontSize: 26 }} className={game.turn() === 'w' ? 'piece pw' : 'piece pb'}>{game.turn() === 'w' ? WHITE_GLYPH[t] : BLACK_GLYPH[t]}</span>
                      {game.pocketFor(game.turn())[t] > 1 && <span className="cnt">×{game.pocketFor(game.turn())[t]}</span>}
                    </button>
                  ))}
                  {Object.values(game.pocketFor(game.turn())).every((n) => n === 0) && <span className="tiny muted">empty — capture a piece to fill it</span>}
                </div>
              )}
            </div>
            {orientation === 'b' && (
              <div className="evalbar" aria-label="Evaluation" style={{ transform: 'rotate(180deg)' }}>
                <div className="white-part" style={{ height: `${wp}%` }} />
              </div>
            )}
          </div>
          <div className="control-row">
            <button className="btn btn-secondary" onClick={() => { ctrl.reset(variant); setViewPly(null); }}><RotateCcw size={16} /> Reset</button>
            <button className="btn btn-secondary" onClick={() => { game.undo(); setViewPly(null); ctrl.bump(); }} disabled={!game.history.length}><Undo2 size={16} /> Undo</button>
            <button className="btn btn-secondary" onClick={() => setOrientation(orientation === 'w' ? 'b' : 'w')}><ArrowRightLeft size={16} /> Flip</button>
            {variant === 'chess960' && <button className="btn btn-secondary" onClick={() => { ctrl.reset('chess960'); setViewPly(null); }}><Shuffle size={16} /> New 960 position</button>}
            <button className="btn" onClick={() => go(buildGameHash({ variant, tc: 'unlimited', mode: 'computer', color: game.turn(), difficulty: 'medium' }) + `&fen=${encodeURIComponent(game.fen())}`)}><Play size={16} /> Play from here</button>
          </div>
          {!live && <button className="btn btn-secondary btn-sm mt14" onClick={() => setViewPly(null)}>Back to live position</button>}
        </div>

        <aside style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <div className="card">
            <div className="row spread">
              <h3 style={{ margin: 0 }}><Bot size={17} style={{ verticalAlign: -3 }} /> Engine</h3>
              <button className={`toggle ${engineOn ? 'on' : ''}`} onClick={() => setEngineOn(!engineOn)} aria-label="Toggle engine" />
            </div>
            {engineOn ? (
              <>
                <div className="row mt14" style={{ alignItems: 'baseline' }}>
                  <span style={{ fontSize: 26, fontWeight: 700, color: line && ((line.scoreCp ?? 0) >= 0 || (line.mateIn ?? 0) > 0) ? 'var(--heading)' : 'var(--text)' }}>{evalText(line)}</span>
                  <span className="muted small">{line ? (line.mateIn !== undefined ? `mate in ${Math.abs(line.mateIn)} for ${line.mateIn > 0 ? 'White' : 'Black'}` : `${wp}% for White`) : 'calculating…'}</span>
                </div>
                {line && <div className="engine-line mt8"><strong style={{ color: 'var(--heading)' }}>{line.pvSan}</strong> <span className="muted">(depth {line.depth})</span></div>}
                <p className="tiny muted mt8" style={{ marginBottom: 0 }}>{engineSource || 'Stockfish 19 lite WASM, running locally in your browser.'} Green arrow = best move.</p>
              </>
            ) : <p className="small muted mt8" style={{ marginBottom: 0 }}>Engine off. Turn it on for live evaluation and the best-move arrow.</p>}
          </div>

          <div className="card">
            <h3>Position</h3>
            <div className="field-label">Variant</div>
            <div className="chip-row">
              {VARIANTS.map((v) => <button key={v.key} className={`chip ${variant === v.key ? 'sel' : ''}`} onClick={() => changeVariant(v.key)}>{v.short}</button>)}
            </div>
            <div className="field-label">FEN</div>
            <div className="engine-line" style={{ wordBreak: 'break-all', maxHeight: 92, overflow: 'auto' }}>{game.fen()}</div>
            <div className="row mt8">
              <button className="btn btn-ghost btn-sm grow" onClick={copyFen}><ClipboardCopy size={14} /> Copy FEN</button>
              <button className="btn btn-ghost btn-sm grow" onClick={async () => { const r = await shareText('PGN', game.pgn()); showToast(r === 'failed' ? 'Sharing unavailable' : 'PGN shared / copied'); }}>Share PGN</button>
            </div>
            <div className="mt14">
              <input className="input" placeholder="Paste a FEN to load…" value={fenInput} onChange={(e) => setFenInput(e.target.value)} />
              <button className="btn btn-secondary btn-sm mt8" onClick={loadFen}>Load FEN</button>
            </div>
            <div className="mt14">
              <textarea className="input" placeholder="Paste PGN (standard chess) to replay…" value={pgnInput} onChange={(e) => setPgnInput(e.target.value)} />
              <button className="btn btn-secondary btn-sm mt8" onClick={loadPgn}>Load PGN</button>
            </div>
          </div>

          <div className="card" style={{ padding: '10px 12px' }}>
            <h3 style={{ padding: '4px 2px 8px' }}>Moves</h3>
            <div style={{ maxHeight: 220, overflowY: 'auto' }}>
              {game.history.length === 0 && <p className="muted small center" style={{ padding: 10 }}>Play moves on the board — both colours.</p>}
              {Array.from({ length: Math.ceil(game.history.length / 2) }).map((_, i) => (
                <div className="move-pair" key={i}>
                  <span className="move-no">{i + 1}.</span>
                  {[game.history[i * 2], game.history[i * 2 + 1]].map((m, j) => (
                    <button key={j} className={`move-san ${(live ? game.history.length : (viewPly ?? 0)) === i * 2 + j + 1 ? 'cur' : ''}`}
                      onClick={() => setViewPly(i * 2 + j + 1 === game.history.length ? null : i * 2 + j + 1)}>{m?.san ?? ''}</button>
                  ))}
                </div>
              ))}
            </div>
            {game.status().over && <p className="small mt8" style={{ color: 'var(--heading)' }}>{game.status().title} — {game.status().reason}</p>}
          </div>
        </aside>
      </div>

      {ctrl.pendingPromo && (
        <PromotionModal color={ctrl.pendingPromo.color} onPick={ctrl.confirmPromotion}
          onCancel={() => { const from = ctrl.pendingPromo?.from; ctrl.setPendingPromo(null); if (from) ctrl.setSelected(from); }} />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

const WHITE_GLYPH: Record<string, string> = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' };
const BLACK_GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
