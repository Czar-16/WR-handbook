'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTheme } from './theme';
import { chapters, decisionRows, glossary, questions, quizQuestions, technologyCards } from '@/content/handbook';
import { useProgress } from './progress';
import { sourceHref } from '@/lib/source';

export function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Copy');
  async function copy() {
    try { await navigator.clipboard.writeText(text); setLabel('Copied'); }
    catch { setLabel('Select text to copy'); }
    window.setTimeout(() => setLabel('Copy'), 1800);
  }
  return <button className="copy-button" onClick={copy}>{label}</button>;
}

export function PrintButton() {
  return <button className="primary-button no-print" onClick={() => window.print()}>Print this cheatsheet</button>;
}

let mermaidQueue = Promise.resolve();
let renderNumber = 0;
export function MermaidDiagram({ code, caption }: { code: string; caption: string }) {
  const canvas = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const [state, setState] = useState('loading');
  useEffect(() => {
    let cancelled = false;
    setState('loading');
    mermaidQueue = mermaidQueue.catch(() => {}).then(async () => {
      try {
        const { default: mermaid } = await import('mermaid');
        if (cancelled) return;
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: theme === 'dark' ? 'dark' : 'neutral', flowchart: { htmlLabels: false } });
        const result = await mermaid.render(`warroom-diagram-${renderNumber++}`, code);
        if (!cancelled && canvas.current) { canvas.current.innerHTML = result.svg; setState('ready'); }
      } catch { if (!cancelled) setState('error'); }
    });
    return () => { cancelled = true; };
  }, [code, theme]);
  return <figure className="diagram"><div className="diagram-canvas" ref={canvas} role="img" aria-label={caption} aria-busy={state === 'loading'} />{state !== 'ready' && <p role="status">{state === 'loading' ? 'Drawing diagram; readable source is below.' : 'Diagram unavailable; read the source below.'}</p>}<figcaption>{caption}</figcaption><details><summary>Read diagram as text</summary><pre>{code}</pre></details></figure>;
}

export function StudyNavSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sourceFiles, setSourceFiles] = useState<{ path: string; text: string }[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const items = useMemo(() => [
    ...questions.map((q) => ({ title: q.question, body: `${q.answer} ${q.category}`, href: '/handbook/qa/', type: `Q&A · ${q.category}` })),
    ...glossary.map(([term, definition, ref]) => ({ title: term, body: `${definition} ${ref}`, href: '/handbook/glossary/', type: 'Glossary' })),
    ...technologyCards.map(([name, version, detail, ...rest]) => ({ title: name, body: `${version} ${detail} ${rest.join(' ')}`, href: '/handbook/tech-stack/', type: 'Technology' })),
    ...decisionRows.map(([category, choice, , why, tradeoff, tag]) => ({ title: String(choice), body: `${category} ${why} ${tradeoff} ${tag}`, href: '/handbook/decisions/', type: `Decision · ${category}` })),
  ], []);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setOpen((value) => !value); }
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  useEffect(() => {
    if (!open || sourceFiles.length) return;
    fetch('/source-files.json').then((response) => response.json()).then((files: { path: string; text: string }[]) => setSourceFiles(files)).catch(() => {});
  }, [open, sourceFiles.length]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const chapterItems = chapters.flatMap((chapter) => chapter.claims.map((claim) => ({ title: chapter.title, body: claim.text, href: `/handbook/${chapter.slug}/`, type: `Chapter · ${chapter.title}` })));
  const sourceItems = sourceFiles.map((file) => ({ title: file.path, body: file.text, href: `/source/?file=${encodeURIComponent(file.path)}`, type: 'WarRoom source' }));
  const allItems = [...items, ...chapterItems, ...sourceItems];
  const results = words.length ? allItems.filter((item) => words.every((word) => `${item.title} ${item.body} ${item.type}`.toLowerCase().includes(word))).slice(0, 30) : [];
  return <>
    <button className="search-trigger" onClick={() => setOpen(true)} aria-label="Search handbook"><span>⌕</span> Search the handbook <kbd>⌘ K</kbd></button>
    {open && <div className="search-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section className="search-dialog" role="dialog" aria-modal="true" aria-label="Search the handbook"><div className="search-input-row"><span>⌕</span><input ref={input} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search code concepts, decisions, questions…"/><button onClick={() => setOpen(false)} aria-label="Close search">Esc</button></div><div className="search-results">{!words.length ? <p>Search all chapters, interview questions, stack cards, and decisions.</p> : results.length ? results.map((item, index) => <a href={item.href} key={`${item.title}-${index}`} onClick={() => setOpen(false)}><small>{item.type}</small><strong>{item.title}</strong></a>) : <p>No matches. Try a source file name or feature.</p>}</div></section></div>}
  </>;
}

