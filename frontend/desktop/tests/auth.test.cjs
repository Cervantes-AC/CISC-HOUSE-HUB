require("./register-typescript.cjs");

const assert = require("node:assert/strict");
const { mkdtemp, readFile, readdir, rm } = require("node:fs/promises");
const { createCipheriv, createDecipheriv, randomBytes } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { createServer } = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { JSDOM } = require("jsdom");

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.MouseEvent = dom.window.MouseEvent;
global.Event = dom.window.Event;
global.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(global, "navigator", {
  configurable: true,
  value: dom.window.navigator,
});

const { cleanup, fireEvent, render, screen } = require("@testing-library/react");
const {
  ApiClient,
  ApiHttpError,
  ApiNetworkError,
} = require("../src/main/api/ApiClient.ts");
const { DesktopAuthService } = require("../src/main/auth/DesktopAuthService.ts");
const { EncryptedTokenStore } = require("../src/main/auth/EncryptedTokenStore.ts");
const { validateLoginFields } = require("../src/renderer/src/pages/LoginPage.tsx");

const token = `${randomBytes(4).toString("hex")}|${randomBytes(32).toString("hex")}`;
const unexpectedRendererToken = randomBytes(32).toString("hex");
const user = {
  id: 7,
  full_name: "Administrator",
  email: "admin@example.com",
  role: "admin",
  is_active: true,
};
const permissions = [
  "students.view",
  "students.create",
  "students.update",
  "students.delete",
  "houses.view",
  "houses.create",
  "houses.update",
  "houses.delete",
  "assignments.view",
  "assignments.create",
  "users.view",
  "users.manage",
  "events.view",
  "events.manage",
  "attendance.view",
  "attendance.manage",
  "points.view",
  "points.manage",
  "reports.view",
  "announcements.view",
  "announcements.manage",
  "audit_logs.view",
];

class TestSafeStorage {
  constructor(available = true) {
    this.available = available;
    this.key = Buffer.alloc(32, 0x5a);
  }

  isEncryptionAvailable() {
    return this.available;
  }

  isAsyncEncryptionAvailable() {
    return Promise.resolve(this.available);
  }

  encryptString(value) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(value, "utf8"),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
  }

  decryptString(value) {
    const iv = value.subarray(0, 12);
    const authTag = value.subarray(12, 28);
    const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([
      decipher.update(value.subarray(28)),
      decipher.final(),
    ]).toString("utf8");
  }

  encryptStringAsync(value) {
    return Promise.resolve(this.encryptString(value));
  }

  async decryptStringAsync(value) {
    return { result: this.decryptString(value), shouldReEncrypt: false };
  }
}

class MemoryTokenStore {
  constructor({ available = true, token: storedToken = null, saveError } = {}) {
    this.available = available;
    this.token = storedToken;
    this.saveError = saveError;
    this.clearCount = 0;
  }

  isEncryptionAvailable() {
    return this.available;
  }

  async load() {
    return this.available ? this.token : null;
  }

  async save(value) {
    if (this.saveError) throw this.saveError;
    this.token = value;
  }

  async clear() {
    this.clearCount += 1;
    this.token = null;
  }
}

function makeApi({ loginResponse, currentUserResponse, failures = {} } = {}) {
  const calls = [];
  return {
    calls,
    setAuthenticationHandlers(getToken, onUnauthorized) {
      this.getToken = getToken;
      this.onUnauthorized = onUnauthorized;
    },
    async postPublic(url, body) {
      return this.post(url, body);
    },
    async post(url, body) {
      calls.push({ method: "POST", url, body });
      if (failures[url]) throw failures[url];
      return loginResponse ?? {
        data: { token, user, permissions },
      };
    },
    async getAuthenticated(url, bearerToken) {
      calls.push({ method: "GET", url, bearerToken });
      if (failures[url]) throw failures[url];
      return currentUserResponse ?? {
        data: { ...user, permissions },
      };
    },
    async postAuthenticated(url, bearerToken) {
      calls.push({ method: "POST_AUTH", url, bearerToken });
      if (failures[url]) throw failures[url];
    },
  };
}

