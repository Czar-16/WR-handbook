'use client';

import { getStroke } from 'perfect-freehand';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useTheme } from './theme';

type Tool = 'pen' | 'highlighter' | 'eraser';
type Point = { x: number; y: number; pressure: number };
type Stroke = { id: string; points: Point[]; color: string; size: number; tool: Exclude<Tool, 'eraser'> };
type TextHighlight = { id: string; path: string; quote: string; prefix: string; suffix: string; note: string; createdAt: string };
type AnnotationData = { strokes: Record<string, Stroke[]>; highlights: TextHighlight[] };
type NoteAnchor = Pick<TextHighlight, 'quote' | 'prefix' | 'suffix'>;
type AnnotationSnapshot = { strokes: Stroke[]; highlights: TextHighlight[] };

const STORAGE_KEY = 'warroom-handbook:annotations:v1';
const EMPTY_DATA: AnnotationData = { strokes: {}, highlights: [] };
const SIZES = [2, 4, 7, 11, 16];
const PALETTE = [
  ['#111111', '#444444', '#777777', '#b8b8b8', '#ffffff'],
  ['#f4b6c2', '#ffe36e', '#b6e3a5', '#9dd7ff', '#ffcca8'],
  ['#e53935', '#ffb300', '#43a047', '#1e88e5', '#fb8c00'],
  ['#8e1010', '#a84300', '#1d5b2a', '#153b85', '#704214'],
];
const PALETTE_NAMES = [
  ['Black', 'Dark gray', 'Gray', 'Light gray', 'White'],
  ['Light red', 'Light yellow', 'Light green', 'Light blue', 'Peach'],
  ['Red', 'Amber', 'Green', 'Blue', 'Orange'],
  ['Dark red', 'Dark orange', 'Dark green', 'Dark blue', 'Brown'],
];

function readData(): AnnotationData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = JSON.parse(raw) as Partial<AnnotationData>;
    return {
      strokes: parsed.strokes && typeof parsed.strokes === 'object' ? parsed.strokes : {},
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
    };
  } catch { return EMPTY_DATA; }
}

function saveData(data: AnnotationData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent<AnnotationData>('warroom-annotations-change', { detail: data }));
  }
  catch { window.alert('Could not save annotations. Browser storage may be full. Export your notes before continuing.'); }
}

function pointFromEvent(event: ReactPointerEvent<HTMLCanvasElement>, host: HTMLElement): Point {
  const rect = host.getBoundingClientRect();
  const pressure = event.pointerType === 'pen' && event.pressure > 0 ? event.pressure : 0.5;
  return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))), y: Math.max(0, event.clientY - rect.top), pressure };
}

function distanceToSegment(point: Point, a: Point, b: Point, width: number) {
  const px = point.x * width; const ax = a.x * width; const bx = b.x * width;
  const dx = bx - ax; const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (point.y - a.y) * dy) / len)) : 0;
  return Math.hypot(px - (ax + t * dx), point.y - (a.y + t * dy));
}

function strokeTouches(stroke: Stroke, point: Point, width: number, radius: number) {
  const limit = radius + stroke.size * (stroke.tool === 'highlighter' ? 0.8 : 0.65);
  if (stroke.points.length === 1) return Math.hypot((stroke.points[0].x - point.x) * width, stroke.points[0].y - point.y) < limit;
  return stroke.points.some((current, index) => index > 0 && distanceToSegment(point, stroke.points[index - 1], current, width) < limit);
}

