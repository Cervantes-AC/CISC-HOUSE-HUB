require("./register-typescript.cjs");

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { resolveApiConfig } = require("../src/main/api/apiConfig.ts");

const BUILT_IN = "https://hub.example.edu";

test("an installed app uses the address built into the installer", () => {
  assert.equal(resolveApiConfig(true, {}, BUILT_IN).baseUrl, "https://hub.example.edu/api/v1");
});

test("the environment variable overrides the built-in address", () => {
  const config = resolveApiConfig(true, { DESKTOP_API_BASE_URL: "https://other.example.edu" }, BUILT_IN);
  assert.equal(config.baseUrl, "https://other.example.edu/api/v1");
});

test("a built-in address obeys the same https rule", () => {
  assert.throws(() => resolveApiConfig(true, {}, "http://hub.example.edu"), /https/i);
});

test("without any address an installed app still says what to set, and development uses localhost", () => {
  assert.throws(() => resolveApiConfig(true, {}, ""), /DESKTOP_API_BASE_URL/);
  assert.equal(resolveApiConfig(false, {}, "").baseUrl, "http://127.0.0.1:8000/api/v1");
});

test("a development run ignores a built-in address", () => {
  assert.equal(resolveApiConfig(false, {}, BUILT_IN).baseUrl, "http://127.0.0.1:8000/api/v1");
});
