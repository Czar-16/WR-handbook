import { codeToHtml } from 'shiki';
import snippets from '@/content/snippets.json';
import { languageFor, sourceHref } from '@/lib/source';
import { CopyButton } from './interactive';
import type { Claim } from '@/content/handbook';

export function ReferenceLinks({ refs }: { refs: string[] }) {
  return <span className="claim-refs">{refs.map((ref) => <a key={ref} href={sourceHref(ref)}>↗ {ref}</a>)}</span>;
}

export function ClaimLine({ claim }: { claim: Claim }) {
  return <p className="claim"><span>{claim.text}</span>{claim.refs?.length ? <ReferenceLinks refs={claim.refs}/> : null}</p>;
}

export function ClaimList({ claims }: { claims: Claim[] }) {
  return <div className="claim-list">{claims.map((claim, i) => <ClaimLine claim={claim} key={`${i}-${claim.text.slice(0, 16)}`} />)}</div>;
}

export async function CodeExcerpt({ path, start, end }: { path: string; start: number; end: number }) {
  const match = (snippets as { path: string; start: number; end: number; text: string }[]).find((item) => item.path === path && item.start <= start && item.end >= end);
  if (!match) return <p className="missing-snippet">Source excerpt not in the bundled snapshot: {path}:{start}</p>;
  const lines = match.text.split('\n').slice(start - match.start, end - match.start + 1);
  const code = lines.join('\n');
  const html = await codeToHtml(code, { lang: languageFor(path), theme: 'github-dark-default' });
  return <figure className="code-figure"><figcaption><a href={sourceHref(path, start)}>{path}:{start}–{end} ↗</a><CopyButton text={code} /><span>WarRoom source snapshot</span></figcaption><div className="code-scroller" dangerouslySetInnerHTML={{ __html: html }} /></figure>;
}
