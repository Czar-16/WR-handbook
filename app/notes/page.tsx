import Link from 'next/link';
import { MyNotes } from '@/components/annotations';

export default function NotesPage() {
  return <article className="chapter-page notes-page"><p className="eyebrow">PERSONAL STUDY SPACE</p><div className="chapter-heading"><div><h1>My Notes</h1><p className="chapter-summary">Text passages you highlighted and the notes you saved while studying WarRoom.</p></div></div><div className="chapter-content"><MyNotes/></div><nav className="chapter-pagination" aria-label="Notes navigation"><Link href="/handbook/overview/"><small>← PREVIOUS</small><strong>Overview</strong></Link><Link href="/source/" className="next-chapter"><small>NEXT →</small><strong>Browse repository</strong></Link></nav></article>;
}
