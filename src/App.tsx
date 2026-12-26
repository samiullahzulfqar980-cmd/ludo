import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GraduationCap, Menu, Puzzle as PuzzleIcon, Swords, Tv } from 'lucide-react';
import Home from './screens/Home';
import GameScreen from './screens/Game';
import Analysis from './screens/Analysis';
import { PuzzleList, PuzzlePlayer } from './screens/Puzzles';
import { LearnList, LessonDetail, WatchScreen } from './screens/Learn';
import { MoreScreen, SettingsScreen } from './screens/More';
import { PUZZLES, LESSONS } from './lib/data';
import { useSettings } from './lib/store';
import { AdSlot } from './components/AdSlot';
import { initNative } from './lib/native';

interface Route { path: string; params: URLSearchParams; segments: string[] }

function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart ?? '');
  const segments = pathPart.split('/').filter(Boolean);
  return { path: '/' + segments.join('/'), params, segments };
}

export default function App() {
  const settings = useSettings();
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const routeRef = useRef(route);
  routeRef.current = route;

  const go = useCallback((hash: string) => {
    if (hash === window.location.hash) {
      setRoute(parseRoute(hash));
    } else {
      window.location.hash = hash;
    }
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    void initNative({
      onBackButton: () => {
        const r = routeRef.current;
        if (r.path !== '/' && r.path !== '') { window.history.back(); return true; }
        return false;
      },
    });
    if (!window.location.hash) window.history.replaceState(null, '', '#/');
  }, []);

  const { path, segments, params } = route;
  const puzzleId = path.startsWith('/puzzle/') ? segments[1] : null;
  const lessonId = path.startsWith('/lesson/') ? segments[1] : null;
  const puzzle = puzzleId ? PUZZLES.find((p) => p.id === puzzleId) : undefined;
  const lesson = lessonId ? LESSONS.find((l) => l.id === lessonId) : undefined;

  const activeTab = useMemo(() => {
    if (path.startsWith('/puzzle')) return 'puzzles';
    if (path.startsWith('/learn') || path.startsWith('/lesson')) return 'learn';
    if (path.startsWith('/watch')) return 'watch';
    if (path.startsWith('/more') || path.startsWith('/settings')) return 'more';
    return 'play';
  }, [path]);

  const content = (() => {
    if (path === '/' || path === '') return <Home go={go} />;
    if (path === '/game') return <GameScreen key={window.location.hash} params={params} go={go} />;
    if (path === '/puzzles') return <PuzzleList go={go} />;
    if (puzzleId) return puzzle ? <PuzzlePlayer key={puzzle.id} puzzle={puzzle} go={go} /> : <PuzzleList go={go} />;
    if (path === '/analysis') return <Analysis key={window.location.hash} params={params} go={go} />;
    if (path === '/learn') return <LearnList go={go} />;
    if (lessonId) return lesson ? <LessonDetail key={lesson.id} lesson={lesson} go={go} /> : <LearnList go={go} />;
    if (path === '/watch') return <WatchScreen go={go} />;
    if (path === '/more') return <MoreScreen go={go} />;
    if (path === '/settings') return <SettingsScreen go={go} />;
    return <Home go={go} />;
  })();

  const navLinks: { href: string; label: string; tab: string }[] = [
    { href: '#/', label: 'Play', tab: 'play' },
    { href: '#/puzzles', label: 'Puzzles', tab: 'puzzles' },
    { href: '#/learn', label: 'Learn', tab: 'learn' },
    { href: '#/watch', label: 'Watch', tab: 'watch' },
    { href: '#/analysis', label: 'Analyse', tab: 'analysis' },
    { href: '#/more', label: 'More', tab: 'more' },
  ];

  return (
    <div>
      <header className="app-header">
        <div className="header-in">
          <a className="logo" href="#/" aria-label="Lichess home">
            <span className="knight">♞</span>
            <span>lichess<small>style</small></span>
          </a>
          <nav className="top-nav" aria-label="Main">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className={activeTab === l.tab ? 'active' : ''}>{l.label}</a>
            ))}
          </nav>
          <div className="header-right">
            <a className="avatar" href="#/settings" title={`${settings.username} · Settings`} aria-label="Profile settings">
              {settings.username.slice(0, 1).toUpperCase()}
            </a>
          </div>
        </div>
      </header>

      <main className="main">{content}</main>

      {!path.startsWith('/game') && !path.startsWith('/analysis') && !puzzleId && (
        <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 14px' }}>
          <AdSlot />
        </div>
      )}

      <footer className="footer-note" style={{ paddingBottom: 20 }}>
        Lichess-style chess — play, puzzles, variants &amp; local Stockfish. Unofficial educational clone; engine GPLv3.
      </footer>

      <nav className="bottom-nav" aria-label="Mobile">
        <a href="#/" className={activeTab === 'play' ? 'active' : ''}><Swords size={21} />Play</a>
        <a href="#/puzzles" className={activeTab === 'puzzles' ? 'active' : ''}><PuzzleIcon size={21} />Puzzles</a>
        <a href="#/learn" className={activeTab === 'learn' ? 'active' : ''}><GraduationCap size={21} />Learn</a>
        <a href="#/watch" className={activeTab === 'watch' ? 'active' : ''}><Tv size={21} />Watch</a>
        <a href="#/more" className={activeTab === 'more' ? 'active' : ''}><Menu size={21} />More</a>
      </nav>
    </div>
  );
}
