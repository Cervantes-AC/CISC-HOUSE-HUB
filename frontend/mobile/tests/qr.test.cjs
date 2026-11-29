// node --test; transpiles src/qr.ts with the installed TypeScript compiler.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  module._compile(out, filename);
};

const { parseCheckinQr, formatCheckinQr, parseShortCode } = require('../src/qr.ts');
const code = { eventId: 42, token: 'abcd1234ef567890' };

test('reads the QR an officer phone shows', () => {
  assert.deepEqual(parseCheckinQr(formatCheckinQr(42, code.token)), code);
});

test('reads the deep link the web venue QR encodes', () => {
  // Must match QrDialog in frontend/web/src/pages/EventsPage.tsx.
  assert.deepEqual(
    parseCheckinQr(`https://hub.example.edu/check-in?event=42&token=${code.token}`),
    code,
  );
  assert.deepEqual(parseCheckinQr(`http://192.168.1.5:5173/check-in?event=42&token=${code.token}`), code);
});

test('rejects unrelated and malformed codes', () => {
  for (const value of [
    'https://example.com/',
    'https://example.com/check-in?event=42',
    'https://example.com/check-in?event=abc&token=abcd1234ef567890',
    'https://example.com/check-in?event=42&token=zzzz',
    'https://example.com/other?event=42&token=abcd1234ef567890',
    'javascript:alert(1)//check-in?event=42&token=abcd1234ef567890',
    'chub:v2:42:abcd1234ef567890',
  ]) {
    assert.equal(parseCheckinQr(value), null, value);
  }
});

test('reads a typed six-digit code', () => {
  assert.equal(parseShortCode('483 920'), '483920');
  assert.equal(parseShortCode('48392'), null);
});
