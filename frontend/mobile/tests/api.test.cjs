// node --test; transpiles src/api.ts with the installed TypeScript compiler.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test, afterEach } = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  module._compile(out, filename);
};

const { api, ApiError } = require('../src/api.ts');
const { explainFailure } = require('../src/checkin.ts');

const FULL = '{"data":[{"id":1}],"meta":{"total":1}}';
const CUT = FULL.slice(0, -1); // seen on the emulator: the final } is missing

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

/** Replies with each body in turn, repeating the last. Returns the call counter. */
function serve(status, ...bodies) {
  const calls = { count: 0 };
  global.fetch = async () => {
    const body = bodies[Math.min(calls.count++, bodies.length - 1)];
    return new Response(status === 204 ? null : body, { status });
  };
  return calls;
}

test('retries a read whose response arrives cut off', async () => {
  const calls = serve(200, CUT, FULL);
  assert.deepEqual(await api('/events'), [{ id: 1 }]);
  assert.equal(calls.count, 2);
});

test('gives up after three cut-off reads with a clear error', async () => {
  const calls = serve(200, CUT);
  await assert.rejects(api('/events'), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 200);
    assert.match(error.message, /incomplete/i);
    return true;
  });
  assert.equal(calls.count, 3);
});

test('treats an empty success body as incomplete', async () => {
  serve(200, '');
  await assert.rejects(api('/events'), /incomplete/i);
});

test('never repeats a write, which the server may already have saved', async () => {
  const calls = serve(201, CUT);
  await assert.rejects(api('/attendance/verify', { method: 'POST', body: {} }), ApiError);
  assert.equal(calls.count, 1);
});

test('does not claim a check-in failed when only its reply was cut off', async () => {
  serve(201, CUT);
  const error = await api('/attendance/verify', { method: 'POST', body: {} }).catch((e) => e);
  assert.equal(explainFailure(error).title, 'Check-in not confirmed');
});

test('still accepts a reply with no content', async () => {
  serve(204, '');
  assert.equal(await api('/auth/token', { method: 'DELETE' }), null);
});

test('does not retry an error reply', async () => {
  const calls = serve(500, 'oops');
  await assert.rejects(api('/events'), /Request failed \(500\)/);
  assert.equal(calls.count, 1);
});

test('a badly formed code (400) reads as an unrecognised code', () => {
  const error = new ApiError(400, 'The token field format is invalid.');
  assert.equal(explainFailure(error).title, 'Code not recognised');
});
