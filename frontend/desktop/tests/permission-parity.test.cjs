require("./register-typescript.cjs");

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { DesktopAuthService } = require("../src/main/auth/DesktopAuthService.ts");

const enumSource = fs.readFileSync(
  path.join(__dirname, "../../../backend/app/Enums/DesktopPermission.php"),
  "utf8",
);
const backendPermissions = [...enumSource.matchAll(/case \w+ = '([^']+)';/g)].map((m) => m[1]);

test("sign-in accepts the full permission set the backend grants administrators", async () => {
  const api = {
    setAuthenticationHandlers() {},
    postPublic: async () => ({
      data: {
        token: "t",
        user: { id: 1, full_name: "A", email: "a@x.test", role: "admin", is_active: true },
        permissions: backendPermissions,
      },
    }),
    postAuthenticated: async () => undefined,
  };
  const store = { isEncryptionAvailable: async () => true, save: async () => {}, clear: async () => {} };

  const result = await new DesktopAuthService(api, store).login("a@x.test", "password");

  assert.ok(backendPermissions.length > 0);
  assert.equal(result.status, "authenticated", result.message);
  assert.deepEqual(result.permissions, backendPermissions);
});
