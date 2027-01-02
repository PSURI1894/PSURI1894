import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { renderCalendar } from './calendar.mjs';

const login = process.env.GITHUB_REPOSITORY_OWNER;
const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar { weeks { contributionDays { contributionCount } } }
      totalCommitContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      totalPullRequestContributions
      commitContributionsByRepository(maxRepositories: 100) {
        repository { nameWithOwner isPrivate }
        contributions { totalCount }
      }
    }
  }
}`;
const result = JSON.parse(execFileSync('gh', [
  'api', 'graphql', '-f', `query=${query}`, '-f', `login=${login}`,
], { encoding: 'utf8' }));
if (result.errors) throw new Error(JSON.stringify(result.errors));
const activity = result.data.user.contributionsCollection;
renderCalendar(activity.contributionCalendar.weeks);
const counts = [
  activity.totalCommitContributions, activity.totalPullRequestReviewContributions,
  activity.totalIssueContributions, activity.totalPullRequestContributions,
];
if (!counts.every(n => Number.isSafeInteger(n) && n >= 0)) {
  throw new Error('Invalid GitHub contribution counts');
}
const total = counts.reduce((a, b) => a + b);
const labels = ['Commits', 'Code reviews', 'Issues', 'Pull requests'];
const shares = counts.map(n => total ? Number((100 * n / total).toFixed(2)) : 0);
const peak = Math.max(...counts, 1);
const points = [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([x, y], i) => {
  const radius = 98 * counts[i] / peak;
  return [210 + x * radius, 154 + y * radius];
});
const positions = [[56, 150], [210, 23], [364, 150], [210, 278]];
const summary = labels.map((label, i) => `${label}: ${counts[i]} (${shares[i]}%)`).join(', ');
// GitHub sizes README tables to their contents, capped at the profile width.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" viewBox="0 0 420 308" role="img">
  <title>${summary}</title>
  <style>
    text { font: 15px system-ui, sans-serif; fill: #57606a; text-anchor: middle }
    .value { font-size: 17px; font-weight: 600; fill: #116329 }
    @media (prefers-color-scheme: dark) {
      text { fill: #adbac7 } .value { fill: #56d364 }
    }
  </style>
  <g fill="none" stroke="#8b949e" stroke-opacity=".35">
    ${[24.5, 49, 73.5, 98].map(r => `<path d="M210 ${154-r}l${r} ${r} -${r} ${r} -${r} -${r}Z"/>`).join('\n    ')}
  </g>
  <path d="M112 154H308M210 56V252" stroke="#2da44e" stroke-opacity=".55" stroke-width="2"/>
  <polygon points="${points.join(' ')}" fill="#2da44e" fill-opacity=".42" stroke="#2da44e" stroke-width="3"/>
  ${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="#2da44e" stroke-width="2"/>`).join('\n  ')}
  ${positions.map(([x, y], i) => `<text x="${x}" y="${y}"><tspan class="value">${shares[i]}%</tspan><tspan x="${x}" dy="20">${labels[i]}</tspan></text>`).join('\n  ')}
</svg>
`;

const repos = activity.commitContributionsByRepository
  .filter(({ repository }) => !repository.isPrivate && repository.nameWithOwner !== process.env.GITHUB_REPOSITORY)
  .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount)
  .slice(0, 3)
  .map(({ repository: { nameWithOwner: name } }) => {
    const label = name.startsWith(`${login}/`) ? name.slice(login.length + 1) : name;
    const short = label.length > 34 ? `${label.slice(0, 31)}&hellip;` : label;
    return `<a href="https://github.com/${name}" title="${name}">${short}</a>`;
  });
const block = `<!-- activity:start -->
<table width="100%">
  <tr>
    <td width="50%">
      <h3>Activity overview</h3>
      <strong>${total.toLocaleString('en-US')}</strong> public contributions over the past year
      ${repos.length ? `<p>Most commits in</p>\n      ${repos.join('<br/>\n      ')}` : ''}
      <p><a href="https://github.com/${login}?tab=repositories">All repositories &rarr;</a></p>
    </td>
    <td width="50%">
      <img src="./activity.svg" width="100%" alt="${summary}" />
    </td>
  </tr>
</table>
<!-- activity:end -->`;
const readme = readFileSync('README.md', 'utf8');
const markers = /<!-- activity:start -->[\s\S]*?<!-- activity:end -->/;
if (!markers.test(readme)) throw new Error('Missing README activity markers');
writeFileSync('activity.svg', svg);
writeFileSync('README.md', readme.replace(markers, block));
