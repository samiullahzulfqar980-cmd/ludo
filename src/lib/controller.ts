import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VariantGame, type Color, type GameMove, type PieceType, type VariantKey } from './variantGame';
import { sounds } from './sound';
import { haptic } from './native';
import { getSettings } from './store';

/**
 * Shared tap/drag-to-move logic for the game, puzzle and analysis screens.
 * Owns a VariantGame instance (in a ref) plus selection / promotion state.
 */
export function useBoardController(opts: {
  variant: VariantKey;
  fen?: string;
  /** colour(s) the local human may move. null = nobody (playback). */
  movableColor: Color | 'both' | null;
  active?: boolean;
  onAfterMove?: (m: GameMove, game: VariantGame) => void;
  onIllegal?: () => void;
}) {
  const gameRef = useRef<VariantGame | null>(null);
  if (!gameRef.current) gameRef.current = new VariantGame(opts.variant, opts.fen);
  const game = gameRef.current;
  const [, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [dropPiece, setDropPiece] = useState<PieceType | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string; color: Color } | null>(null);
  const [failedNonce, setFailedNonce] = useState(0);
  const movableRef = useRef(opts.movableColor);
  movableRef.current = opts.movableColor;
  const activeRef = useRef(opts.active !== false);
  activeRef.current = opts.active !== false;
  const cbRef = useRef(opts.onAfterMove);
  cbRef.current = opts.onAfterMove;

  const bumpTimer = useRef<number | null>(null);
  const scheduleBump = useCallback(() => {
    if (bumpTimer.current) window.clearTimeout(bumpTimer.current);
    bumpTimer.current = window.setTimeout(() => bump(), 30);
  }, [bump]);
  useEffect(() => () => { if (bumpTimer.current) window.clearTimeout(bumpTimer.current); }, []);

  const legalMoves = useMemo(() => {
    void failedNonce;
    return game.legalMoves();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, selected, dropPiece, pendingPromo, opts.variant, opts.fen]);

  const applyInput = useCallback((input: { from: string; to: string; promotion?: PieceType; drop?: PieceType }): GameMove | null => {
    const m = game.move(input);
    if (!m) {
      sounds.illegal(); void haptic('error');
      opts.onIllegal?.();
      return null;
    }
    setSelected(null); setDropPiece(null); setPendingPromo(null);
    if (m.captured) sounds.capture();
    else if (m.flags?.includes('c')) sounds.castle();
    else sounds.move();
    const st = game.status();
    if (st.check && !st.over) { window.setTimeout(() => sounds.check(), 90); }
    void haptic(m.captured ? 'medium' : 'light');
    bump();
    cbRef.current?.(m, game);
    scheduleBump();
    return m;
  }, [game, bump, scheduleBump, opts]);

  const tapSquare = useCallback((sq: string) => {
    if (!activeRef.current) return;
    if (game.status().over) return;
    const settings = getSettings();
    const movable = movableRef.current;
    if (!movable) return;
    const turn = game.turn();
    if (movable !== 'both' && movable !== turn) return;

    if (dropPiece) {
      applyInput({ from: '', to: sq, drop: dropPiece });
      return;
    }

    if (selected) {
      const cands = game.legalMoves().filter((m) => !m.drop && m.from === selected && m.to === sq);
      if (cands.length) {
        const promos = cands.filter((c) => c.promotion);
        if (promos.length > 1 && !settings.autoQueen) {
          setPendingPromo({ from: selected, to: sq, color: turn });
          return;
        }
        const promo = promos.find((c) => c.promotion === 'q')?.promotion;
        applyInput({ from: selected, to: sq, promotion: promo as PieceType | undefined });
        return;
      }
    }

    const piece = game.get(sq);
    if (piece && piece.color === turn) {
      setSelected((prev) => (prev === sq ? null : sq));
      setDropPiece(null);
      return;
    }
    setSelected(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, dropPiece, selected, applyInput]);

  const confirmPromotion = useCallback((piece: PieceType) => {
    if (!pendingPromo) return;
    const { from, to } = pendingPromo;
    setPendingPromo(null);
    applyInput({ from, to, promotion: piece });
  }, [pendingPromo, applyInput]);

  const reset = useCallback((variant = opts.variant, fen?: string) => {
    gameRef.current = new VariantGame(variant, fen);
    setSelected(null); setDropPiece(null); setPendingPromo(null);
    bump();
  }, [bump, opts.variant]);

  return {
    game, selected, setSelected, dropPiece, setDropPiece,
    pendingPromo, setPendingPromo, confirmPromotion,
    tapSquare, applyInput, legalMoves, bump, reset,
    lastMove: game.history.length ? game.history[game.history.length - 1] : null,
  };
}
