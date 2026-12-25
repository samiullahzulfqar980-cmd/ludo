import { useMemo, useState } from 'react';
import { Bot, ChevronRight, Crown, Flame, Play, Puzzle as PuzzleIcon, Swords, Trophy, User, Users } from 'lucide-react';
import { VARIANTS, variantName, type VariantKey, type Color } from '../lib/variantGame';
import { LOBBY, PUZZLES, TOURNAMENTS, TC_OPTIONS, BOT_PERSONAS } from '../lib/data';
import { MiniBoard, GLYPH } from '../components/Board';
import { useSettings } from '../lib/store';
import { sounds } from '../lib/sound';
import { haptic, shareText } from '../lib/native';

interface HomeProps { go: (hash: string) => void }

export function buildGameHash(o: { variant: VariantKey; tc: string; mode: 'computer' | 'friend'; color: 'w' | 'b' | 'random'; opponent?: string; rating?: number; difficulty?: string }) {
  const p = new URLSearchParams({
    variant: o.variant, tc: o.tc, mode: o.mode, color: o.color,
    ...(o.opponent ? { opponent: o.opponent } : {}),
    ...(o.rating ? { rating: String(o.rating) } : {}),
    ...(o.difficulty ? { difficulty: o.difficulty } : {}),
  });
  return `#/game?${p.toString()}`;
}

