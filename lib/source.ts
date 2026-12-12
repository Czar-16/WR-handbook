import { projectHistory } from '@/content/history';

export function sourceHref(path: string, line?: number) {
  const history = projectHistory.find((entry) => entry.title === path);
  if (history) return `/handbook/challenges/#${history.id}`;
  return `/source/?file=${encodeURIComponent(path)}${line ? `#L${line}` : ''}`;
}

export function languageFor(path: string) {
  const ext = path.split('.').at(-1)?.toLowerCase();
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'tsx', js: 'javascript', jsx: 'jsx', mjs: 'javascript',
    json: 'json', prisma: 'prisma', sql: 'sql', css: 'css', md: 'markdown',
    yml: 'yaml', yaml: 'yaml', sh: 'bash', py: 'python', toml: 'toml', html: 'html',
  };
  return map[ext ?? ''] ?? 'text';
}
