import { useEffect, useState } from 'react';
import { storageSet, setHapticsEnabled } from './native';

export type BoardTheme = 'brown' | 'blue' | 'green' | 'dark';
export interface Settings {
  username: string;
  boardTheme: BoardTheme;
  sound: boolean;
  haptics: boolean;
  showCoordinates: boolean;
  autoQueen: boolean;
  engineDepth: number;
  puzzleRating: number;
  gamesPlayed: number;
  puzzlesSolved: string[];
  lessonsDone: string[];
}

const KEY = 'ludo-chess-settings-v1';
const DEFAULTS: Settings = {
  username: 'Guest',
  boardTheme: 'brown',
  sound: true,
  haptics: true,
  showCoordinates: true,
  autoQueen: false,
  engineDepth: 16,
  puzzleRating: 1500,
  gamesPlayed: 0,
  puzzlesSolved: [],
  lessonsDone: [],
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULTS };
}

let current: Settings = load();
const listeners = new Set<(s: Settings) => void>();

export function getSettings(): Settings { return current; }
export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* noop */ }
  void storageSet(KEY, JSON.stringify(current));
  setHapticsEnabled(current.haptics);
  listeners.forEach((cb) => cb(current));
  window.dispatchEvent(new CustomEvent('settings-changed'));
}
export function useSettings(): Settings {
  const [s, setS] = useState<Settings>(current);
  useEffect(() => {
    const cb = (ns: Settings) => setS(ns);
    listeners.add(cb);
    const onEvent = () => setS({ ...current });
    window.addEventListener('settings-changed', onEvent);
    return () => { listeners.delete(cb); window.removeEventListener('settings-changed', onEvent); };
  }, []);
  return s;
}
setHapticsEnabled(current.haptics);