export function OverviewPitches() {
  const [active, setActive] = useState(30);
  const pitches = {
    30: 'WarRoom is a browser based focus workspace. It combines a timestamp based focus timer with tasks, ambient sound, and local or account backed history. A guest can start without creating an account.',
    120: 'WarRoom puts the focus loop in one workspace: choose a task, start a timer, and optionally shape the environment with locally served scenes, music, and a layered sound mixer. Guests persist in the browser; signed in accounts use PostgreSQL. The timer is based on timestamps, so it recovers across reloads, and account completion is validated by the server in a serializable transaction before a focus session or task credit is written. Activity spans power timezone aware statistics. The app also has a leaderboard and seven day sponsor placements. It is honest about one important limit: elapsed time is not proof of attention.',
    300: 'WarRoom started as a focus timer and developed into a browser workspace with Home, Focus, and Ambient views. A person can enter as a guest, add tasks and notes, select one of six timer techniques, and build a soundscape from 94 channels. They can also choose one of the environment library scenes or add custom media. A guest workspace is persisted in versioned Zustand state and IndexedDB; account workspaces are stored in PostgreSQL through Prisma. Both modes use a shared typed operation contract. Account timer runs are created and controlled through Route Handlers. The server owns the timestamp and validates completion, and a serializable transaction writes the completed run, focus session, activity spans, and task credit together. Unique constraints prevent overlapping live timers and duplicate credit. Statistics split activity across IANA timezone day and hour boundaries and handle DST. Auth.js uses bcrypt credentials and optional Google OAuth; protected requests check session version and record ownership. The main tradeoffs I would discuss are guest data being device bound, the current process local rate limiter needing a shared implementation before multi instance deployment, and database backed media storage. The repository also shows scope being reduced: focus rooms, guest import, setup sharing, and the companion were removed. I would explain the personal reasons for those decisions separately, because commit history does not capture them.'
  };
  return <section className="pitch-panel"><div className="segmented" role="tablist" aria-label="Pitch length">{[30, 120, 300].map((duration) => <button role="tab" aria-selected={active === duration} key={duration} onClick={() => setActive(duration)}>{duration === 30 ? '30 sec' : duration / 60 + ' min'}</button>)}</div><p>{pitches[active as keyof typeof pitches]}</p><CopyButton text={pitches[active as keyof typeof pitches]} /></section>;
}

export function DecisionTable() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const categories = ['All', ...new Set(decisionRows.map((row) => String(row[0])))];
  const filtered = decisionRows.filter((row) => (category === 'All' || row[0] === category) && row.join(' ').toLowerCase().includes(query.toLowerCase()));
  return <div className="decision-log"><div className="filter-bar"><label>Search decisions<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. auth, data, timer" /></label><label>Topic<select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label></div><p className="small-muted" role="status">{filtered.length} decisions shown. Source links open the related implementation.</p><div className="table-scroll"><table><thead><tr><th>Topic</th><th>Options noted in the repo</th><th>Current choice</th><th>How it works</th><th>Trade-offs and open questions</th><th>Sources</th></tr></thead><tbody>{filtered.map((row, index) => <tr key={index}><td><strong>{String(row[0])}</strong></td><td>{String(row[2])}</td><td>{String(row[1])}</td><td>{String(row[3])}</td><td>{String(row[4])}</td><td><small className="decision-refs">{(row[5] as string[]).map((ref) => <a key={ref} href={sourceHref(ref)}>↗ {ref}</a>)}</small></td></tr>)}</tbody></table></div></div>;
}

