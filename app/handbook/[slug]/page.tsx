import type { Metadata } from 'next';
import Link from 'next/link';
import { chapters, glossary, technologyCards, questions } from '@/content/handbook';
import manifest from '../../../package.json';
import lockfile from '../../../package-lock.json';
import { ClaimList, CodeExcerpt } from '@/components/evidence';
import { DecisionTable, GlossarySearch, MermaidDiagram, OverviewPitches, PrintButton, QuestionsStudy, QuizMode, SourceBrowser } from '@/components/interactive';
import { StudiedButton } from '@/components/progress';
import { FeatureCatalog, RouteCatalog } from '@/components/catalogs';

const dependencyPurposes: Record<string, string> = {
  '@auth/prisma-adapter': 'Auth.js adapter implementation for Prisma models.',
  '@dnd-kit/core': 'Pointer and keyboard drag interaction for sortable task controls.',
  '@dnd-kit/sortable': 'Sortable list strategies and draggable task behavior.',
  '@dnd-kit/utilities': 'Drag transform and style helpers used with Dnd Kit.',
  '@prisma/client': 'Generated client used by server code to query PostgreSQL.',
  '@radix-ui/react-dialog': 'Accessible dialog primitive with focus management.',
  '@radix-ui/react-select': 'Accessible select primitive used by themed controls.',
  '@tanstack/react-query': 'Account workspace cache, optimistic updates, rollback, and retry.',
  '@upstash/redis': 'Visitor count GET/INCR operations; it is not the current rate limiter.',
  '@vercel/analytics': 'Analytics component included by the root layout.',
  '@vercel/speed-insights': 'Performance reporting component included by the root layout.',
  bcryptjs: 'Hash and compare account credential passwords.',
  clsx: 'Conditionally compose UI class names.',
  dodopayments: 'Create sponsor checkout sessions and verify signed webhooks.',
  'lucide-react': 'Icon components used throughout the interface.',
  next: 'App Router, server pages, metadata, and Route Handlers.',
  'next-auth': 'Credentials and optional Google authentication/session management.',
  react: 'Component model and client-side workspace state.',
  'react-dom': 'Render React UI in browser and server output.',
  recharts: 'Statistics chart rendering.',
  sharp: 'Sponsor logo image optimization.',
  'tailwind-merge': 'Merge utility class strings without conflicting Tailwind utilities.',
  zod: 'Validate settings, request inputs, and operation contracts.',
  zustand: 'Guest workspace state and versioned browser persistence.',
  '@axe-core/playwright': 'Accessibility audit rules invoked from browser tests.',
  '@playwright/test': 'End-to-end browser automation and production webServer setup.',
  '@tailwindcss/postcss': 'Tailwind CSS PostCSS integration; app styles mainly use custom CSS.',
  '@types/node': 'Type declarations for Node.js APIs in TypeScript.',
  '@types/react': 'React type declarations.',
  '@types/react-dom': 'React DOM type declarations.',
  eslint: 'Lint runner.',
  'eslint-config-next': 'Next.js and TypeScript lint rules.',
  husky: 'Install and run the checked-in pre-commit hook.',
  prettier: 'Code formatter configured by .prettierrc.json.',
  prisma: 'Prisma CLI for generate, migrate, and schema operations.',
  tailwindcss: 'Tailwind package; currently configured through PostCSS.',
  tsx: 'Run the TypeScript Prisma seed script.',
  typescript: 'Type checker and compiler language service.',
  vitest: 'Unit and PostgreSQL integration test runner.',
};

function DependencyInventory() {
  const resolved = lockfile.packages as Record<string, { version?: string }>;
  const entries = [
    ...Object.entries(manifest.dependencies).map(([name, spec]) => ({ name, spec, scope: 'Runtime' })),
    ...Object.entries(manifest.devDependencies).map(([name, spec]) => ({ name, spec, scope: 'Development' })),
  ];
  return <div className="table-scroll dependency-table"><table><thead><tr><th>Package</th><th>Declared</th><th>Locked</th><th>Scope</th><th>Visible role</th><th>Selection rationale</th></tr></thead><tbody>{entries.map(({ name, spec, scope }) => <tr key={name}><td><code>{name}</code></td><td><code>{String(spec)}</code></td><td><code>{resolved[`node_modules/${name}`]?.version ?? 'see lockfile'}</code></td><td>{scope}</td><td>{dependencyPurposes[name] ?? 'Declared dependency; inspect package imports and configuration in the source snapshot.'}</td><td>The repository shows where it is used; it does not record alternatives considered.</td></tr>)}</tbody></table></div>;
}

