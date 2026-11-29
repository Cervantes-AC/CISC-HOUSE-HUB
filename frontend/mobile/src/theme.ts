// House Standards. Colours are copied from the web tokens in frontend/web/src/index.css;
// tests/design.test.cjs keeps them identical. This file has no imports.
export const colors = {
  background: '#eef1ed',
  foreground: '#111a14',
  card: '#ffffff',
  primary: '#1b6b3a',
  primaryForeground: '#ffffff',
  mutedForeground: '#4d5b51',
  accent: '#e1ece3',
  accentForeground: '#14432a',
  destructive: '#b3261e',
  warning: '#7a5000',
  warningWash: '#fdf3d9',
  warningLine: '#ecd698',
  border: '#d5ddd4',
  input: '#bcc8bd',
  surface2: '#f6f8f5',
  surface3: '#e8ede7',
  lineStrong: '#bcc8bd',
  inkSubtle: '#5b695f',
  field: '#0e2a1c',
  field2: '#163c29',
  fieldInk: '#e9f1ea',
  fieldDim: '#9fb7a7',
  ciscGreen: '#1b6b3a',
  ciscYellow: '#f5b800',
};

export const radius = { control: 6, panel: 10, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

/** One family name per weight file; use these instead of fontWeight. */
export const fonts = {
  text: 'SourceSans3_400Regular',
  semibold: 'SourceSans3_600SemiBold',
  bold: 'SourceSans3_700Bold',
  display: 'BricolageGrotesque_600SemiBold',
  displayBold: 'BricolageGrotesque_700Bold',
};

const HOUSE_THEMES = {
  java: { slug: 'java' as const, cloth: '#4c2a72', trim: '#c9a13b' },
  python: { slug: 'python' as const, cloth: '#2e2a17', trim: '#b8912f' },
  perl: { slug: 'perl' as const, cloth: '#6b1220', trim: '#d4a72c' },
};

/** Match an API house name ("Java", "Java House") to its brand, as on web. */
export function houseTheme(name: string) {
  const key = name.trim().toLowerCase().replace(/\s+house$/, '');
  return key === 'java' || key === 'python' || key === 'perl' ? HOUSE_THEMES[key] : null;
}
