// Builds dark_mode.svg and light_mode.svg, the two cards that README.md shows.
// The profile text is in `rows` below, the portrait in ascii.txt, and the
// numbers come from the public GitHub API.
//
//   node build.mjs        (Node 18+, run from this folder)
import { readFileSync, writeFileSync } from 'node:fs';

const USER = 'vkk-rawat';
const WIDTH = 60; // characters in every right-column row

// ---------- live numbers ----------

async function api(path) {
  const token = process.env.GITHUB_TOKEN; // optional, only raises the rate limit
  const res = await fetch(`https://api.github.com${path}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

const user = await api(`/users/${USER}`);

let stars = 0;
for (let page = 1; ; page++) {
  const repos = await api(`/users/${USER}/repos?per_page=100&page=${page}`);
  stars += repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  if (repos.length < 100) break;
}

// commits on the default branch of public repositories
const commits = (await api(`/search/commits?q=author:${USER}&per_page=1`)).total_count;

// "3 years, 4 months, 6 days" between two dates, in whole UTC calendar days
function age(from, to) {
  const today = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  const plusMonths = (n) => { // `from` + n months, clamped to the last day of that month
    const lastDay = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + n + 1, 0)).getUTCDate();
    return Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + n, Math.min(from.getUTCDate(), lastDay));
  };
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  if (plusMonths(months) > today) months--;
  return [[Math.floor(months / 12), 'year'], [months % 12, 'month'], [(today - plusMonths(months)) / 864e5, 'day']]
    .map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`)
    .join(', ');
}

// ---------- rows ----------

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const span = (cls, text) => `<tspan class="${cls}">${esc(text)}</tspan>`;
const count = (n) => n.toLocaleString('en-US');

// "key: ...... value", exactly `width` characters
function cell(key, value, width) {
  const gap = width - key.length - 1 - value.length;
  if (gap < 3) throw new Error(`"${key}: ${value}" is ${3 - gap} character(s) too long`);
  return `${span('key', key)}:${span('dim', ` ${'.'.repeat(gap - 2)} `)}${esc(value)}`;
}
const field = (key, value) => span('dim', '. ') + cell(key, value, WIDTH - 2);
const pair = (k1, v1, k2, v2) => `${span('dim', '. ')}${cell(k1, v1, 26)} | ${cell(k2, v2, 29)}`;
const header = (title) => `${esc(title)} -${'—'.repeat(WIDTH - title.length - 5)}-—-`;
const blank = span('dim', '. ');

const rows = [
  header('vivek@rawat'),
  field('Role', 'Full Stack Developer'),
  field('Interests', 'AI, Blockchain'),
  field('Uptime', age(new Date(user.created_at), new Date())), // age of the GitHub account
  blank,
  header('- Languages and Tools'),
  field('Languages', 'C++, Java, JavaScript, TypeScript, Python'),
  field('Frontend', 'React, Tailwind, Bootstrap, HTML5, CSS3'),
  field('Backend', 'Node.js, Express, NestJS, Spring, GraphQL'),
  field('Data', 'MongoDB, MySQL, PostgreSQL, Redis, Kafka'),
  field('Cloud', 'AWS, Azure, Firebase, Heroku'),
  field('DevOps', 'Docker, Jenkins, Git'),
  field('Tooling', 'Babel, Jest, Postman'),
  field('Design', 'Figma, Photoshop'),
  field('3D', 'Blender, Unity'),
  blank,
  header('- Contact'),
  field('Email', 'rawatvivek2603@gmail.com'),
  field('GitHub', USER),
  field('Instagram', '@a'),
  blank,
  header('- GitHub Stats'),
  pair('Repos', count(user.public_repos), 'Stars', count(stars)),
  pair('Commits', count(commits), 'Followers', count(user.followers)),
];

// ---------- SVG ----------

const art = readFileSync('ascii.txt', 'utf8').trimEnd().split(/\r?\n/).map(esc);
const height = 20 * Math.max(art.length, rows.length) + 30;
const lines = (list, x) => list.map((line, i) => `<tspan x="${x}" y="${30 + 20 * i}">${line}</tspan>`).join('\n');

const themes = {
  dark_mode: { bg: '#121212', text: '#e8e8e3', key: '#a3e635', dim: '#4d4d49', art: '#8a8a85' },
  light_mode: { bg: '#ffffff', text: '#24292f', key: '#4d7c0f', dim: '#b8b8b3', art: '#57606a' },
};

for (const [name, color] of Object.entries(themes)) {
  // Consolas is narrower than other monospace fonts; scaling it 109% gives every
  // platform the same ~9.6px column, which is what the x positions assume.
  writeFileSync(`${name}.svg`, `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" font-family="ConsolasFallback,Consolas,monospace" width="985px" height="${height}px" font-size="16px">
<style>
@font-face {
font-family: 'ConsolasFallback';
src: local('Consolas');
size-adjust: 109%;
}
.key {fill: ${color.key};}
.dim {fill: ${color.dim};}
text, tspan {white-space: pre;}
</style>
<rect width="985px" height="${height}px" fill="${color.bg}" rx="15"/>
<text fill="${color.art}">
${lines(art, 15)}
</text>
<text fill="${color.text}">
${lines(rows, 390)}
</text>
</svg>
`);
}
