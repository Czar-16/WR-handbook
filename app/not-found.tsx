import Link from 'next/link';

export default function NotFound() {
  return <section className="not-found"><p className="eyebrow">404 / WRONG TURN</p><h1>That chapter is not here.</h1><p>Head back to the handbook map and choose another section.</p><Link className="primary-link" href="/">Return to the dashboard ↗</Link></section>;
}
