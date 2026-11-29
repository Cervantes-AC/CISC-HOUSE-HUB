const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  module._compile(out, filename);
};

const WEB = path.join(__dirname, '../../web');
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/\r\n/g, '\n');
const css = fs.readFileSync(path.join(WEB, 'src/index.css'), 'utf8');
const root = css.slice(css.indexOf(':root {'), css.indexOf('\n}', css.indexOf(':root {'))).replace(/\/\*[\s\S]*?\*\//g, '');
const web = Object.fromEntries([...root.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1], m[2].toLowerCase()]));
const kebab = (name) => `--${name.replace(/([A-Z0-9]+)/g, '-$1').toLowerCase()}`;

const { colors, houseTheme } = require('../src/theme.ts');

test('mobile colours match the web tokens', () => {
  assert.ok(Object.keys(colors).length >= 20);
  for (const [name, value] of Object.entries(colors)) {
    assert.equal(value.toLowerCase(), web[kebab(name)], `${name} (${kebab(name)})`);
  }
});

test('text colour pairs meet WCAG AA', () => {
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const [text, ground] of [
    ['foreground', 'background'], ['mutedForeground', 'background'], ['inkSubtle', 'background'],
    ['primaryForeground', 'primary'], ['accentForeground', 'accent'], ['warning', 'warningWash'],
    ['destructive', 'card'], ['fieldInk', 'field'], ['fieldDim', 'field'],
  ]) {
    const [a, b] = [lum(colors[text]), lum(colors[ground])].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${text} on ${ground}`);
  }
});

test('brand files are unchanged', () => {
  const asset = (name) => fs.readFileSync(path.join(__dirname, '../assets/branding', name));
  const svg = fs.readFileSync(path.join(WEB, 'public/branding/cisc-logo.svg'), 'utf8');
  const embedded = Buffer.from(svg.match(/data:image\/png;base64,([A-Za-z0-9+/=\s]+)/)[1], 'base64');
  assert.ok(asset('cisc-logo.png').equals(embedded), 'logo PNG is the image embedded in the SVG');
  for (const slug of ['java', 'python', 'perl']) {
    const name = `house-${slug}-crest.webp`;
    assert.ok(asset(name).equals(fs.readFileSync(path.join(WEB, 'public/branding', name))), name);
  }
});

test('houseTheme matches API names and invents nothing', () => {
  assert.equal(houseTheme('Java').slug, 'java');
  assert.equal(houseTheme('perl house').slug, 'perl');
  assert.equal(houseTheme('Ruby'), null);
});

test("standings rules are the web's, unchanged", () => {
  const body = (file) => { const s = read(file); const from = s.indexOf('/** Shortest'); const to = s.indexOf('\n// ── Mobile only'); return s.slice(from, to === -1 ? undefined : to).trim(); };
  assert.equal(body('../src/standings.ts'), body('../../web/src/lib/standings.ts'));
});

test("houseHeadline speaks about the member's own house", () => {
  const { houseHeadline } = require('../src/standings.ts');
  const rows = (...totals) => totals.map((total_points, i) => ({ rank: 1, house_id: i + 1, name: ['Java', 'Python', 'Perl'][i], total_points }));
  assert.deepEqual(houseHeadline(rows(195, 195, 170), 2), { title: 'Your house is tied for first', detail: 'Level with Java, 25 ahead of Perl.' });
  assert.deepEqual(houseHeadline(rows(195, 185, 170), 1), { title: 'Your house leads', detail: '10 ahead of Python.' });
  assert.deepEqual(houseHeadline(rows(195, 195, 170), 3), { title: 'Your house is third', detail: '25 behind Java and Python.' });
  assert.deepEqual(houseHeadline(rows(5, 5, 5), 1), { title: 'All three houses are tied', detail: '5 points each.' });
  assert.equal(houseHeadline(rows(0, 0, 0), 1).title, 'No points awarded yet');
  assert.equal(houseHeadline(rows(9, 1, 1), 99), null);
});

test('the banner score shrinks to stay on one line with large text', () => {
  const score = read('../src/components/ui.tsx').split('\n').find((line) => line.includes('style={styles.standardPoints}'));
  assert.match(score, /numberOfLines=\{1\}/);
  assert.match(score, /adjustsFontSizeToFit/);
});

test('the event date block uses the Manila date, not the UTC one', () => {
  const { formatDayParts } = require('../src/format.ts');
  assert.deepEqual(formatDayParts('2026-11-05T17:00:00Z'), { day: '6', month: 'Nov' });
  assert.equal(formatDayParts(null), null);
});
