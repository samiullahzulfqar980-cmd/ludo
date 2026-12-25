import { useEffect, useState } from 'react';
import { Bot, ChevronRight, Cpu, ExternalLink, GraduationCap, Info, Puzzle as PuzzleIcon, Settings as SettingsIcon, Swords, Trophy, Tv, User } from 'lucide-react';
import { LEADERS, TOURNAMENTS } from '../lib/data';
import { useSettings, setSettings, type BoardTheme } from '../lib/store';
import { stockfish, type EngineStatus } from '../lib/engine';
import { isNative, nativePlatform, openExternal, shareText } from '../lib/native';
import { sounds } from '../lib/sound';

export function MoreScreen({ go }: { go: (h: string) => void }) {
  const settings = useSettings();
  const [entered, setEntered] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState('');
  const showToast = (t: string) => { setToast(t); window.setTimeout(() => setToast(''), 2600); };

  const menu: { icon: React.ReactNode; label: string; sub: string; action: () => void }[] = [
    { icon: <Swords size={19} />, label: 'Play', sub: 'Create a game or join the lobby', action: () => go('#/') },
    { icon: <PuzzleIcon size={19} />, label: 'Puzzles', sub: `Rating ${settings.puzzleRating} · ${settings.puzzlesSolved.length} solved`, action: () => go('#/puzzles') },
    { icon: <GraduationCap size={19} />, label: 'Learn', sub: 'Lessons & tactics', action: () => go('#/learn') },
    { icon: <Tv size={19} />, label: 'Watch', sub: 'Broadcasts & the Opera Game', action: () => go('#/watch') },
    { icon: <Bot size={19} />, label: 'Analysis board', sub: 'Stockfish on your device', action: () => go('#/analysis') },
    { icon: <SettingsIcon size={19} />, label: 'Settings', sub: `Board theme · ${settings.username}`, action: () => go('#/settings') },
  ];

  return (
    <div>
      <div className="card">
        <div className="row">
          <span className="avatar" style={{ width: 56, height: 56, fontSize: 24 }}>{settings.username.slice(0, 1).toUpperCase()}</span>
          <div className="grow">
            <div style={{ color: 'var(--heading)', fontWeight: 700, fontSize: 18 }}>{settings.username}</div>
            <div className="small muted">Guest account · plays entirely on this device</div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => go('#/settings')}>Edit</button>
        </div>
        <div className="stat-grid mt14">
          <div className="stat"><div className="v">{settings.gamesPlayed}</div><div className="k">Games</div></div>
          <div className="stat"><div className="v">{settings.puzzlesSolved.length}</div><div className="k">Puzzles solved</div></div>
          <div className="stat"><div className="v">{settings.puzzleRating}</div><div className="k">Puzzle rating</div></div>
        </div>
      </div>

      <div className="card mt14" style={{ padding: '6px 14px' }}>
        {menu.map((m) => (
          <button key={m.label} className="lobby-row" style={{ padding: '13px 2px' }} onClick={() => { sounds.move(); m.action(); }}>
            <span style={{ color: 'var(--green-hi)', display: 'grid', placeItems: 'center', width: 26 }}>{m.icon}</span>
            <span className="grow"><span style={{ color: 'var(--heading)', fontWeight: 600, display: 'block' }}>{m.label}</span><span className="tiny muted">{m.sub}</span></span>
            <ChevronRight size={17} className="muted" />
          </button>
        ))}
        <button className="lobby-row" style={{ padding: '13px 2px' }} onClick={async () => { const r = await shareText('Lichess-style chess', 'Play chess — variants, puzzles & local Stockfish analysis.'); showToast(r === 'failed' ? 'Sharing unavailable here' : 'Shared!'); }}>
          <span style={{ color: 'var(--green-hi)', display: 'grid', placeItems: 'center', width: 26 }}><User size={19} /></span>
          <span className="grow"><span style={{ color: 'var(--heading)', fontWeight: 600, display: 'block' }}>Invite a friend</span><span className="tiny muted">Share this app</span></span>
          <ChevronRight size={17} className="muted" />
        </button>
        <button className="lobby-row" style={{ padding: '13px 2px' }} onClick={() => openExternal('https://lichess.org')}>
          <span style={{ color: 'var(--green-hi)', display: 'grid', placeItems: 'center', width: 26 }}><ExternalLink size={19} /></span>
          <span className="grow"><span style={{ color: 'var(--heading)', fontWeight: 600, display: 'block' }}>lichess.org</span><span className="tiny muted">Visit the official site (external)</span></span>
        </button>
      </div>

      <div className="section-title"><h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Trophy size={19} color="var(--gold)" /> Tournaments</h2></div>
      {TOURNAMENTS.map((t) => (
        <div key={t.id} className="list-row" style={{ cursor: 'default' }}>
          <span className="piece-sigil w"><Trophy size={20} color="var(--gold)" /></span>
          <span className="grow">
            <span style={{ color: 'var(--heading)', fontWeight: 600, display: 'block' }}>{t.name}</span>
            <span className="small muted">{t.tc} · {t.players.toLocaleString()} players · starts in {t.startsIn}</span>
          </span>
          <button className={`btn btn-sm ${entered.has(t.id) ? 'btn-secondary' : ''}`} onClick={() => {
            const next = new Set(entered);
            if (next.has(t.id)) { next.delete(t.id); showToast('Left tournament'); } else { next.add(t.id); sounds.success(); showToast(`Entered ${t.name}`); }
            setEntered(next);
          }}>{entered.has(t.id) ? 'Entered ✓' : 'Join'}</button>
        </div>
      ))}

      <div className="section-title"><h2>Top players</h2><span className="tiny muted">Lichess-style leaderboard</span></div>
      <div className="card" style={{ padding: '6px 14px' }}>
        {LEADERS.map((p, i) => (
          <div key={p.name} className="row" style={{ padding: '9px 2px', borderBottom: i < LEADERS.length - 1 ? '1px solid var(--border)' : 'none' }}>
            <span className="muted" style={{ width: 22, textAlign: 'right' }}>{i + 1}</span>
            <span className="avatar" style={{ width: 30, height: 30, fontSize: 13, background: i === 0 ? 'var(--gold)' : 'var(--panel3)' }}>{p.name.slice(0, 1)}</span>
            <span className="grow" style={{ color: 'var(--heading)', fontWeight: 600 }}>{p.name} {p.title && <span className="tag" style={{ marginLeft: 4 }}>{p.title}</span>}</span>
            <span className="small muted">{p.country}</span>
            <span style={{ color: 'var(--heading)', fontWeight: 700, minWidth: 44, textAlign: 'right' }}>{p.rating}</span>
          </div>
        ))}
      </div>

      <div className="card mt14">
        <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Info size={17} color="var(--green-hi)" /> About this app</h3>
        <p className="small" style={{ marginBottom: 6 }}>A mobile-first, Lichess-style chess app: play vs computer or a friend on this device, puzzles, lessons, and variants (960, Crazyhouse, Atomic, Horde, Racing Kings, King of the Hill, Three-check) — with Stockfish running locally in a Web Worker. No account, no server: everything stays on your phone / browser.</p>
        <p className="tiny muted" style={{ marginBottom: 0 }}>Unofficial educational clone inspired by lichess.org — not affiliated with Lichess. Stockfish engine © Stockfish contributors (GPLv3, files in /engine). Platform: {nativePlatform}{isNative ? ' (native via Capacitor)' : ' (web)'}.</p>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

const THEMES: { key: BoardTheme; name: string; a: string; b: string }[] = [
  { key: 'brown', name: 'Brown', a: '#f0d9b5', b: '#b58863' },
  { key: 'blue', name: 'Blue', a: '#dee3e6', b: '#8ca2ad' },
  { key: 'green', name: 'Green', a: '#eaeed2', b: '#769656' },
  { key: 'dark', name: 'Dark', a: '#a9adb8', b: '#666c7a' },
];

export function SettingsScreen({ go }: { go: (h: string) => void }) {
  const settings = useSettings();
  const [name, setName] = useState(settings.username);
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(stockfish.status);
  const [engineTest, setEngineTest] = useState<string>('');
  const [testing, setTesting] = useState(false);
  useEffect(() => stockfish.onStatus(setEngineStatus), []);

  const testEngine = async () => {
    setTesting(true); setEngineTest('');
    const res = await stockfish.bestMove('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', { depth: 10, movetimeMs: 1200 });
    setTesting(false);
    if (res.uci) {
      setEngineTest(res.source === 'stockfish'
        ? `Stockfish answered ${res.uci} (depth ${res.depth}) — engine OK ✓`
        : `Stockfish WASM unavailable — built-in JS engine answered ${res.uci}.`);
      sounds.success();
    } else setEngineTest('Engine returned no move — please retry.');
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <h1 style={{ fontSize: 24 }}>Settings</h1>

      <div className="card">
        <div className="field-label">Username</div>
        <div className="row">
          <input className="input grow" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          <button className="btn btn-secondary" onClick={() => { setSettings({ username: name.trim() || 'Guest' }); sounds.success(); }}>Save</button>
        </div>

        <div className="field-label">Board theme</div>
        <div className="theme-swatches">
          {THEMES.map((t) => (
            <button key={t.key} className={`swatch ${settings.boardTheme === t.key ? 'sel' : ''}`} style={{ ['--a' as string]: t.a, ['--b' as string]: t.b } as React.CSSProperties}
              onClick={() => setSettings({ boardTheme: t.key })} aria-label={`${t.name} board`} title={t.name}>
              <span /><span /><span /><span />
            </button>
          ))}
        </div>
        <p className="tiny muted mt8" style={{ marginBottom: 0 }}>{THEMES.find((t) => t.key === settings.boardTheme)?.name}</p>
      </div>

      <div className="card mt14">
        <div className="set-row">
          <div><div style={{ color: 'var(--heading)', fontWeight: 600 }}>Sound effects</div><div className="tiny muted">Move, capture and check sounds</div></div>
          <button className={`toggle ${settings.sound ? 'on' : ''}`} onClick={() => setSettings({ sound: !settings.sound })} aria-label="Toggle sound" />
        </div>
        <div className="set-row">
          <div><div style={{ color: 'var(--heading)', fontWeight: 600 }}>Haptics (native app)</div><div className="tiny muted">Vibration on moves — Android & iOS app only{isNative ? ' · active now' : ''}</div></div>
          <button className={`toggle ${settings.haptics ? 'on' : ''}`} onClick={() => setSettings({ haptics: !settings.haptics })} aria-label="Toggle haptics" />
        </div>
        <div className="set-row">
          <div><div style={{ color: 'var(--heading)', fontWeight: 600 }}>Board coordinates</div><div className="tiny muted">Show file letters and rank numbers</div></div>
          <button className={`toggle ${settings.showCoordinates ? 'on' : ''}`} onClick={() => setSettings({ showCoordinates: !settings.showCoordinates })} aria-label="Toggle coordinates" />
        </div>
        <div className="set-row">
          <div><div style={{ color: 'var(--heading)', fontWeight: 600 }}>Auto-queen promotion</div><div className="tiny muted">Always promote to queen without asking</div></div>
          <button className={`toggle ${settings.autoQueen ? 'on' : ''}`} onClick={() => setSettings({ autoQueen: !settings.autoQueen })} aria-label="Toggle auto queen" />
        </div>
        <div className="set-row">
          <div><div style={{ color: 'var(--heading)', fontWeight: 600 }}>Engine depth (analysis)</div><div className="tiny muted">Higher = stronger & slower</div></div>
          <select className="input" style={{ width: 110 }} value={settings.engineDepth} onChange={(e) => setSettings({ engineDepth: parseInt(e.target.value, 10) })}>
            {[10, 12, 16, 20, 24].map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      <div className="card mt14">
        <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Cpu size={18} color="var(--green-hi)" /> Stockfish engine</h3>
        <p className="small muted">Status: <strong style={{ color: 'var(--heading)' }}>{engineStatus}</strong> · Files: /engine/stockfish-19-lite-single (.js + .wasm) — Stockfish 19 lite, single-threaded, runs offline inside the app.</p>
        <button className="btn btn-secondary btn-sm" onClick={testEngine} disabled={testing}>{testing ? 'Testing…' : 'Test engine'}</button>
        {engineTest && <p className="small mt8" style={{ color: 'var(--green-hi)', marginBottom: 0 }}>{engineTest}</p>}
        <p className="small muted mt8" style={{ marginBottom: 0 }}>Platform: {nativePlatform}{isNative ? ' — Capacitor native bridge active (haptics, share, status bar, storage).' : ' — browser build. Install the Android/iOS build for native features.'}</p>
      </div>

      <div className="card mt14">
        <h3>Data</h3>
        <p className="small muted">Games played: {settings.gamesPlayed} · Puzzles solved: {settings.puzzlesSolved.length} · Lessons done: {settings.lessonsDone.length}</p>
        <button className="btn btn-danger btn-sm" onClick={() => { if (window.confirm('Reset all local data (username, ratings, progress)?')) { localStorage.removeItem('ludo-chess-settings-v1'); setSettings({ username: 'Guest', puzzleRating: 1500, gamesPlayed: 0, puzzlesSolved: [], lessonsDone: [] }); setName('Guest'); } }}>Reset all data</button>
        <button className="btn btn-ghost btn-sm mt8" onClick={() => go('#/more')}>Back to More</button>
      </div>
    </div>
  );
}
