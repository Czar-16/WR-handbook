import type { Metadata } from 'next';
import { SourceBrowser } from '@/components/interactive';
import { chapters } from '@/content/handbook';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Source browser', description: 'Browse the analyzed WarRoom project source snapshot.' };

export default function SourcePage() {
  return <article className="chapter-page source-page"><p className="eyebrow">REFERENCE / PROJECT SNAPSHOT</p><div className="chapter-heading"><div><h1>Source browser</h1><p className="chapter-summary">Inspect the analyzed WarRoom checkout as a read only local file tree.</p></div><Link className="quiet-link" href={`/handbook/${chapters[0].slug}/`}>Back to study guide</Link></div><div className="chapter-content"><p className="inline-note">The bundle contains all tracked paths from WarRoom, with text source, configuration, docs, tests, migrations, and file-specific notes. `.env` and binary contents are excluded. Use handbook citations to jump to a path, then search or copy code here.</p><SourceBrowser/></div><nav className="chapter-pagination" aria-label="Previous and next sections"><Link href="/handbook/file-atlas/"><small>← PREVIOUS</small><strong>Complete File Atlas</strong></Link><Link className="next-chapter" href="/handbook/overview/"><small>NEXT →</small><strong>Overview</strong></Link></nav></article>;
}