export function QuestionsStudy() {
  const [category, setCategory] = useState('All');
  const [mode, setMode] = useState<'cards' | 'list'>('cards');
  const [hideAnswer, setHideAnswer] = useState(true);
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState(questions.map((item) => item.id));
  const [showReview, setShowReview] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const { know, setKnow } = useProgress();
  const categories = ['All', ...new Set(questions.map((item) => item.category))];
  const filtered = questions.filter((item) => (category === 'All' || item.category === category) && (!showReview || !know[item.id]));
  const active = filtered.find((item) => item.id === order[index % Math.max(order.length, 1)]) ?? filtered[0];
  useEffect(() => { setIndex(0); setRevealed(false); }, [category, showReview]);
  useEffect(() => { setRevealed(false); }, [active?.id]);
  function shuffle() { setOrder((ids) => [...ids].sort(() => Math.random() - 0.5)); setIndex(0); }
  if (!active) return <p>Nothing to review in this filter. Change the topic or reset your review marks.</p>;
  return <section className="qa-study"><div className="filter-bar"><label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label className="check-label"><input type="checkbox" checked={showReview} onChange={(event) => setShowReview(event.target.checked)} /> Review again only</label><label className="check-label"><input type="checkbox" checked={hideAnswer} onChange={(event) => setHideAnswer(event.target.checked)} /> Hide answer until revealed</label><div className="button-row"><button onClick={() => setMode(mode === 'cards' ? 'list' : 'cards')}>{mode === 'cards' ? 'Show list' : 'Flashcard mode'}</button><button onClick={shuffle}>Shuffle</button></div></div>{mode === 'cards' ? <article className="flashcard"><div className="eyebrow">FLASHCARD {index + 1} / {filtered.length} · {active.category}</div><h2>{active.question}</h2>{(!hideAnswer || revealed) && <div className="flashcard-answer"><p>{active.answer}</p><p className="follow-up"><strong>Likely follow up:</strong> {active.followUp}</p><QASources refs={active.refs} /></div>}<div className="button-row">{hideAnswer && <button className="primary-button" onClick={() => setRevealed(!revealed)}>{revealed ? 'Hide answer' : 'Reveal answer'}</button>}<button onClick={() => setKnow(active.id, false)}>Review again</button><button onClick={() => setKnow(active.id, true)}>Know it ✓</button></div><div className="card-controls"><button onClick={() => setIndex((i) => (i - 1 + filtered.length) % filtered.length)}>← Previous</button><button onClick={() => setIndex((i) => (i + 1) % filtered.length)}>Next →</button></div></article> : <div className="qa-list">{filtered.map((item) => <details key={item.id} className="qa-item"><summary>{item.question}<span>{item.category}</span></summary><p>{item.answer}</p><p><strong>Likely follow up:</strong> {item.followUp}</p><QASources refs={item.refs} /><div className="button-row"><button onClick={() => setKnow(item.id, true)}>Know it ✓</button><button onClick={() => setKnow(item.id, false)}>Review again</button></div></details>)}</div>}<p className="small-muted">Known: {questions.filter((item) => know[item.id]).length} · Review again: {questions.filter((item) => know[item.id] === false).length}</p></section>;
}

function QASources({ refs }: { refs: string }) {
  return <small>Sources: {refs.split(' · ').map((ref, index) => <span key={`${ref}-${index}`}>{index > 0 ? ' · ' : null}<a href={sourceHref(ref.trim())}>{ref.trim()}</a></span>)}</small>;
}

const shortAnswers = [
  ['Explain how account timer completion is made safe.', 'Validate elapsed active time on the server; close the run, create session and spans, and credit task inside a serializable transaction with unique constraints.'],
  ['How would you explain guest versus account persistence?', 'Guest workspaces use versioned Zustand localStorage with media in IndexedDB; account workspace uses PostgreSQL through Route Handlers and Prisma.'],
  ['What is the biggest known production scaling gap?', 'Rate limiting is an in-process Map; it needs shared atomic counters across replicas, plus edge limits, observability, and backups.'],
  ['How are timezone and DST handled in analytics?', 'The app splits actual activity intervals using IANA timezone boundaries rather than assigning all elapsed time to a UTC date.'],
];