test("encrypted token storage persists encrypted bytes atomically and clears the file", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "house-hub-auth-"));
  const filePath = path.join(directory, "desktop-auth-token");
  const store = new EncryptedTokenStore(filePath, new TestSafeStorage());

  try {
    await store.save(token);
    const encryptedFile = await readFile(filePath);
    assert.ok(!encryptedFile.toString().includes(token));
    assert.equal(await store.load(), token);
    assert.deepEqual(await readdir(directory), ["desktop-auth-token"]);
    const replacementToken = randomBytes(32).toString("hex");
    await store.save(replacementToken);
    assert.equal(await store.load(), replacementToken);
    await store.clear();
    assert.equal(await store.load(), null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("secure storage unavailable never writes a plaintext token", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "house-hub-no-safe-storage-"));
  const filePath = path.join(directory, "desktop-auth-token");
  const store = new EncryptedTokenStore(
    filePath,
    new TestSafeStorage(false),
  );

  try {
    await assert.rejects(store.save(token), /Secure storage is unavailable/);
    assert.equal(await store.load(), null);
    assert.deepEqual(await readdir(directory), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("login and session restoration never return the token to the renderer", async () => {
  const api = makeApi({
    loginResponse: {
      data: {
        token,
        user: {
          ...user,
          token: unexpectedRendererToken,
          password_hash: "hidden",
        },
        permissions,
      },
    },
    currentUserResponse: {
      data: {
        ...user,
        token: unexpectedRendererToken,
        password_hash: "hidden",
        permissions,
      },
    },
  });
  const store = new MemoryTokenStore();
  const auth = new DesktopAuthService(api, store);

  const login = await auth.login(user.email, "secret-password");
  assert.deepEqual(login, {
    status: "authenticated",
    user,
    permissions,
    persistence: "secure",
  });
  assert.equal(JSON.stringify(login).includes(token), false);
  assert.equal(JSON.stringify(login).includes(unexpectedRendererToken), false);
  assert.equal(JSON.stringify(login).includes("password_hash"), false);
  assert.equal(store.token, token);

  const restored = await auth.getCurrentUser();
  assert.deepEqual(restored, {
    status: "authenticated",
    user,
    permissions,
    persistence: "secure",
  });
  assert.equal(api.calls.at(-1).bearerToken, token);
  assert.equal(JSON.stringify(restored).includes(token), false);
});

test("API client attaches bearer authorization only to authenticated calls", async () => {
  const server = createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify({ authorization: request.headers.authorization ?? null }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const client = new ApiClient({
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    timeoutMs: 2000,
  });
  let token = null;
  client.setAuthenticationHandlers(() => token, async () => {
    token = null;
  });

  try {
    assert.deepEqual(await client.get("/health"), { authorization: null });
    token = null;
    assert.deepEqual(await client.getPublic("/health"), { authorization: null });
    token = "current-session-token";
    assert.deepEqual(await client.get("/health"), {
      authorization: "Bearer current-session-token",
    });
    assert.deepEqual(await client.getAuthenticated("/desktop/auth/me", token), {
      authorization: "Bearer current-session-token",
    });
    assert.deepEqual(await client.post("/desktop/auth/login", {}), {
      authorization: "Bearer current-session-token",
    });
    assert.deepEqual(await client.postPublic("/desktop/auth/login", {}), {
      authorization: null,
    });
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("login uses memory-only authentication when safe storage is unavailable", async () => {
  const store = new MemoryTokenStore({
    available: false,
    token: "old-encrypted-token",
  });
  const auth = new DesktopAuthService(makeApi(), store);

  const result = await auth.login(user.email, "secret-password");
  assert.equal(result.status, "authenticated");
  assert.equal(result.persistence, "memory-only");
  assert.match(result.message, /sign in again after closing/);
  assert.equal(store.clearCount, 1);
  assert.equal(store.token, null);
  assert.equal(JSON.stringify(result).includes(token), false);
});

test("login maps 401, 403, 422, 429, server, and network failures safely", async (t) => {
  const failures = [
    [401, "Email or password is incorrect."],
    [403, "This account does not have administrator access."],
    [400, "Check the email and password fields."],
    [422, "Check the email and password fields."],
    [429, "Too many sign-in attempts."],
    [500, "temporarily unavailable."],
  ];

  for (const [status, message] of failures) {
    await t.test(`HTTP ${status}`, async () => {
      const error = new ApiHttpError(
        status,
        "server message",
        status === 400 || status === 422 ? { email: ["Invalid email"], role: ["hidden"] } : undefined,
      );
      const auth = new DesktopAuthService(
        makeApi({ failures: { "/desktop/auth/login": error } }),
        new MemoryTokenStore(),
      );
      const result = await auth.login(user.email, "secret-password");
      assert.equal(result.status, "error");
      assert.match(result.message, new RegExp(message, "i"));
      assert.equal(JSON.stringify(result).includes(token), false);
      if (status === 400 || status === 422) {
        assert.deepEqual(result.errors, { email: "Invalid email" });
      }
    });
  }

  const networkAuth = new DesktopAuthService(
    makeApi({ failures: { "/desktop/auth/login": new ApiNetworkError() } }),
    new MemoryTokenStore(),
  );
  assert.match(
    (await networkAuth.login(user.email, "secret-password")).message,
    /Cannot reach the API/,
  );
});

test("restoring a revoked token clears local authentication state", async () => {
  const store = new MemoryTokenStore({ token });
  const api = makeApi({
    failures: { "/desktop/auth/me": new ApiHttpError(401, "Unauthenticated.") },
  });
  const auth = new DesktopAuthService(api, store);

  const status = await auth.getCurrentUser();
  assert.equal(status.status, "unauthenticated");
  assert.match(status.message, /expired/);
  assert.equal(store.token, null);
});

test("401 from an authenticated API request clears active and stored auth", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "house-hub-unauthorized-"));
  const store = new EncryptedTokenStore(
    path.join(directory, "desktop-auth-token"),
    new TestSafeStorage(),
  );
  const server = createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.url === "/api/v1/desktop/auth/login") {
      response.end(JSON.stringify({
        data: { token, user, permissions },
      }));
      return;
    }

    response.writeHead(401);
    response.end(JSON.stringify({ message: "Unauthenticated." }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const api = new ApiClient({
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    timeoutMs: 2000,
  });
  let expiredSignals = 0;
  const auth = new DesktopAuthService(api, store, () => {
    expiredSignals += 1;
  });
  try {
    const login = await auth.login(user.email, "secret-password");
    assert.equal(login.status, "authenticated");
    await assert.rejects(api.get("/students"), (error) => error.status === 401);
    assert.equal(await store.load(), null);
    assert.equal(expiredSignals, 1);
    assert.equal(
      await auth.getCurrentUser().then((status) => status.status),
      "unauthenticated",
    );
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await rm(directory, { recursive: true, force: true });
  }
});

test("restoring a token after admin access is revoked revokes and clears it", async () => {
  const store = new MemoryTokenStore({ token });
  const api = makeApi({
    failures: { "/desktop/auth/me": new ApiHttpError(403, "Forbidden.") },
  });
  const auth = new DesktopAuthService(api, store);

  const status = await auth.getCurrentUser();
  assert.equal(status.status, "unauthenticated");
  assert.equal(store.token, null);
  assert.ok(api.calls.some((call) => call.url === "/desktop/auth/logout"));
});

test("logout revokes the active token and removes local data", async () => {
  const store = new MemoryTokenStore({ token });
  const api = makeApi();
  const auth = new DesktopAuthService(api, store);

  const status = await auth.logout();
  assert.equal(status.status, "unauthenticated");
  assert.equal(store.token, null);
  assert.deepEqual(api.calls[0], {
    method: "POST_AUTH",
    url: "/desktop/auth/logout",
    bearerToken: token,
  });
  assert.equal(JSON.stringify(status).includes(token), false);
});

test("secure persistence failure revokes the just-issued token and does not authenticate", async () => {
  const api = makeApi();
  const store = new MemoryTokenStore({ saveError: new Error("disk unavailable") });
  const auth = new DesktopAuthService(api, store);

  const result = await auth.login(user.email, "secret-password");
  assert.deepEqual(result, {
    status: "error",
    message: "The secure sign-in could not be saved on this device.",
  });
  assert.equal(api.calls[1].method, "POST_AUTH");
  assert.equal(api.calls[1].url, "/desktop/auth/logout");
  assert.equal(api.calls[1].bearerToken, token);
  assert.equal(JSON.stringify(result).includes(token), false);
});

test("login form validates email and password without submitting invalid credentials", () => {
  assert.deepEqual(validateLoginFields({ email: "", password: "" }), {
    email: "Enter your administrator email.",
    password: "Enter your password.",
  });
  assert.deepEqual(validateLoginFields({
    email: "admin@example.com",
    password: "secret-password",
  }), {});
});

test("login form shows a loading state and server error while authentication is pending", async (t) => {
  const { LoginPage } = require("../src/renderer/src/pages/LoginPage.tsx");
  let resolveLogin;
  const onLogin = () =>
    new Promise((resolve) => {
      resolveLogin = resolve;
    });

  render(
    require("react").createElement(LoginPage, {
      apiStatus: { status: "connected", checkedAt: new Date().toISOString() },
      onLogin,
    }),
  );
  t.after(() => cleanup());

  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "admin@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "secret-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  const submitButton = screen.getByRole("button", { name: /Signing in/ });
  assert.equal(submitButton.disabled, true);

  await require("react").act(async () => {
    resolveLogin({
      status: "error",
      message: "Email or password is incorrect.",
    });
  });
  const alert = await screen.findByRole("alert");
  assert.equal(alert.textContent, "Email or password is incorrect.");
  assert.equal(screen.getByRole("button", { name: "Sign in" }).disabled, false);
  assert.equal(screen.getByLabelText("Password").value, "");
});

test("authenticated welcome screen exposes logout without a token", async (t) => {
  const { WelcomePage } = require("../src/renderer/src/pages/WelcomePage.tsx");
  let logoutCalled = false;
  render(
    require("react").createElement(WelcomePage, {
      user,
      permissions,
      apiStatus: { status: "connected", checkedAt: new Date().toISOString() },
      onLogout: () => {
        logoutCalled = true;
      },
    }),
  );
  t.after(() => cleanup());

  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  assert.equal(logoutCalled, true);
  assert.equal(document.body.textContent.includes(token), false);
});

test("authenticated navigation renders only sections present in server permissions", async (t) => {
  const { WelcomePage } = require("../src/renderer/src/pages/WelcomePage.tsx");
  render(
    require("react").createElement(WelcomePage, {
      user,
      permissions: ["students.view", "reports.view"],
      apiStatus: { status: "connected", checkedAt: new Date().toISOString() },
      onLogout: () => {},
    }),
  );
  t.after(() => cleanup());

  const navigation = screen.getByRole("navigation", {
    name: "Administrator sections",
  });
  assert.deepEqual(
    [...navigation.querySelectorAll("li")].map((item) => item.textContent),
    ["Dashboard", "Notifications", "Students", "Reports", "Analytics", "Profile"],
  );
});

test("preload exposes fixed operations without exposing the administrator auth token", () => {
  const preload = readFileSync(
    path.join(__dirname, "../src/preload/index.ts"),
    "utf8",
  );
  assert.match(preload, /login:/);
  assert.match(preload, /getAuthStatus:/);
  assert.match(preload, /logout:/);
  assert.match(preload, /onAuthExpired:/);
  assert.doesNotMatch(preload, /getAuthToken|accessToken|authToken|desktop-auth-token/i);
  assert.doesNotMatch(preload, /fetch|XMLHttpRequest|net\.request/);
});
