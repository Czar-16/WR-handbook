'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { chapters } from '@/content/handbook';
import { ProgressSummary, useProgress } from './progress';
import { StudyNavSearch } from './interactive';
import { ThemeToggle } from './theme';
import dynamic from 'next/dynamic';

const AnnotationTools = dynamic(() => import('./annotations').then((module) => module.AnnotationTools), { ssr: false });

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return <nav className="sidebar-nav" aria-label="Project handbook">
    <Link className={`nav-link nav-home ${pathname === '/' ? 'active' : ''}`} href="/" onClick={onNavigate}><span className="nav-index">⌂</span> Dashboard</Link>
    <p className="nav-section-label">STUDY GUIDE</p>
    {chapters.map((chapter, index) => <Link key={chapter.slug} href={`/handbook/${chapter.slug}/`} onClick={onNavigate} aria-current={pathname === `/handbook/${chapter.slug}/` ? 'page' : undefined} className={`nav-link ${pathname === `/handbook/${chapter.slug}/` ? 'active' : ''}`}><span className="nav-index">{String(index + 1).padStart(2, '0')}</span>{chapter.title}</Link>)}
    <p className="nav-section-label">SOURCE</p>
    <Link href="/source/" onClick={onNavigate} className={`nav-link ${pathname.startsWith('/source') ? 'active' : ''}`}><span className="nav-index">⌘</span> Browse repository</Link>
    <Link href="/notes/" onClick={onNavigate} className={`nav-link ${pathname.startsWith('/notes') ? 'active' : ''}`}><span className="nav-index">✎</span> My Notes</Link>
  </nav>;
}

export function Shell({ children }: { children: ReactNode }) {
  const { last, setLast } = useProgress();
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  useEffect(() => { if (pathname !== '/') setLast(pathname); setDrawer(false); }, [pathname, setLast]);
  return <div className="app-shell">
    <header className="topbar"><Link href="/" className="brand"><span className="brand-mark">W</span><span>WARROOM <em>HANDBOOK</em></span></Link><div className="topbar-center"><span className="snapshot-dot" /> SOURCE GROUNDED · INTERVIEW PREP</div><div className="topbar-actions"><StudyNavSearch/><ThemeToggle/><button className="mobile-menu" onClick={() => setDrawer(!drawer)} aria-expanded={drawer} aria-label="Toggle navigation">☰</button></div></header>
    <aside className="sidebar"><Navigation/><div className="sidebar-progress"><p className="eyebrow">YOUR STUDY PROGRESS</p><ProgressSummary/><p className="resume-label">CONTINUE WHERE YOU LEFT OFF</p><Link href={last}>{chapters.find((chapter) => `/handbook/${chapter.slug}/` === last)?.title ?? 'Overview'} <span>↗</span></Link></div><div className="sidebar-foot">Analysis snapshot · Dec 12, 2026<br/><small>Source links open the matching WarRoom files.</small></div></aside>
    {drawer && <div className="mobile-nav-overlay" onClick={(event) => { if (event.target === event.currentTarget) setDrawer(false); }}><div className="mobile-nav-panel"><div className="mobile-nav-head"><strong>Contents</strong><button onClick={() => setDrawer(false)}>Close</button></div><Navigation onNavigate={() => setDrawer(false)}/></div></div>}
    <main id="main" className="main-content"><div id="annotation-content" className="annotation-content">{children}<footer className="footer"><span>WarRoom Project Handbook</span><Link href="/source/">Inspect source snapshot ↗</Link><span>Offline ready · progress stays in this browser</span></footer><AnnotationTools/></div></main>
  </div>;
}
