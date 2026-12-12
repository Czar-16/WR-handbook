import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Shell } from '@/components/shell';
import { ProgressProvider } from '@/components/progress';
import { ThemeProvider } from '@/components/theme';
import './globals.css';

const body = localFont({ src: './fonts/PlusJakartaSans-Variable.ttf', variable: '--font-body', weight: '200 800', display: 'swap' });
const heading = localFont({ src: './fonts/SpaceGrotesk-Variable.ttf', variable: '--font-heading', weight: '300 700', display: 'swap' });
const mono = localFont({ src: './fonts/JetBrainsMono-Variable.ttf', variable: '--font-mono', weight: '100 800', display: 'swap', preload: false });
const bootstrap = `(function(){var t;try{t=localStorage.getItem('warroom-handbook:theme')}catch(e){}if(t!=='dark'&&t!=='light')t='dark';document.documentElement.dataset.theme=t})()`;

export const metadata: Metadata = {
  title: { default: 'WarRoom Handbook — Explain the project', template: '%s · WarRoom Handbook' },
  description: 'A source grounded interview study guide for WarRoom: architecture, data, timer correctness, decisions, and practice questions.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${body.variable} ${heading.variable} ${mono.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: bootstrap }}/></head><body><ThemeProvider><ProgressProvider><Shell>{children}</Shell></ProgressProvider></ThemeProvider></body></html>;
}