export function QuizMode() {
  const { scores, addScore } = useProgress();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [short, setShort] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const mcScore = quizQuestions.reduce((score, item, index) => score + (answers[index] === item.answer ? 1 : 0), 0);
  const score = Math.round(((mcScore + Object.values(short).filter(Boolean).length) / (quizQuestions.length + shortAnswers.length)) * 100);
  function submit() { setSubmitted(true); addScore(score); }
  function reset() { setAnswers({}); setShort({}); setSubmitted(false); }
  return <section className="quiz-panel"><p>Choose each multiple choice answer. For short answers, try to explain it aloud before revealing the checklist.</p>{quizQuestions.map((item, index) => <fieldset className="quiz-question" key={index}><legend>{index + 1}. {item.question}</legend>{item.options.map((option, oi) => <label className={answers[index] === oi ? 'selected-option' : ''} key={option}><input type="radio" name={`quiz-${index}`} checked={answers[index] === oi} onChange={() => setAnswers((old) => ({ ...old, [index]: oi }))} />{option}</label>)}{answers[index] !== undefined && <p className={answers[index] === item.answer ? 'feedback-correct' : 'feedback-wrong'} role="status">{answers[index] === item.answer ? 'Correct.' : 'Review this.'} {item.why} <a href={sourceHref(item.ref)}>Open source ↗</a></p>}</fieldset>)}<h3>Short answer prompts</h3>{shortAnswers.map(([prompt, key], index) => <fieldset className="quiz-question short-answer" key={prompt}><legend>{prompt}</legend><details><summary>Reveal a strong answer checklist</summary><p>{key}</p></details><div className="button-row"><button aria-pressed={short[index] === true} onClick={() => setShort((old) => ({ ...old, [index]: true }))}>I covered it</button><button aria-pressed={short[index] === false} onClick={() => setShort((old) => ({ ...old, [index]: false }))}>Review again</button></div></fieldset>)}<div className="button-row"><button className="primary-button" onClick={submit}>Save quiz score</button><button onClick={reset}>Reset answers</button></div>{submitted && <p className="score-result" role="status">Score: {score}% ({mcScore} multiple choice correct; {Object.values(short).filter(Boolean).length} short answers self checked)</p>}<h3>Recent score history</h3>{scores.length ? <ol className="score-history">{scores.slice().reverse().map((value, index) => <li key={`${index}-${value}`}>{value}%</li>)}</ol> : <p>No quiz scores saved yet.</p>}</section>;
}