function findQuoteRects(host: HTMLElement, anchor: NoteAnchor): DOMRect[] {
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || parent.closest('canvas, script, style, button, input, textarea, [data-no-text-annotation]')) return NodeFilter.FILTER_REJECT;
      return node.textContent ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const nodes: { node: Text; start: number; text: string }[] = [];
  let combined = '';
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const text = node.textContent ?? '';
    nodes.push({ node, start: combined.length, text });
    combined += text;
  }
  const candidates: number[] = [];
  let at = combined.indexOf(anchor.quote);
  while (at >= 0) { candidates.push(at); at = combined.indexOf(anchor.quote, at + 1); }
  if (!candidates.length) return [];
  const score = (index: number) => {
    const before = combined.slice(Math.max(0, index - anchor.prefix.length), index);
    const after = combined.slice(index + anchor.quote.length, index + anchor.quote.length + anchor.suffix.length);
    return commonSuffix(before, anchor.prefix) + commonPrefix(after, anchor.suffix);
  };
  const start = candidates.sort((a, b) => score(b) - score(a))[0];
  const end = start + anchor.quote.length;
  const startNode = nodes.find((entry) => start >= entry.start && start <= entry.start + entry.text.length);
  const endNode = nodes.find((entry) => end >= entry.start && end <= entry.start + entry.text.length);
  if (!startNode || !endNode) return [];
  const range = document.createRange();
  range.setStart(startNode.node, start - startNode.start);
  range.setEnd(endNode.node, end - endNode.start);
  return [...range.getClientRects()];
}

function commonPrefix(a: string, b: string) { let i = 0; while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++; return i; }
function commonSuffix(a: string, b: string) { let i = 0; while (i < Math.min(a.length, b.length) && a[a.length - 1 - i] === b[b.length - 1 - i]) i++; return i; }

function traceStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, width: number) {
  const points = stroke.points.map((point) => ({ x: point.x * width, y: point.y, pressure: point.pressure }));
  if (!points.length) return;
  const outline = getStroke(points, {
    size: stroke.size,
    thinning: stroke.tool === 'highlighter' ? 0.05 : 0.65,
    smoothing: 0.7,
    streamline: 0.45,
    simulatePressure: points.length < 2 || stroke.points.every((point) => point.pressure === 0.5),
  });
  if (!outline.length) return;
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) ctx.lineTo(outline[i][0], outline[i][1]);
  ctx.closePath();
  ctx.fillStyle = stroke.color;
  ctx.fill();
}