export default function Home({ go }: HomeProps) {
  const settings = useSettings();
  const [variant, setVariant] = useState<VariantKey>('standard');
  const [tc, setTc] = useState('5+0');
  const [mode, setMode] = useState<'computer' | 'friend'>('computer');
  const [color, setColor] = useState<'w' | 'b' | 'random'>('random');
  const [diff, setDiff] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [pairing, setPairing] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const puzzleOfDay = PUZZLES[2]; // queen mate in corner

  const startQuick = (value: string) => {
    sounds.start(); void haptic('light');
    const persona = BOT_PERSONAS[Math.floor(Math.random() * BOT_PERSONAS.length)];
    setPairing(persona.name);
    window.setTimeout(() => {
      setPairing(null);
      go(buildGameHash({ variant: 'standard', tc: value, mode: 'computer', color: 'random', opponent: persona.name, rating: persona.rating, difficulty: diff }));
    }, 1100);
  };

  const startCustom = () => {
    sounds.start(); void haptic('light');
    const resolved: Color = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    const persona = BOT_PERSONAS[Math.floor(Math.random() * BOT_PERSONAS.length)];
    go(buildGameHash({
      variant, tc, mode, color: resolved,
      opponent: mode === 'computer' ? persona.name : undefined,
      rating: mode === 'computer' ? persona.rating : undefined,
      difficulty: diff,
    }));
  };

  const joinedTournaments = useMemo(() => new Set<string>(), []);
  const [entered, setEntered] = useState<Set<string>>(joinedTournaments);

  const lobby = LOBBY;
  const showToast = (t: string) => { setToast(t); window.setTimeout(() => setToast(''), 2600); };

  return (
    <div className="hero">
      <div>
        <div className="card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 19 }}>
            <Swords size={21} color="var(--green-hi)" /> Quick pairing
            <span className="muted small" style={{ fontWeight: 400 }}>vs {settings.username === 'Guest' ? 'a player' : settings.username} · instant</span>
          </h2>
          <div className="quick-grid">
            {TC_OPTIONS.map((o) => (
              <button key={o.value} className="quick-tile" onClick={() => startQuick(o.value)} disabled={!!pairing}>
                <span className="tc">{o.label}</span><span className="sp">{o.speed}</span>
              </button>
            ))}
          </div>
          <p className="tiny muted mt8" style={{ marginBottom: 0 }}>One tap starts a game against a player (simulated opponent on this device — no account or server needed).</p>
        </div>

        <div className="card mt14" id="create">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Play size={18} color="var(--green-hi)" /> Create a game</h3>
          <div className="field-label">Variant</div>
          <div className="chip-row">
            {VARIANTS.map((v) => (
              <button key={v.key} className={`chip ${variant === v.key ? 'sel' : ''}`} onClick={() => setVariant(v.key)} title={v.desc}>{v.name}</button>
            ))}
          </div>
          <p className="tiny muted mt8" style={{ marginBottom: 0 }}>{VARIANTS.find((v) => v.key === variant)?.desc}</p>

          <div className="field-label">Time control</div>
          <div className="chip-row">
            {TC_OPTIONS.map((o) => (
              <button key={o.value} className={`chip ${tc === o.value ? 'sel' : ''}`} onClick={() => setTc(o.value)}>{o.label} <span style={{ opacity: .7 }}>{o.speed}</span></button>
            ))}
          </div>

          <div className="field-label">Opponent</div>
          <div className="seg">
            <button className={mode === 'computer' ? 'sel' : ''} onClick={() => setMode('computer')}><Bot size={16} /> Computer</button>
            <button className={mode === 'friend' ? 'sel' : ''} onClick={() => setMode('friend')}><Users size={16} /> Friend (this device)</button>
          </div>

          {mode === 'computer' && (
            <>
              <div className="field-label">Difficulty</div>
              <div className="seg">
                {(['easy', 'medium', 'hard'] as const).map((d) => (
                  <button key={d} className={diff === d ? 'sel' : ''} onClick={() => setDiff(d)}>{d[0].toUpperCase() + d.slice(1)}</button>
                ))}
              </div>
            </>
          )}

          <div className="field-label">Play as</div>
          <div className="seg">
            <button className={color === 'w' ? 'sel' : ''} onClick={() => setColor('w')}><span style={{ fontSize: 18, color: '#fff', WebkitTextStroke: '.6px #000' }}>{GLYPH.w.k}</span> White</button>
            <button className={color === 'random' ? 'sel' : ''} onClick={() => setColor('random')}>Random</button>
            <button className={color === 'b' ? 'sel' : ''} onClick={() => setColor('b')}><span style={{ fontSize: 18 }}>{GLYPH.b.k}</span> Black</button>
          </div>

          <button className="btn btn-big mt20" onClick={startCustom}><Play size={19} /> Play {variantName(variant)} · {tc === 'unlimited' ? '∞' : tc}</button>
        </div>

        <div className="section-title">
          <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Trophy size={19} color="var(--gold)" /> Arena tournaments</h2>
          <a href="#/more" onClick={(e) => { e.preventDefault(); go('#/more'); }}>View all</a>
        </div>
        <div className="h-scroll">
          {TOURNAMENTS.map((t) => (
            <div key={t.id} className="card t-card">
              <div className="row spread"><span className="tag">{t.tc}</span><span className="tiny muted">{t.players.toLocaleString()} players</span></div>
              <h3 className="mt8" style={{ fontSize: 16 }}>{t.name}</h3>
              <p className="small muted" style={{ marginBottom: 4 }}>Starts in {t.startsIn} · Leader: {t.pointsLeader}</p>
              <button className={`btn btn-sm ${entered.has(t.id) ? 'btn-secondary' : ''}`} onClick={() => {
                const next = new Set(entered);
                if (next.has(t.id)) { next.delete(t.id); showToast('Left tournament'); }
                else { next.add(t.id); sounds.success(); showToast(`Entered ${t.name} — good luck!`); }
                setEntered(next);
              }}>{entered.has(t.id) ? 'Entered ✓' : 'Join arena'}</button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="card">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><PuzzleIcon size={18} color="var(--green-hi)" /> Puzzle of the day</h3>
          <button style={{ display: 'block', width: '100%', padding: 0 }} onClick={() => go(`#/puzzle/${puzzleOfDay.id}`)} aria-label="Play puzzle of the day">
            <MiniBoard fen={puzzleOfDay.fen} />
          </button>
          <div className="row spread mt8">
            <div><div style={{ color: 'var(--heading)', fontWeight: 600 }}>{puzzleOfDay.title}</div><div className="tiny muted">{puzzleOfDay.theme} · Rated {puzzleOfDay.rating}</div></div>
            <span className="btn btn-sm">Solve <ChevronRight size={15} /></span>
          </div>
        </div>

        <div className="card mt14" style={{ padding: '10px 6px' }}>
          <div className="row spread" style={{ padding: '4px 10px 8px' }}>
            <h3 style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center' }}><Flame size={18} color="#e08a4f" /> Lobby</h3>
            <span className="tiny muted">Open challenges</span>
          </div>
          {lobby.map((g) => (
            <button key={g.id} className="lobby-row" onClick={() => {
              sounds.start();
              go(buildGameHash({ variant: g.variant as VariantKey, tc: g.tc, mode: 'computer', color: 'w', opponent: g.player, rating: g.rating, difficulty: g.rating > 1900 ? 'hard' : g.rating > 1500 ? 'medium' : 'easy' }));
            }}>
              <span className={`piece-sigil ${g.color === 'b' ? 'b' : 'w'}`}>{GLYPH[g.color === 'b' ? 'b' : 'w'].k}</span>
              <span className="grow" style={{ minWidth: 0 }}>
                <span style={{ color: 'var(--heading)', fontWeight: 600 }}>{g.player}</span>{g.title && <span className="tag" style={{ marginLeft: 6 }}>{g.title}</span>}
                <span className="muted small"> {g.rating}</span>
                <span style={{ display: 'block' }} className="tiny muted">{variantName(g.variant as VariantKey)} · {g.tcLabel}</span>
              </span>
              {g.rated && <span className="tag rated">Rated</span>}
              <span className="btn btn-sm btn-secondary">Join</span>
            </button>
          ))}
        </div>

        <div className="card mt14">
          <h3 style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}><Crown size={18} color="var(--gold)" /> Play your way</h3>
          <p className="small" style={{ marginBottom: 10 }}>Every game runs fully on your device — Stockfish analysis, clocks, variants and puzzles included. Sign-in free, offline friendly.</p>
          <div className="row wrap">
            <button className="btn btn-secondary btn-sm" onClick={() => go('#/analysis')}><Bot size={15} /> Analysis board</button>
            <button className="btn btn-secondary btn-sm" onClick={() => go('#/puzzles')}><PuzzleIcon size={15} /> Puzzles</button>
            <button className="btn btn-secondary btn-sm" onClick={async () => { const r = await shareText('Lichess — play chess', 'Play chess: standard, variants, puzzles & Stockfish analysis.'); showToast(r === 'clipboard' ? 'Link copied to clipboard' : r === 'failed' ? 'Sharing not available here' : 'Shared!'); }}><User size={15} /> Invite a friend</button>
          </div>
        </div>
      </div>

      {pairing && (
        <div className="overlay" role="dialog" aria-label="Finding opponent">
          <div className="modal center">
            <div className="spin" />
            <h3 className="mt14">Finding {pairing}…</h3>
            <p className="muted small">Pairing you now</p>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
