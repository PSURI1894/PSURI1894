import { writeFileSync } from 'node:fs';

export function renderCalendar(weeks) {
  const totals = weeks.map(week => week.contributionDays.reduce((sum, day) => sum + day.contributionCount, 0));
  if (!totals.length || !totals.every(n => Number.isSafeInteger(n) && n >= 0)) {
    throw new Error('Invalid weekly contribution history');
  }
  const peak = Math.max(...totals, 1);
  const step = 1000 / totals.length;
  const points = totals.map((n, i) => ({
    x: Math.round(40 + (i + .5) * step),
    y: 210 - Math.round(134 * Math.sqrt(n / peak)),
    n,
  }));
  const frame = (title, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="260" viewBox="0 0 1080 260">
  <title>${title}</title>
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#080f21"/><stop offset="1" stop-color="#233657"/>
    </linearGradient>
    <pattern id="stars" width="103" height="67" patternUnits="userSpaceOnUse">
      <path d="M9 4h2M72 41h2M38 54h1" stroke="#a5cbff" opacity=".5"/>
    </pattern>
  </defs>
  <rect width="1080" height="260" rx="16" fill="url(#sky)"/>
  <rect width="1080" height="220" fill="url(#stars)"/>
  <g fill="#b6cce8" font-family="monospace" font-size="16" letter-spacing="2">
    <text x="40" y="37">${title}</text>
    <text x="40" y="244">ONE YEAR AGO</text><text x="1040" y="244" text-anchor="end">THIS WEEK</text>
  </g>
  ${body}
</svg>
`;
  const towers = points.map(({ x, y, n }, i) => n ? `
    <g transform="translate(${x - 8} ${y - 8})">
      <rect width="16" height="${218 - y}" fill="#0a1730"/>
      <rect width="16" height="${218 - y}" fill="url(#windows)" style="animation-delay:-${i % 7}s"/>
      <path d="M0 0h16" stroke="#67e8f9" stroke-width="2"/>
    </g>` : '').join('');
  writeFileSync('skyline.svg', frame('NIGHT SHIFT / WEEKLY CONTRIBUTIONS', `
  <style>
    @media (prefers-reduced-motion: no-preference) {
      rect[fill="url(#windows)"] { animation: glow 4s ease-in-out infinite alternate }
    }
    @keyframes glow { to { opacity: .25 } }
  </style>
  <pattern id="windows" width="8" height="9" patternUnits="userSpaceOnUse">
    <rect x="2" y="3" width="4" height="3" fill="#5eead4"/>
  </pattern>
  <circle cx="896" cy="105" r="49" fill="#fcd6a0"/>
  <path d="M40 211H1040" stroke="#5eead4"/>
  ${towers}`));

  const route = points.map(({ x, y }) => `${x} ${y}`).join(' L');
  const tokens = points.filter(p => p.n).map(({ x, y }) =>
    `<path d="M${x} ${y - 5}l5 5-5 5-5-5Z" fill="#fcd34d"/>`).join('\n  ');
  writeFileSync('arcade.svg', frame('ORBIT RUN / WEEKLY CONTRIBUTIONS', `
  <style>
    .ship { offset-path: path("M${route}"); offset-rotate: 0deg }
    @media (prefers-reduced-motion: no-preference) {
      .ship { animation: fly 16s linear infinite }
    }
    @keyframes fly { to { offset-distance: 100% } }
  </style>
  <path d="M${route}" stroke="#829eff" stroke-dasharray="4 4" fill="none"/>
  ${tokens}
  <g class="ship">
    <path fill="#fb7185" d="M-12 -4h-9v2h-7v4h7v2h9Z"/>
    <path fill="#67e8f9" d="M-12 -12h6v4h8v4h10v8H2v4h-8v4h-6Z"/>
    <path fill="#132342" d="M-5 -3h8v6h-8Z"/>
  </g>`));
}