function renderLayer(canvas: HTMLCanvasElement | null, host: HTMLElement | null, strokes: Stroke[], highlights: TextHighlight[], kind: 'ink' | 'highlight', dark: boolean) {
  if (!canvas || !host) return;
  const width = Math.max(1, host.clientWidth);
  // Absolutely positioned canvases can extend scrollHeight, so measure only
  // normal-flow children to avoid a canvas sizing feedback loop.
  const contentEnd = [...host.children]
    .filter((child) => !child.matches('canvas, .annotation-panel, .annotation-dialog-backdrop'))
    .reduce((max, child) => {
      const element = child as HTMLElement;
      const style = getComputedStyle(element);
      return Math.max(max, element.offsetTop + element.offsetHeight + Number.parseFloat(style.marginBottom || '0'));
    }, 1);
  const height = Math.max(1, contentEnd);
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
  canvas.width = Math.ceil(width * ratio); canvas.height = Math.ceil(height * ratio);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  if (kind === 'highlight') {
    const hostRect = host.getBoundingClientRect();
    for (const highlight of highlights) {
      if (highlight.path !== location.pathname) continue;
      for (const rect of findQuoteRects(host, highlight)) {
        context.fillStyle = dark ? 'rgba(255, 213, 64, .28)' : 'rgba(255, 213, 64, .48)';
        context.fillRect(rect.left - hostRect.left, rect.top - hostRect.top, rect.width, rect.height);
      }
    }
  }
  for (const stroke of strokes) {
    if ((kind === 'highlight') !== (stroke.tool === 'highlighter')) continue;
    context.globalCompositeOperation = stroke.tool === 'highlighter' ? 'multiply' : 'source-over';
    context.globalAlpha = stroke.tool === 'highlighter' ? 0.42 : 1;
    traceStroke(context, stroke, width);
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
}

function isEditable(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

export function AnnotationTools() {
  const pathname = usePathname();
  const { theme } = useTheme();
  const hostRef = useRef<HTMLElement | null>(null);
  const highlighterRef = useRef<HTMLCanvasElement | null>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const currentRef = useRef<Point[]>([]);
  const beforeRef = useRef<Stroke[]>([]);
  const erasePreviewRef = useRef<Stroke[] | null>(null);
  const undoRef = useRef<Record<string, AnnotationSnapshot[]>>({});
  const redoRef = useRef<Record<string, AnnotationSnapshot[]>>({});
  const draggingRef = useRef<{ x: number; y: number; top: number; right: number } | null>(null);
  const pendingHighlightRef = useRef<NoteAnchor | null>(null);
  const userChoseColorRef = useRef(false);
  const [data, setData] = useState<AnnotationData>(EMPTY_DATA);
  const dataRef = useRef(data);
  const [loaded, setLoaded] = useState(false);
  const [tool, setTool] = useState<Tool>('pen');
  const [size, setSize] = useState(SIZES[2]);
  const [color, setColor] = useState('#ffffff');
  const [drawMode, setDrawMode] = useState(false);
  const [scrollMode, setScrollMode] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteDialog, setNoteDialog] = useState(false);
  const [open, setOpen] = useState(true);
  const [preview, setPreview] = useState<Stroke[] | null>(null);
  const [liveStroke, setLiveStroke] = useState<Stroke | null>(null);
  const [panel, setPanel] = useState({ top: 112, right: 16 });
  const [notice, setNotice] = useState('');

  useEffect(() => { hostRef.current = document.getElementById('annotation-content'); }, []);
  useEffect(() => {
    const stored = readData();
    dataRef.current = stored; setData(stored); setLoaded(true);
    const sync = (event: Event) => {
      const next = (event as CustomEvent<AnnotationData>).detail;
      if (next) { dataRef.current = next; setData(next); }
    };
    window.addEventListener('warroom-annotations-change', sync);
    return () => window.removeEventListener('warroom-annotations-change', sync);
  }, []);

  const pageStrokes = data.strokes[pathname] ?? [];
  const pageHighlights = useMemo(() => data.highlights.filter((item) => item.path === pathname), [data.highlights, pathname]);
  const visibleStrokes = preview ?? pageStrokes;

  const updateData = useCallback((next: AnnotationData) => {
    dataRef.current = next; setData(next); saveData(next);
  }, []);

  useEffect(() => {
    if (!userChoseColorRef.current) setColor(theme === 'dark' ? (tool === 'highlighter' ? '#ffe36e' : '#ffffff') : (tool === 'highlighter' ? '#ffe36e' : '#111111'));
  }, [theme, tool]);

  const commitStrokes = useCallback((nextStrokes: Stroke[], previous: Stroke[]) => {
    const undo = undoRef.current[pathname] ?? [];
    undo.push({ strokes: previous, highlights: dataRef.current.highlights.filter((item) => item.path === pathname) });
    undoRef.current[pathname] = undo.slice(-100);
    redoRef.current[pathname] = [];
    updateData({ ...dataRef.current, strokes: { ...dataRef.current.strokes, [pathname]: nextStrokes } });
    setPreview(null); setLiveStroke(null);
  }, [pathname, updateData]);

  const changeHistory = useCallback((direction: 'undo' | 'redo') => {
    const from = direction === 'undo' ? undoRef.current : redoRef.current;
    const to = direction === 'undo' ? redoRef.current : undoRef.current;
    const stack = from[pathname] ?? [];
    if (!stack.length) return;
    const current: AnnotationSnapshot = { strokes: dataRef.current.strokes[pathname] ?? [], highlights: dataRef.current.highlights.filter((item) => item.path === pathname) };
    to[pathname] = [...(to[pathname] ?? []), current].slice(-100);
    const next = stack.pop()!;
    from[pathname] = stack;
    updateData({
      strokes: { ...dataRef.current.strokes, [pathname]: next.strokes },
      highlights: [...dataRef.current.highlights.filter((item) => item.path !== pathname), ...next.highlights],
    });
  }, [pathname, updateData]);

  const clearPage = useCallback(() => {
    const previous = dataRef.current.strokes[pathname] ?? [];
    const previousHighlights = dataRef.current.highlights.filter((item) => item.path === pathname);
    if (!previous.length && !previousHighlights.length) return;
    const undo = undoRef.current[pathname] ?? [];
    undo.push({ strokes: previous, highlights: previousHighlights }); undoRef.current[pathname] = undo.slice(-100); redoRef.current[pathname] = [];
    updateData({
      strokes: { ...dataRef.current.strokes, [pathname]: [] },
      highlights: dataRef.current.highlights.filter((item) => item.path !== pathname),
    });
  }, [pathname, updateData]);

  const eraseAt = useCallback((point: Point) => {
    const host = hostRef.current;
    const current = erasePreviewRef.current ?? beforeRef.current;
    if (!host) return;
    const next = current.filter((stroke) => !strokeTouches(stroke, point, host.clientWidth, Math.max(8, size * 1.5)));
    erasePreviewRef.current = next; setPreview(next);
  }, [size]);

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawMode || scrollMode || event.button !== 0) return;
    const host = hostRef.current;
    if (!host) return;
    event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
    beforeRef.current = pageStrokes;
    erasePreviewRef.current = null;
    const point = pointFromEvent(event, host);
    currentRef.current = [point];
    if (tool === 'eraser') eraseAt(point);
    else setLiveStroke({ id: crypto.randomUUID(), points: [point], color, size: tool === 'highlighter' ? Math.max(12, size * 2.4) : size, tool });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const host = hostRef.current;
    if (!host) return;
    const point = pointFromEvent(event, host);
    if (tool === 'eraser') { eraseAt(point); return; }
    const points = currentRef.current;
    const last = points[points.length - 1];
    if (Math.hypot((point.x - last.x) * host.clientWidth, point.y - last.y) < 1.1) return;
    points.push(point);
    setLiveStroke((current) => current ? { ...current, points: [...points] } : current);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    if (tool === 'eraser') {
      const next = erasePreviewRef.current ?? beforeRef.current;
      if (next.length !== beforeRef.current.length) commitStrokes(next, beforeRef.current);
      else { setPreview(null); }
      erasePreviewRef.current = null;
      return;
    }
    const stroke = liveStroke;
    if (stroke) commitStrokes([...pageStrokes, { ...stroke, points: currentRef.current }], pageStrokes);
    setLiveStroke(null); currentRef.current = [];
  };

  const addTextHighlight = (note: string) => {
    const anchor = pendingHighlightRef.current;
    if (!anchor) { setNotice('Select a passage first, then save its highlight.'); return; }
    const highlight: TextHighlight = { id: crypto.randomUUID(), path: pathname, ...anchor, note, createdAt: new Date().toISOString() };
    const undo = undoRef.current[pathname] ?? [];
    undo.push({ strokes: dataRef.current.strokes[pathname] ?? [], highlights: dataRef.current.highlights.filter((item) => item.path === pathname) });
    undoRef.current[pathname] = undo.slice(-100); redoRef.current[pathname] = [];
    updateData({ ...dataRef.current, highlights: [...dataRef.current.highlights, highlight] });
    window.getSelection()?.removeAllRanges(); pendingHighlightRef.current = null; setSelectedText(''); setNoteText(''); setNoteDialog(false); setNotice('Text highlight saved to My Notes.');
  };

  const exportAll = () => {
    const blob = new Blob([JSON.stringify(dataRef.current, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = 'warroom-handbook-annotations.json'; link.click(); URL.revokeObjectURL(url);
  };

  const importAll = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as AnnotationData;
      if (!parsed || typeof parsed.strokes !== 'object' || !Array.isArray(parsed.highlights)) throw new Error('format');
      const existing = dataRef.current;
      const merged: AnnotationData = {
        strokes: { ...existing.strokes, ...parsed.strokes },
        highlights: [...existing.highlights, ...parsed.highlights.filter((item) => !existing.highlights.some((old) => old.id === item.id))],
      };
      updateData(merged); setNotice('Annotations imported.');
    } catch { setNotice('That file is not a WarRoom Handbook annotations export.'); }
    input.value = '';
  };

  const exportPng = async () => {
    const host = hostRef.current; if (!host) return;
    try {
      const { toPng } = await import('html-to-image');
      const url = await toPng(host, { cacheBust: true, pixelRatio: 2, height: host.scrollHeight, canvasHeight: host.scrollHeight * 2, canvasWidth: host.clientWidth * 2 });
      const link = document.createElement('a'); link.download = `warroom-${pathname.split('/').filter(Boolean).pop() || 'dashboard'}-annotated.png`; link.href = url; link.click();
    } catch { setNotice('PNG export failed. Try a shorter page or export annotations as JSON.'); }
  };

  const saveSelection = () => {
    const selection = window.getSelection();
    const text = selection?.toString().trim() ?? '';
    setSelectedText(text);
    if (!text) { setNotice('Select a passage on the page before saving a text highlight.'); return; }
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const host = hostRef.current;
    const before = document.createRange();
    const after = document.createRange();
    if (host && range) {
      before.selectNodeContents(host); before.setEnd(range.startContainer, range.startOffset);
      after.selectNodeContents(host); after.setStart(range.endContainer, range.endOffset);
    }
    pendingHighlightRef.current = {
      quote: text,
      prefix: before.toString().slice(-80),
      suffix: after.toString().slice(0, 80),
    };
    setNoteDialog(true);
  };

  useEffect(() => {
    const selectionChange = () => setSelectedText(window.getSelection()?.toString().trim().slice(0, 180) ?? '');
    document.addEventListener('selectionchange', selectionChange);
    return () => document.removeEventListener('selectionchange', selectionChange);
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const editable = isEditable(event.target);
      if (event.metaKey || event.ctrlKey) {
        if (event.key.toLowerCase() === 'z' && !editable) {
          event.preventDefault(); changeHistory(event.shiftKey ? 'redo' : 'undo');
        }
        return;
      }
      if (editable) return;
      const key = event.key.toLowerCase();
      if (event.key === 'Escape') { setDrawMode(false); setSelectionMode(false); setNoteDialog(false); }
      else if (key === 'd') { setDrawMode((active) => !active); setSelectionMode(false); }
      else if (key === 'p') { setTool('pen'); setDrawMode(true); setSelectionMode(false); }
      else if (key === 'h') { setTool('highlighter'); setDrawMode(true); setSelectionMode(false); }
      else if (key === 'e') { setTool('eraser'); setDrawMode(true); setSelectionMode(false); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [changeHistory]);

  useEffect(() => {
    const host = hostRef.current; if (!host || !loaded) return;
    let raf = 0;
    const render = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const strokes = [...visibleStrokes, ...(liveStroke ? [liveStroke] : [])];
        renderLayer(highlighterRef.current, host, strokes, pageHighlights, 'highlight', theme === 'dark');
        renderLayer(inkRef.current, host, strokes, pageHighlights, 'ink', theme === 'dark');
      });
    };
    render();
    const resize = new ResizeObserver(render); resize.observe(host);
    const mutation = new MutationObserver(render); mutation.observe(host, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', render);
    window.addEventListener('load', render);
    return () => { cancelAnimationFrame(raf); resize.disconnect(); mutation.disconnect(); window.removeEventListener('resize', render); window.removeEventListener('load', render); };
  }, [pathname, loaded, visibleStrokes, liveStroke, pageHighlights, theme]);

  useEffect(() => {
    const hash = location.hash.match(/^#note-(.+)$/)?.[1];
    if (!hash) return;
    const item = data.highlights.find((highlight) => highlight.id === hash && highlight.path === pathname);
    const host = hostRef.current;
    if (!item || !host) return;
    requestAnimationFrame(() => {
      const rect = findQuoteRects(host, item)[0];
      if (rect) window.scrollTo({ top: window.scrollY + rect.top - window.innerHeight / 2, behavior: 'smooth' });
    });
  }, [data.highlights, pathname]);

  const handlePanelPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    draggingRef.current = { x: event.clientX, y: event.clientY, top: panel.top, right: panel.right };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePanelPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current; if (!drag) return;
    setPanel({ top: Math.max(76, drag.top + event.clientY - drag.y), right: Math.max(4, Math.min(window.innerWidth - 280, drag.right - (event.clientX - drag.x))) });
  };
  const finishPanelDrag = () => { draggingRef.current = null; };
  const panelStyle: CSSProperties = { top: panel.top, right: panel.right };
  const canvasClass = `annotation-canvas ${drawMode && !scrollMode ? 'drawing-active' : ''}`;

  return <>
    <canvas ref={highlighterRef} className="annotation-canvas annotation-highlighter-layer" aria-hidden="true" />
    <canvas ref={inkRef} className={canvasClass} aria-label="Page annotation canvas" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
    <aside className={`annotation-panel ${open ? '' : 'collapsed'}`} style={panelStyle} aria-label="Draw and annotate tools">
      <div className="annotation-panel-head" onPointerDown={handlePanelPointerDown} onPointerMove={handlePanelPointerMove} onPointerUp={finishPanelDrag} onPointerCancel={finishPanelDrag}>
        <span className="annotation-grip" aria-hidden="true">⠿</span><strong>Draw &amp; annotate</strong>
        <button type="button" aria-label={open ? 'Collapse annotation tools' : 'Expand annotation tools'} title={open ? 'Collapse toolbar' : 'Expand toolbar'} onClick={() => setOpen((value) => !value)}>{open ? '−' : '+'}</button>
      </div>
      {open && <div className="annotation-panel-body">
        <button type="button" className={`annotation-mode ${drawMode ? 'is-on' : ''}`} aria-pressed={drawMode} onClick={() => { setDrawMode((value) => !value); setSelectionMode(false); }} title="Toggle drawing mode (D)">{drawMode ? 'Drawing on · D' : 'Draw mode · D'}</button>
        <div className="annotation-tool-row" role="toolbar" aria-label="Drawing tools">
          {(['pen', 'highlighter', 'eraser'] as const).map((value) => <button type="button" key={value} className={tool === value ? 'is-selected' : ''} aria-pressed={tool === value} aria-label={`${value[0].toUpperCase()}${value.slice(1)} tool (${value[0].toUpperCase()})`} title={`${value[0].toUpperCase()}${value.slice(1)} (${value[0].toUpperCase()})`} onClick={() => { setTool(value); setDrawMode(true); setSelectionMode(false); }}>{value === 'pen' ? '✎ Pen' : value === 'highlighter' ? '▰ Highlight' : '⌫ Eraser'}</button>)}
        </div>
        <div className="annotation-size-row" role="group" aria-label="Stroke size">
          {SIZES.map((value) => <button type="button" key={value} className={size === value ? 'is-selected' : ''} aria-label={`Stroke size ${value}`} aria-pressed={size === value} title={`Size ${value}`} onClick={() => setSize(value)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 20 4" stroke="currentColor" strokeWidth={Math.max(1, value / 2)} strokeLinecap="round" /></svg></button>)}
        </div>
        <div className="annotation-color-grid" role="group" aria-label="Ink color palette">{PALETTE.map((row, rowIndex) => <div className="annotation-color-row" key={rowIndex}>{row.map((value, index) => <button type="button" key={value} className={color === value ? 'is-selected' : ''} aria-label={`${PALETTE_NAMES[rowIndex][index]} ink`} aria-pressed={color === value} title={PALETTE_NAMES[rowIndex][index]} onClick={() => { userChoseColorRef.current = true; setColor(value); }}><span style={{ backgroundColor: value }} /></button>)}</div>)}</div>
        <button type="button" className={`annotation-mode selection-mode ${selectionMode ? 'is-on' : ''}`} aria-pressed={selectionMode} onClick={() => { setSelectionMode((value) => !value); setDrawMode(false); }} title="Select text, then save a persistent highlight">Text highlight</button>
        {selectionMode && <div className="annotation-selection-tools"><p>{selectedText ? `Selected: “${selectedText}${selectedText.length >= 180 ? '…' : ''}”` : 'Select text on the page, then save it here.'}</p><button type="button" onClick={saveSelection}>Save selection + note</button></div>}
        <div className="annotation-action-grid">
          <button type="button" onClick={() => changeHistory('undo')} aria-label="Undo annotation (Command or Control Z)" title="Undo · Ctrl/Cmd+Z">↶ Undo</button>
          <button type="button" onClick={() => changeHistory('redo')} aria-label="Redo annotation (Command or Control Shift Z)" title="Redo · Ctrl/Cmd+Shift+Z">↷ Redo</button>
          <button type="button" onClick={clearPage} aria-label="Clear annotations on this page" title="Clear this page">Clear page</button>
          <button type="button" className={scrollMode ? 'is-selected' : ''} aria-pressed={scrollMode} onClick={() => setScrollMode((value) => !value)} title="Temporarily allow scrolling and page controls">Scroll</button>
        </div>
        <div className="annotation-export-grid"><button type="button" onClick={exportAll}>Export JSON</button><label className="annotation-import">Import JSON<input type="file" accept="application/json,.json" onChange={importAll} /></label><button type="button" onClick={exportPng}>Export page PNG</button></div>
        <Link className="annotation-notes-link" href="/notes/">My Notes · {data.highlights.length}</Link>
        <p className="annotation-shortcuts">D draw · P pen · H highlighter · E eraser · Esc exit</p>
        {notice && <p className="annotation-notice" role="status">{notice}</p>}
      </div>}
    </aside>
    {noteDialog && <div className="annotation-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setNoteDialog(false); }}><section className="annotation-note-dialog" role="dialog" aria-modal="true" aria-labelledby="annotation-note-title"><h2 id="annotation-note-title">Save text highlight</h2><blockquote>{selectedText}</blockquote><label htmlFor="annotation-note-input">Optional note</label><textarea id="annotation-note-input" value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Why is this passage useful?" rows={3} /><div><button type="button" onClick={() => setNoteDialog(false)}>Cancel</button><button type="button" className="annotation-confirm" onClick={() => addTextHighlight(noteText)}>Save highlight</button></div></section></div>}
  </>;
}

export function MyNotes() {
  const [data, setData] = useState<AnnotationData>(EMPTY_DATA);
  useEffect(() => {
    setData(readData());
    const sync = (event: Event) => {
      const next = (event as CustomEvent<AnnotationData>).detail;
      if (next) setData(next);
    };
    window.addEventListener('warroom-annotations-change', sync);
    return () => window.removeEventListener('warroom-annotations-change', sync);
  }, []);
  const remove = (id: string) => {
    const next = { ...data, highlights: data.highlights.filter((item) => item.id !== id) };
    setData(next); saveData(next);
  };
  const pathLabel = (path: string) => path === '/' ? 'Dashboard' : path.split('/').filter(Boolean).join(' / ');
  return <div className="my-notes-list">{data.highlights.length ? data.highlights.slice().reverse().map((item) => <article className="my-note-card" key={item.id}><p className="eyebrow">{pathLabel(item.path)} · {new Date(item.createdAt).toLocaleDateString()}</p><blockquote>{item.quote}</blockquote>{item.note && <p>{item.note}</p>}<div><Link href={`${item.path}#note-${item.id}`}>Open highlighted passage ↗</Link><button type="button" onClick={() => remove(item.id)} aria-label="Delete this note">Delete</button></div></article>) : <p>No text highlights or notes yet. Select a passage on any page, then use <strong>Text highlight</strong> in the annotation toolbar.</p>}</div>;
}