export function generateStaticParams() { return chapters.map((chapter) => ({ slug: chapter.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const chapter = chapters.find((item) => item.slug === slug);
  return { title: chapter?.title ?? 'Handbook', description: chapter?.summary };
}

function TechCards() {
  return <div className="tech-grid">{technologyCards.map(([name, version, role, evidence, alternatives, tradeoff, ref]) => <article className="tech-card" key={name}><div className="tech-card-top"><h3>{name}</h3><span>{version}</span></div><p>{role}</p><dl><dt>What the repository documents</dt><dd>{evidence}</dd><dt>Alternatives considered</dt><dd>{alternatives}</dd><dt>Trade-offs</dt><dd>{tradeoff}</dd></dl><a href={`/source/?file=${encodeURIComponent(ref.split(' · ')[0])}`}>Inspect {ref} ↗</a></article>)}</div>;
}

function RouteMatrix() {
  const routes = [
    ['/', 'Landing', 'Server component reads Auth.js; redirects a signed in user.', 'Dynamic request due to session check.'],
    ['/pomodoro', 'Focus workspace', 'Server passes session identity to client WorkspaceApp; account data loads through /api/workspace.', 'Server shell + client interactive workspace.'],
    ['/settings', 'Preferences', 'Server reads Auth.js and passes account id to Standalone.', 'Server shell + client preferences.'],
    ['/stats', 'Statistics', 'Server reads Auth.js and passes identity into Standalone.', 'Server shell + client analytics UI.'],
    ['/leaderboard', 'Public leaderboard', 'Server fetches initial standings and catches DB failure; client supports range/timezone changes.', 'Server rendered with `revalidate = 3600`; cached API aggregates.'],
    ['/guide, /privacy, /terms, /contact', 'Public documents', 'Static prose and metadata; no per request user data.', 'Eligible for static generation; verify build manifest for emitted route.'],
    ['/sponsor', 'Sponsor booking', 'Server reads query parameters and Dodo product pricing; client handles form and status.', 'Server rendered page + API mutations.'],
    ['/api/workspace and /api/runs', 'Account workspace and timer APIs', 'Signed-in pages load workspace data and send validated timer or task operations to the server.', 'Private JSON responses; account mutations run on the server.'],
    ['/api/history and /api/leaderboard', 'History and public standings', 'History is scoped to the signed-in account; leaderboard reads accept a period and timezone.', 'History is private; leaderboard aggregates are cacheable.'],
    ['/api/media/*', 'Account uploaded media', 'The server checks file type, size, and ownership before serving media.', 'Private account media handlers.'],
    ['/api/sponsors/* and /api/webhooks/dodo', 'Sponsor checkout and payment', 'Checkout creates a pending campaign; a signed payment webhook activates it.', 'Server handlers integrate with Dodo Payments.'],
  ];
  return <div className="table-scroll"><table><thead><tr><th>Path</th><th>Purpose</th><th>Data and rendering path</th><th>How it behaves</th></tr></thead><tbody>{routes.map((row) => <tr key={row[0]}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table></div>;
}

function FeatureCards() {
  const items = [
    ['Timer and focus loop','Choose a mode and task; useTimer creates timestamp based guest state or calls /api/runs; complete, skip, pause, and resume have distinct credit behavior.','src/hooks/use-timer.ts · src/lib/timer.ts · src/lib/server/runs.ts','Reload recovery, overlapping starts, pauses, sleep, early completion, stopwatch finish.'],
    ['Tasks and notes','Tasks store estimate, done state, ordering, active selection, categories, subtasks, and completion count. Notes are part of workspace state and can export as text.','src/components/tasks.tsx · src/components/notes.tsx · src/lib/server/workspace.ts','Task ownership, one active task index, drag/keyboard order, completion events.'],
    ['Sound and music','Ninety four sound channels mix through independent gains. YouTube music and saved playlists are separate embed-based functionality.','src/components/mixer.tsx · src/lib/audio/catalog.ts · src/lib/audio/mixer.ts · src/components/music.tsx','Autoplay gesture, decode fallback, rapid toggles, sound rules across focus and breaks.'],
    ['Environments and themes','The user chooses bundled themes or custom media per view; Environment resolves local, account, HTTPS, and YouTube video paths.','src/components/themes.tsx · src/components/environment.tsx · src/lib/themes.ts','Unavailable media, invalid URLs, reduced motion, custom uploads.'],
    ['Statistics and export','Activity spans and legacy sessions feed local day summaries, heatmaps, trends, patterns, history filters, and CSV exports.','src/components/statistics.tsx · src/lib/stats.ts · src/lib/analytics.ts','Timezone, DST, legacy sessions without spans, score exclusions, formula safe CSV.'],
    ['Account lifecycle','Registration, credentials/Google login, profile/password changes, data export, and account deletion are surfaced in auth/preferences flows.','src/components/auth-form.tsx · src/components/settings.tsx · src/app/api/account/route.ts','Recent authentication, session revocation, cascade deletion, OAuth configuration.'],
    ['Leaderboard','Today/week/month standings, rank changes, streaks, titles, and current user details derive from focus history.','src/app/leaderboard/page.tsx · src/lib/server/leaderboard.ts','IANA period boundaries, privacy of public display names, hourly freshness.'],
    ['Sponsor placements','A sponsor chooses one of six slots, pays through Dodo, and becomes active for seven days after a verified webhook.','src/components/sponsors.tsx · src/app/api/sponsors/checkout/route.ts · src/app/api/webhooks/dodo/route.ts','Slot conflict, failed checkout cleanup, webhook signature and duplicate delivery.'],
  ];
  return <div className="feature-grid">{items.map(([title, flow, path, edges], index) => <article key={title}><span className="eyebrow">FLOW 0{index + 1}</span><h3>{title}</h3><p>{flow}</p><p className="path-line"><strong>Code path:</strong> {path}</p><p><strong>Edge cases:</strong> {edges}</p><span className="evidence-badge badge-fact"></span></article>)}</div>;
}

function StarStories() {
  const stories = [
    ['Timer completion correctness','Account runs must not be completed early, overlap each other, or award duplicate task credit.','Keep client interactions responsive while making the server and database authoritative.','Timestamp validation, serializable transactions, retry handling, partial unique indexes, unique run/session links, and concurrency tests were added.','Integration tests cover ownership, overlap, pause accounting, and atomic concurrent completion. Personal task framing is .','src/lib/server/runs.ts · src/lib/server/workspace.ts · tests/integration.test.ts'],
    ['Timezone aware analytics performance','Statistics split runs over local days and hours, including DST boundaries. A 10,000 span synthetic profile was slow.','Keep multiple analytics views accurate without repeating the same timezone calculations.','Reuse formatters and cached per-span timezone splits; profile documents 2,959 ms before and 143 ms after for one synthetic pass.','The documented measurement is local synthetic Node timing, not a deployed performance guarantee.','src/lib/stats.ts · docs/performance-profile.md'],
    ['YouTube background playback','Commit subjects on Dec 7 show successive fixes for background sound toggles, playback, and video restart behavior.','The actual user report and debugging clue are not preserved in the commit subjects.','Environment code uses the YouTube iframe API, waits for onReady, and sends mute state through postMessage.','Later commit subject explicitly says toggling sound should not restart YouTube. No quantified user outcome is recorded.','src/components/environment.tsx · git log -- src/components/environment.tsx'],
    ['Reducing product scope','Migrations remove focus room tables, guest import, setup sharing, and companion data/UI in the late redesign sequence.','The reason and constraint behind the removals are not in the repository.','Corresponding routes, services, components, and schema fields were deleted; selected historical completed data was retained during room removal.','Less feature scope reduces ongoing UI and data surface, but the product rationale needs your confirmation.','prisma/migrations/20261130000000_remove_focus_rooms/migration.sql · prisma/migrations/20261201000000_remove_companion/migration.sql'],
  ];
  return <div className="story-grid">{stories.map(([title, situation, task, action, result, refs]) => <article className="story-card" key={title}><p className="eyebrow">STAR STORY</p><h3>{title}</h3><dl><dt>Situation</dt><dd>{situation}</dd><dt>Task</dt><dd>{task}</dd><dt>Action</dt><dd>{action}</dd><dt>Result</dt><dd>{result}</dd></dl><a href={`/source/?file=${encodeURIComponent(refs.split(' · ')[0])}`}>Evidence: {refs} ↗</a></article>)}</div>;
}

function WeaknessCards() {
  const items = [
    ['Distributed rate limits','The current limiter is an in-process Map and is reset by restart. Use atomic shared Redis counters before multi instance deployment.','src/lib/server/security.ts · README.md'],
    ['Media storage coupling','Account files are bytes in PostgreSQL, up to 5 MB and 50 per account. Consider object storage if database size or backup/restore times become measurable concerns.','src/app/api/media/route.ts · prisma/schema.prisma'],
    ['Guest cross-device portability','Guest workspace is browser local and no account import route exists. The reason this remains absent is not recorded.','src/store/guest.ts · README.md'],
    ['Operational maturity','Docs call out observability and database backups as deployment work. Add request tracing, error alerts, restore drills, and migration checks.','README.md · docs/architecture.md'],
    ['Browser verification gaps','Physical audio, mobile background playback, screen reader speech, production OAuth, and hosting were not verified in documented checks. Test representative real devices and assistive tech before broad launch.','docs/rebuild-verification.md'],
    ['Client bundle and styles','Several app CSS files are large, and Tailwind appears in configuration while the app uses custom CSS. Audit unused styles/dependencies and route bundles with measured impact.','src/app/globals.css · src/app/preferences-glass.css · package.json'],
    ['No proof of attention','A validated timer measures elapsed time, not attention. Present statistics as self recorded focus duration and avoid claims about productivity outcomes.','README.md · src/app/terms/page.tsx'],
  ];
  return <div className="improvement-grid">{items.map(([title, body, refs]) => <article key={title}><h3>{title}</h3><p>{body}</p><a href={`/source/?file=${encodeURIComponent(refs.split(' · ')[0])}`}>{refs} ↗</a></article>)}</div>;
}

function Cheatsheet() {
  return <div className="cheatsheet"><p className="eyebrow">PRINTABLE INTERVIEW REVIEW</p><div className="cheat-intro"><h2>WarRoom, at a glance</h2><p>Focus timer + tasks + ambience + timezone aware history. Guests persist locally; account workspaces persist in PostgreSQL.</p></div><div className="cheat-columns"><section><h3>Stack</h3><p>Next.js 15.5.29 · React 19.1.10 · TypeScript 5.9.3 · Prisma 6.19.0 · Auth.js 5 beta · PostgreSQL 17 · Zustand · TanStack Query · Zod</p><h3>Core flow</h3><ol><li>Choose task and timer mode.</li><li>Start a timestamp based run.</li><li>Record active spans and completion.</li><li>Commit account credit transactionally.</li><li>Review history in local timezone.</li></ol></section><section><h3>Top decisions to explain</h3><ol><li>Local guest storage vs account database.</li><li>Timestamp timer instead of decrement counter.</li><li>Serializable completion with unique constraints.</li><li>Activity spans for pauses and timezone analysis.</li><li>Separate channel/master/playback audio gains.</li><li>JWT session version checks for revocation.</li><li>Browser gesture gated audio.</li><li>Hourly leaderboard cache.</li><li>Four hour per span cap.</li><li>Removed rooms/import/sharing/companion scope.</li></ol><h3>Known limits</h3><p>Process local rate limiter; guest data is device bound; uploaded account media lives in Postgres; duration cannot verify attention.</p></section></div><div className="cheat-questions"><h3>Top 10 questions to rehearse</h3><ol>{questions.slice(0,10).map((item) => <li key={item.id}>{item.question}</li>)}</ol></div><PrintButton/></div>;
}

function ChapterBody({ slug }: { slug: string }) {
  if (slug === 'overview') return <><h2>WarRoom in plain language</h2><p className="body-copy">WarRoom is a quiet focus workspace. Imagine a desk where your task list, timer, notes, background, and sound controls are all within reach. You choose what to work on, start a focus interval, and later review the time that was recorded. A guest can use the desk without an account; an account syncs its workspace through the server.</p><p className="body-copy"><strong>Example:</strong> You add “Read chapter 3,” start a 25-minute focus run, pause to take a call, then resume. The pause does not count as focus time. After completion, the finished interval appears in your history and contributes to the task’s progress.</p><h2>Project introduction</h2><ClaimList claims={chapters[0].bullets ?? []}/><h2>Pitch toggles</h2><OverviewPitches/></>;
  if (slug === 'architecture') return <><h2>System architecture</h2><h3>Request and data path</h3><ClaimList claims={chapters[1].claims.slice(0,3)}/><h3>System diagram</h3><MermaidDiagram {...chapters[1].diagram!}/><h3>Request lifecycle</h3><MermaidDiagram {...chapters[3].diagram!}/><h3>Data flow</h3><MermaidDiagram code={'flowchart TD\n  User[User action] --> UI[Workspace UI]\n  UI --> Op[Typed Operation]\n  Op --> Zod[Zod validation]\n  Zod --> Guest{Guest or account?}\n  Guest -->|Guest| Store[Zustand localStorage]\n  Guest -->|Account| Route[POST Route Handler]\n  Route --> Owner[Auth session + ownership]\n  Owner --> Tx[Serializable Prisma transaction]\n  Tx --> DB[(PostgreSQL)]\n  Timer[Timer run] --> Span[Activity spans]\n  Span --> History[Focus history]\n  History --> Stats[Timezone analytics]\n  Store --> Stats'} caption="Workspace state and timer history data flow."/><h3>Complete project file tree</h3><p> The atlas lists every tracked path. Text files can be opened offline; per-file notes show exports or test titles and mark original rationale .</p><p><Link href="/handbook/file-atlas/">Open the complete file atlas ↗</Link></p></>;
  if (slug === 'tech-stack') return <><h2>Direct dependency cards</h2><TechCards/><h2>Every direct dependency in the manifest</h2><p className="body-copy">The purpose column follows visible imports and configuration. The final column stays where repository evidence does not preserve alternatives or intent.</p><DependencyInventory/><h2>Package manager and config</h2><ClaimList claims={[{text:'npm lockfile version 3 records the resolved dependency graph for reproducible installs.' ,refs:['package-lock.json']},{text:'Next uses a separate .next-dev output directory in development and `.next` for production.',refs:['next.config.ts']},{text:'TypeScript is strict, with @/* mapped to src/* in the WarRoom app.',refs:['tsconfig.json']},{text:'ESLint extends Next core web vitals and TypeScript rules; Prettier uses single quotes, 100 columns, and trailing commas.',refs:['eslint.config.mjs','.prettierrc.json']},{text:'Vitest separates unit tests from DB integration tests; Playwright runs the production server on port 3100.',refs:['vitest.config.ts','vitest.integration.config.ts','playwright.config.ts']}]}/></>;
  if (slug === 'nextjs') return <><h2>Rendering by route</h2><RouteMatrix/><h2>Data fetching and caching</h2><ClaimList claims={[{text:'Account workspace bootstrap uses fetch with no-store and is returned with Cache-Control: private, no-store.',refs:['src/hooks/use-data-source.ts','src/app/api/workspace/route.ts']},{text:'React Query uses a 10 minute staleTime for the account workspace, retries once, and applies optimistic writes with rollback.',refs:['src/hooks/use-data-source.ts','src/components/providers.tsx']},{text:'Workspace daily summaries use Next unstable_cache with 30 minute revalidation; leaderboard aggregates use 60 minute buckets.',refs:['src/lib/server/workspace.ts','src/lib/server/leaderboard.ts']},{text:'No middleware.ts file or server action is present in the tracked tree. Auth checks are in server page components and shared API helpers.',refs:['src/app','src/lib/server/user.ts']}]}/><h2>What “server vs client” means here</h2><p className="body-copy">The page can read an Auth.js session before returning a workspace shell, while browser components own localStorage, audio, timers, keyboard shortcuts, and React Query interactions.</p></>;
  if (slug === 'routes') return <><h2>How to read these routes</h2><p className="body-copy">Use the page list to answer “where does this screen live?” Use the API list to answer “which server request reads or changes this data?” Follow the example, then open the source link to trace the implementation.</p><RouteCatalog/></>;
  if (slug === 'features') return <><h2>Feature flows</h2><FeatureCards/><h2>Complete capability guide</h2><FeatureCatalog/><h2>Common keyboard controls</h2><ClaimList claims={[{text:'The workspace handles Space (start/pause), R (reset), S (skip), Z (clear mode), M (mute), F (fullscreen), Escape, and Cmd/Ctrl+K for search. Shortcuts avoid editable controls and dialogs.',refs:['src/components/workspace.tsx','README.md']}]}/></>;
  if (slug === 'data-state') return <><h2>Entity relationship view</h2><ClaimList claims={[{text:'The account model uses user ownership relations and cascades most account rows on deletion. Task references from runs/history are nullable and use set null on task deletion.',refs:['prisma/schema.prisma']}]}/><MermaidDiagram {...chapters.find((item) => item.slug === 'data-state')!.diagram!}/><h2>Validation and state transitions</h2><ClaimList claims={chapters.find((item) => item.slug === 'data-state')!.claims}/><h2>Data path excerpt</h2></>;
  if (slug === 'auth-security') return <><h2>What is covered</h2><ClaimList claims={chapters.find((item) => item.slug === 'auth-security')!.claims}/><h2>Security review checklist from source</h2><ul className="detail-list"><li> Origin checks on mutations.</li><li> Ownership checks per protected resource.</li><li> Input bounds and uploaded-file signature checks.</li><li> Session version revocation after password change.</li><li> CSP and browser security headers.</li><li> In-process limiter does not coordinate replicas.</li><li> Password recovery and verification lifecycle intent needs your context.</li></ul></>;
  if (slug === 'decisions') return <><DecisionTable/><h2>How to present a decision</h2><p className="body-copy">State the observable choice, the failure mode it handles, the cost it introduces, then add your actual historical reason. The source can show behavior; it cannot prove which alternatives you considered.</p></>;
  if (slug === 'challenges') return <><h2>Evidence based STAR stories</h2><StarStories/><p className="inline-note"> Add your own role, original task framing, and interview delivery. The repository can establish the implementation and recorded result, not your personal experience.</p></>;
  if (slug === 'improvements') return <><h2>Limitations and next work</h2><WeaknessCards/><h2>10x scale discussion</h2><ClaimList claims={[{text:'Measure request rates, DB connection saturation, query latency, cache hit rates, upload growth, and error rates before changing infrastructure.'},{text:'Move rate limiting to an atomic shared store and enforce request size/rate limits at ingress.'},{text:'Move user uploaded media to object storage if measured DB growth or backup/restore impact justifies the added service.'},{text:'Actual user count, traffic shape, uptime goal, and budget are not in the codebase.'}]}/></>;
  if (slug === 'qa') return <><h2>Practice project specific questions</h2><p className="body-copy">Answers are concise first. Add the repository’s file paths and your personal rationale during the follow up.</p><QuestionsStudy/></>;
  if (slug === 'quiz') return <><h2>Retrieval practice</h2><QuizMode/></>;
  if (slug === 'glossary') return <><h2>Find a term</h2><GlossarySearch/></>;
  if (slug === 'cheatsheet') return <Cheatsheet/>;
  if (slug === 'testing') return <><h2>Coverage map</h2><ClaimList claims={chapters.find((item) => item.slug === 'testing')!.claims}/><h2>Unit test files</h2><ul className="detail-list">{['tests/auth.test.ts','tests/expansion.test.ts','tests/foundation.test.ts','tests/mixer.test.ts','tests/share-stats.test.ts','tests/stats.test.ts','tests/timer.test.ts'].map((path) => <li key={path}><a href={`/source/?file=${encodeURIComponent(path)}`}>{path} ↗</a></li>)}</ul><h2>Browser flows</h2><ClaimList claims={[{text:'The E2E suite covers timer completion, pause/reload/reset, concurrent tabs, theme galleries, sound levels, notes and tasks, responsive pages, CSV export, registration/lifecycle, cross-origin rejection, media, and clock rendering.',refs:['tests/e2e/workspace.spec.ts','tests/e2e/responsive.spec.ts','tests/e2e/clear-mode.spec.ts','tests/e2e/redesign.spec.ts']},{text:'Browser tests are configured against a production server; Playwright uses one worker, Chrome locally, and CI Chromium.',refs:['playwright.config.ts','.github/workflows/ci.yml']},{text:'The test split keeps pure domain logic separate from live database and browser behavior.'}]}/><h2>Documented checks and gaps</h2><ClaimList claims={[{text:'Verification docs report lint, typecheck, unit/integration tests, build, and production browser suite passing at the time recorded.',refs:['docs/rebuild-verification.md']},{text:'OAuth credentials, production DB/hosting, speaker hardware, mobile background audio, notifications, and screen reader speech remained unverified in those notes.',refs:['docs/rebuild-verification.md']}]}/></>;
  if (slug === 'configuration') return <><h2>Build and runtime files</h2><div className="table-scroll"><table><thead><tr><th>File</th><th>What it controls</th></tr></thead><tbody>{[['package.json','Scripts, direct dependencies, overrides, and module type.'],['package-lock.json','Resolved npm dependency graph.'],['next.config.ts','Next output directory, experimental body limit, and security headers.'],['tsconfig.json','Strict TS options, aliases, and Next plugin.'],['eslint.config.mjs','Next core web vitals/TypeScript lint rules and ignored paths.'],['postcss.config.mjs','Tailwind PostCSS plugin registration.'],['vitest.config.ts','Unit test globs and alias.'],['vitest.integration.config.ts','Integration suite file selection and serialization.'],['playwright.config.ts','Production server, browser, base URL, workers, and trace policy.'],['compose.yaml','Local PostgreSQL 17, port, named volume, and health check.'],['.github/workflows/ci.yml','Ubuntu, Node, PostgreSQL, install, checks, build, browser run.'],['.env.example','Documented local and optional provider variables.'],['.prettierrc.json','Formatting conventions.'],['.husky/pre-commit','Pre-commit lint, typecheck, and unit tests.'],['prisma/migrations','Ordered database schema changes.']].map(([file, role]) => <tr key={file}><td><a href={`/source/?file=${encodeURIComponent(file)}`}><code>{file}</code></a></td><td>{role}</td></tr>)}</tbody></table></div><h2>Environment variables</h2><div className="table-scroll"><table><thead><tr><th>Variable</th><th>Role</th><th>Needed for</th></tr></thead><tbody>{[['DATABASE_URL','PostgreSQL connection','Account data'],['AUTH_SECRET','Signs Auth.js session tokens','Authentication'],['AUTH_URL','Canonical origin and Auth.js URL','Authentication and mutation checks'],['AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET','Google OAuth credentials','Optional Google sign-in'],['DODO_PAYMENTS_API_KEY','Server-side sponsor checkout','Optional payments'],['DODO_PAYMENTS_WEBHOOK_KEY','Signed webhook validation','Optional campaign activation'],['DODO_SPONSOR_PRODUCT_ID','Dodo product id','Optional sponsor checkout'],['UPSTASH_REDIS_REST_URL / TOKEN','Visitor counter storage','Optional visitor count']].map(([name, role, need]) => <tr key={name}><td><code>{name}</code></td><td>{role}</td><td>{need}</td></tr>)}</tbody></table></div><h2>Operations</h2><ClaimList claims={chapters.find((item) => item.slug === 'configuration')!.claims}/></>;
  if (slug === 'file-atlas') return <><h2>Interactive repository tree</h2><SourceBrowser/><h2>Atlas methodology</h2><p className="body-copy">Role notes are derived from path, exported symbols, imports, migration statements, and test titles. They are interpretations; “why this exact boundary” remains unless a comment or commit records it.</p></>;
  return null;
}

export default async function ChapterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const index = chapters.findIndex((item) => item.slug === slug);
  const chapter = chapters[index];
  if (!chapter) return <div className="not-found"><h1>Chapter not found</h1><Link href="/">Back home</Link></div>;
  return <article className={`chapter-page chapter-${chapter.slug}`}><p className="eyebrow">{chapter.kicker}</p><div className="chapter-heading"><div><h1>{chapter.title}</h1><p className="chapter-summary">{chapter.summary}</p></div><StudiedButton slug={chapter.slug}/></div><div className="chapter-content"><ClaimList claims={chapter.claims}/>{chapter.code && <><h2>Read the implementation</h2><CodeExcerpt {...chapter.code}/></>}<ChapterBody slug={slug}/></div><nav className="chapter-pagination" aria-label="Previous and next sections">{index > 0 ? <Link href={`/handbook/${chapters[index - 1].slug}/`}><small>← PREVIOUS</small><strong>{chapters[index - 1].title}</strong></Link> : <span/>}{index < chapters.length - 1 ? <Link className="next-chapter" href={`/handbook/${chapters[index + 1].slug}/`}><small>NEXT →</small><strong>{chapters[index + 1].title}</strong></Link> : <Link className="next-chapter" href="/">Finish study →</Link>}</nav></article>;
}