export function GlossarySearch() {
  const [query, setQuery] = useState('');
  const entries = glossary.filter(([term, definition, ref]) => `${term} ${definition} ${ref}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="glossary-panel"><label>Find a term<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the glossary" /></label><div className="glossary-grid">{entries.map(([term, definition, ref]) => <article key={term}><h3>{term}</h3><p>{definition}</p><span className="claim-refs">{ref.split(' · ').map((path) => <a key={path} href={sourceHref(path)}>↗ {path}</a>)}</span></article>)}</div><p className="small-muted" role="status">{entries.length} terms</p></section>;
}

type SnapshotFile = { path: string; text: string | undefined; bytes: number };
type SnapshotNote = { path: string; what: string; role: string; symbols: string[]; tests: string[] };
type SourceTreeNode = { name: string; path: string; file?: SnapshotFile; children: SourceTreeNode[] };

export function SourceBrowser() {
  const [snapshot, setSnapshot] = useState<{ files: SnapshotFile[]; notes: SnapshotNote[] } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [target, setTarget] = useState('');
  const [line, setLine] = useState('');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function readJson(path: string) {
      const response = await fetch(path, { signal: controller.signal });
      if (!response.ok) throw new Error(`Unable to load ${path}`);
      return response.json();
    }
    Promise.all([
      readJson('/source-files.json'),
      readJson('/repository-inventory.json'),
      readJson('/repository-notes.json'),
    ]).then(([source, inventory, notes]: [
      { path: string; text: string }[],
      { path: string; bytes: number }[],
      SnapshotNote[],
    ]) => {
      const textByPath = new Map(source.map((file) => [file.path, file.text]));
      setSnapshot({ files: inventory.map((file) => ({ ...file, text: textByPath.get(file.path) })), notes });
    }).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    function syncLine() {
      setLine(/^#L[1-9]\d*$/.test(location.hash) ? location.hash.slice(1) : '');
    }
    function syncTarget() {
      setTarget(new URLSearchParams(location.search).get('file') ?? '');
      syncLine();
    }
    syncTarget();
    window.addEventListener('popstate', syncTarget);
    window.addEventListener('hashchange', syncLine);
    return () => {
      window.removeEventListener('popstate', syncTarget);
      window.removeEventListener('hashchange', syncLine);
    };
  }, []);

  const active = snapshot?.files.find((file) => file.path === target);
  const activeNote = snapshot?.notes.find((note) => note.path === target);
  const folder = target.replace(/\/+$/, '');
  const folderPrefix = !active && folder && snapshot?.files.some((file) => file.path.startsWith(`${folder}/`))
    ? `${folder}/`
    : '';
  const query = filter.trim().toLowerCase();
  const tree = useMemo(() => {
    const roots: SourceTreeNode[] = [];
    for (const file of snapshot?.files ?? []) {
      if (folderPrefix && !file.path.startsWith(folderPrefix)) continue;
      if (query && !file.path.toLowerCase().includes(query)) continue;
      const parts = file.path.split('/');
      let siblings = roots;
      let path = '';
      for (const [index, name] of parts.entries()) {
        path = path ? `${path}/${name}` : name;
        let node = siblings.find((item) => item.name === name);
        if (!node) {
          node = { name, path, children: [], file: index === parts.length - 1 ? file : undefined };
          siblings.push(node);
        }
        siblings = node.children;
      }
    }
    return roots;
  }, [snapshot, folderPrefix, query]);

  useEffect(() => {
    if (!active || !line) return;
    const frame = requestAnimationFrame(() => document.getElementById(line)?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(frame);
  }, [active, line]);

  function select(path: string) {
    const url = new URL(location.href);
    if (path) url.searchParams.set('file', path);
    else url.searchParams.delete('file');
    url.hash = '';
    history.replaceState(history.state, '', url);
    setTarget(path);
    setLine('');
  }

  function renderNode(node: SourceTreeNode, depth: number): ReactNode {
    if (node.file) return <button key={node.path} className={active?.path === node.path ? 'selected-file' : ''}
      style={{ paddingLeft: 8 + depth * 9 }} onClick={() => select(node.path)}>
      {node.name}{node.file.text === undefined ? ' · binary' : ''}
    </button>;
    const open = depth === 0 || Boolean(query || folderPrefix) || target.startsWith(`${node.path}/`);
    return <details key={node.path} open={open}><summary>{node.name}/</summary>
      {node.children.map((child) => renderNode(child, depth + 1))}
    </details>;
  }

  return <section className="source-browser">
    <div className="source-browser-head"><div><p className="eyebrow">READ ONLY PROJECT SNAPSHOT</p><h2>Browse WarRoom source</h2>
      <p>Read bundled text files offline and look up the paths and sizes of binary assets.</p></div>
      {snapshot && <span>{snapshot.files.length} tracked files</span>}
    </div>
    <label className="source-filter">Filter files<input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="workspace.ts, prisma, tests…" /></label>
    {folderPrefix && <p className="source-folder">Browsing <code>{folderPrefix}</code>{' '}
      <button className="copy-button" type="button" onClick={() => { setFilter(''); select(''); }}>Browse all files</button>
    </p>}
    <div className="source-layout">
      <aside className="file-tree" aria-label="Project files">
        {tree.map((node) => renderNode(node, 0))}
        {snapshot && !tree.length && <p role="status">No matching files.</p>}
      </aside>
      <div className="source-content">{active ? <>
        <section className="file-explanation">
          <p>{activeNote?.what ?? 'Tracked project file.'}</p>
          {activeNote?.role && <p>{activeNote.role}</p>}
          {activeNote?.symbols.length ? <p><strong>Exports:</strong> <code>{activeNote.symbols.join(', ')}</code></p> : null}
          {activeNote?.tests.length ? <p><strong>Test descriptions:</strong> {activeNote.tests.join(' · ')}</p> : null}
        </section>
        {active.text === undefined ? <div className="source-empty"><p><strong>{active.path}</strong></p>
          <p>Binary asset · {active.bytes.toLocaleString()} bytes</p></div> : <>
          <div className="source-title"><strong>{active.path}</strong><CopyButton text={active.text}/></div>
          <pre>{active.text.split('\n').map((text, index) => {
            const id = `L${index + 1}`;
            return <span className={`source-line${line === id ? ' selected-line' : ''}`} id={id} key={id}>
              <a href={`#${id}`} aria-label={`Line ${index + 1}`}>{index + 1}</a><code>{text || ' '}</code>
            </span>;
          })}</pre>
        </>}
      </> : <div className="source-empty">
        {loadFailed ? <p role="alert">The source snapshot could not be loaded. Reload the page to try again.</p>
          : !snapshot ? <p role="status">Loading source inventory…</p>
            : target && !folderPrefix ? <p>Path <code>{target}</code> was not found. Choose a file from the tree.</p>
              : <p>{folderPrefix ? 'Choose a file in this directory to view its source.' : 'Choose a file in the tree to inspect it.'}</p>}
      </div>}</div>
    </div>
  </section>;
}
