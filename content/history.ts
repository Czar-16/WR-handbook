export const projectHistory = [
  {
    id: 'workspace-redesign',
    title: 'Workspace redesign',
    commits: [
      ['2026-12-01', 'b0a9692a06a500e3fbe5ef0cb310c294d3e6cec0', 'Ship workspace redesign and feature updates'],
    ],
  },
  {
    id: 'youtube-playback',
    title: 'YouTube playback fixes',
    commits: [
      ['2026-12-07', 'c4ce3d9f95d39dfafa86f3e140a26460064bd0bb', 'Add sound toggle for YouTube backgrounds'],
      ['2026-12-07', '6d63bdd5c72b1415e4e75429e4695d70ebb303ac', 'Keep YouTube background playback on sound toggle'],
      ['2026-12-07', '8ce8c9ad98ba73421ee70426eaafcf6b8ae003ec', 'Fix YouTube background playback and sound'],
      ['2026-12-07', 'ff3c435e169a4bc0bef9a1f16676807e86c43b82', 'Prevent YouTube restart when toggling sound'],
    ],
  },
  {
    id: 'focus-span-cap',
    title: 'Four-hour span cap',
    commits: [
      ['2026-12-08', 'bb4bc85f8a87e4493250e73be07e3c89bd163c2b', 'Cap saved focus spans at four hours'],
    ],
  },
  {
    id: 'mobile-navigation',
    title: 'Mobile navigation changes',
    commits: [
      ['2026-12-08', '5490e5b236f437d84742928e01b97f2684fd04fb', 'Improve mobile landing page navigation and scrolling'],
    ],
  },
] as const;
