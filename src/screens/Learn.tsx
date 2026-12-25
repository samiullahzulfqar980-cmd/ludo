import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Eye, Play } from 'lucide-react';
import { Board } from '../components/Board';
import { LESSONS, BROADCASTS, FEATURED_PGN, type Lesson } from '../lib/data';
import { parseFenBoard } from '../lib/variantGame';
import { useSettings, setSettings } from '../lib/store';
import { sounds } from '../lib/sound';

export function LearnList({ go }: { go: (h: string) => void }) {
  const settings = useSettings();
  const done = new Set(settings.lessonsDone);
  return (
    <div>
      <h1 style={{ fontSize: 24 }}>Learn</h1>
      <p className="muted" style={{ maxWidth: 640 }}>Short interactive lessons — new to chess or sharpening up, work through them in order.</p>
      <div className="grid2 mt14">
        {LESSONS.map((l) => (
          <button key={l.id} className="list-row" onClick={() => go(`#/lesson/${l.id}`)}>
            <span className="piece-sigil w" style={{ fontSize: 28 }}>{l.icon}</span>
            <span className="grow">
              <span style={{ color: 'var(--heading)', fontWeight: 600, display: 'block' }}>{l.title}</span>
              <span className="small muted">{l.blurb} · {l.minutes} min · {l.steps.length} steps</span>
            </span>
            {done.has(l.id) ? <span className="row" style={{ color: 'var(--green-hi)', gap: 4 }}><CheckCircle2 size={17} /> Done</span> : <span className="tag">Start</span>}
          </button>
        ))}
      </div>

      <div className="section-title">
        <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Eye size={19} color="var(--green-hi)" /> Watch & broadcasts</h2>
        <a href="#/watch" onClick={(e) => { e.preventDefault(); go('#/watch'); }}>Featured game</a>
      </div>
      <div className="grid2">
        {BROADCASTS.map((b) => (
          <div key={b.id} className="card">
            <div className="row spread">
              <span className="tag" style={b.live ? { color: '#ff7b72', border: '1px solid rgba(255,123,114,.4)', background: 'transparent' } : undefined}>{b.live ? '● LIVE' : 'Replay'}</span>
              <span className="tiny muted">{b.viewers.toLocaleString()} watching</span>
            </div>
            <h3 className="mt8" style={{ fontSize: 16 }}>{b.title}</h3>
            <p className="small muted" style={{ marginBottom: 10 }}>{b.round}<br />{b.players}</p>
            {b.id === 'b2'
              ? <button className="btn btn-secondary btn-sm" onClick={() => go('#/watch')}><Play size={14} /> Replay the Opera Game</button>
              : <button className="btn btn-secondary btn-sm" onClick={() => go('#/analysis')}><BookOpen size={14} /> Open analysis board</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LessonDetail({ lesson, go }: { lesson: Lesson; go: (h: string) => void }) {
  const settings = useSettings();
  const [step, setStep] = useState(0);
  const current = lesson.steps[step];
  const board = useMemo(() => parseFenBoard(current.fen), [current.fen]);
  const turn = (current.fen.split(' ')[1] as 'w' | 'b') || 'w';
  const last = step === lesson.steps.length - 1;
  const complete = () => {
    sounds.success();
    if (!settings.lessonsDone.includes(lesson.id)) setSettings({ lessonsDone: [...settings.lessonsDone, lesson.id] });
    go('#/learn');
  };
  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <button className="btn btn-ghost btn-sm mb14" onClick={() => go('#/learn')}><ChevronLeft size={16} /> All lessons</button>
      <h1 style={{ fontSize: 23 }}>{lesson.title}</h1>
      <div className="progress mb14"><div style={{ width: `${((step + 1) / lesson.steps.length) * 100}%` }} /></div>
      <div className="board-frame">
        <Board board={board} orientation={turn} turn={turn} theme={settings.boardTheme} showCoords={settings.showCoordinates} interactive={false} />
      </div>
      <div className="card mt14">
        <h3 style={{ fontSize: 17 }}>{current.title}</h3>
        <p style={{ marginBottom: 0 }}>{current.text}</p>
      </div>
      <p className="tiny muted center mt8">Step {step + 1} of {lesson.steps.length}</p>
      <div className="control-row">
        <button className="btn btn-secondary" disabled={step === 0} onClick={() => { setStep(step - 1); sounds.move(); }}><ChevronLeft size={16} /> Back</button>
        {last
          ? <button className="btn grow" onClick={complete}><CheckCircle2 size={16} /> Mark complete</button>
          : <button className="btn grow" onClick={() => { setStep(step + 1); sounds.move(); }}>Next <ChevronRight size={16} /></button>}
      </div>
    </div>
  );
}

export function WatchScreen({ go }: { go: (h: string) => void }) {
  const settings = useSettings();
  const [ply, setPly] = useState(0);
  const { fens, sans } = useMemo(() => {
    const c = new Chess();
    const allFens = [c.fen()]; const allSans: string[] = [];
    try {
      c.loadPgn(FEATURED_PGN);
      const verbose = c.history({ verbose: true });
      const replay = new Chess();
      for (const m of verbose) {
        replay.move({ from: m.from, to: m.to, promotion: m.promotion });
        allFens.push(replay.fen()); allSans.push(m.san);
      }
    } catch { /* fall back to start position only */ }
    return { fens: allFens, sans: allSans };
  }, []);
  const [playing, setPlaying] = useState(false);
  const board = useMemo(() => parseFenBoard(fens[Math.min(ply, fens.length - 1)]), [fens, ply]);
  const turn = ((fens[Math.min(ply, fens.length - 1)].split(' ')[1] as 'w' | 'b') || 'w');

  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (ply >= sans.length) setPly(0);
    setPlaying(true);
  };
  useAutoplay(playing, ply >= sans.length, () => setPly((p) => Math.min(p + 1, sans.length)));

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <button className="btn btn-ghost btn-sm mb14" onClick={() => go('#/learn')}><ChevronLeft size={16} /> Learn</button>
      <h1 style={{ fontSize: 23 }}>The Opera Game</h1>
      <p className="muted small">Paul Morphy vs the Duke of Brunswick & Count Isouard · Paris, 1858 · Morphy won in 17 moves at the opera. Step through his miniature.</p>
      <div className="board-frame mt14">
        <Board board={board} orientation="w" turn={turn} theme={settings.boardTheme} showCoords={settings.showCoordinates} interactive={false}
          />
      </div>
      <div className="card mt14">
        <div className="row spread">
          <span className="small">{ply === 0 ? 'Starting position' : sans[ply - 1] ? `Last move: ${sans[ply - 1]}` : ''}</span>
          <span className="tiny muted">Move {Math.ceil(ply / 2)}/{Math.ceil(sans.length / 2)}</span>
        </div>
        <div className="progress mt8"><div style={{ width: `${sans.length ? (ply / sans.length) * 100 : 0}%` }} /></div>
        <div className="control-row">
          <button className="btn btn-secondary" disabled={ply === 0} onClick={() => { setPlaying(false); setPly(ply - 1); }}><ChevronLeft size={16} /> Previous</button>
          <button className="btn grow" onClick={togglePlay}>{playing ? 'Pause' : ply >= sans.length ? 'Replay' : 'Play'} </button>
          <button className="btn btn-secondary" disabled={ply >= sans.length} onClick={() => { setPlaying(false); setPly(ply + 1); sounds.move(); }}>Next <ChevronRight size={16} /></button>
        </div>
        {ply >= sans.length && <p className="center mt14" style={{ color: 'var(--heading)', fontWeight: 600 }}>17. Rd8# — Morphy mates in the middle of the opera. 🎭</p>}
      </div>
      <div className="card mt14" style={{ padding: '10px 14px' }}>
        <p className="small muted" style={{ margin: 0, fontFamily: 'ui-monospace, monospace', wordBreak: 'break-word' }}>
          {sans.map((s, i) => i % 2 === 0 ? `${i / 2 + 1}. ${s} ` : `${s} `).join('')}
        </p>
      </div>
    </div>
  );
}

function useAutoplay(active: boolean, done: boolean, step: () => void) {
  useEffect(() => {
    if (!active || done) return;
    const id = window.setInterval(step, 1400);
    return () => window.clearInterval(id);
  }, [active, done, step]);
}
