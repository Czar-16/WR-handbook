'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { chapters } from '@/content/handbook';

type State = { studied: Record<string, boolean>; know: Record<string, boolean>; scores: number[]; last: string };
type ContextValue = State & {
  toggleStudied: (slug: string) => void;
  setKnow: (id: string, know: boolean) => void;
  addScore: (score: number) => void;
  setLast: (path: string) => void;
  reset: () => void;
  ready: boolean;
};
const KEY = 'warroom-handbook:progress:v1';
const empty: State = { studied: {}, know: {}, scores: [], last: '/handbook/overview/' };
const ProgressContext = createContext<ContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(empty);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<State> | null;
      if (saved && typeof saved === 'object') setState({
        studied: saved.studied && typeof saved.studied === 'object' ? saved.studied : {},
        know: saved.know && typeof saved.know === 'object' ? saved.know : {},
        scores: Array.isArray(saved.scores) ? saved.scores.filter(Number.isFinite).slice(-20) : [],
        last: typeof saved.last === 'string' ? saved.last : empty.last,
      });
    } catch { /* Continue with in-memory progress if storage is unavailable. */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* In-memory study still works. */ } }, [state, ready]);
  const value = useMemo<ContextValue>(() => ({
    ...state, ready,
    toggleStudied: (slug) => setState((s) => ({ ...s, studied: { ...s.studied, [slug]: !s.studied[slug] } })),
    setKnow: (id, know) => setState((s) => ({ ...s, know: { ...s.know, [id]: know } })),
    addScore: (score) => setState((s) => ({ ...s, scores: [...s.scores, score].slice(-20) })),
    setLast: (last) => setState((s) => s.last === last ? s : ({ ...s, last })),
    reset: () => { setState(empty); try { localStorage.removeItem(KEY); } catch { /* Ignore unavailable storage. */ } },
  }), [state, ready]);
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const value = useContext(ProgressContext);
  if (!value) throw new Error('useProgress requires ProgressProvider');
  return value;
}

export function StudiedButton({ slug }: { slug: string }) {
  const { studied, toggleStudied } = useProgress();
  return <button className="studied-button" aria-pressed={!!studied[slug]} onClick={() => toggleStudied(slug)}>{studied[slug] ? '✓ Studied' : 'Mark section as studied'}</button>;
}

export function ProgressSummary() {
  const { studied, reset } = useProgress();
  const done = chapters.filter((chapter) => studied[chapter.slug]).length;
  const percent = Math.round((done / chapters.length) * 100);
  return <div className="progress-summary"><div className="progress-label"><span>{done} of {chapters.length} sections studied</span><strong>{percent}%</strong></div><div className="progress-track"><span style={{ width: `${percent}%` }} /></div><button className="text-button" onClick={reset}>Reset study progress</button></div>;
}
