# Desktop API configuration

The desktop main process communicates with Laravel directly. The preload
bridge exposes only fixed operations for version, health, administrator login,
session status, and logout; it does not expose arbitrary requests or tokens.

## API URL and timeout

Set `DESKTOP_API_BASE_URL` to the Laravel server origin (or an origin already
ending in `/api/v1`). The client normalizes the URL to the existing `/api/v1`
prefix. In development, it defaults to `http://127.0.0.1:8000`.

To give an installer a fixed server, set the variable while building it:

```powershell
$env:DESKTOP_API_BASE_URL = "https://hub.example.edu"
npm run dist
```

Installed copies then need no setup. The same variable set on a computer
overrides the built-in address. A build made without it has no default, and each
computer must set the variable.

A packaged build accepts `http` only for an API on the same computer. Any other
address must use `https`.

`DESKTOP_API_TIMEOUT_MS` sets the request timeout in milliseconds. It defaults
to `10000` and accepts whole numbers from `1` through `120000`.

For example, in PowerShell before starting the desktop app:

```powershell
$env:DESKTOP_API_BASE_URL = "http://127.0.0.1:8000"
$env:DESKTOP_API_TIMEOUT_MS = "10000"
npm run dev
```

The URL is configuration, not a credential; never put passwords or
tokens in environment values that are bundled into an application build.

## Administrator authentication

The desktop client uses the dedicated Sanctum personal-access-token endpoints:

- `POST /api/v1/desktop/auth/login`
- `GET /api/v1/desktop/auth/me`
- `POST /api/v1/desktop/auth/logout`

Only active administrator accounts can obtain or restore desktop access. Tokens
are limited to the `desktop-admin` ability and expire after 30 days. The browser
SPA's session/cookie login remains separate.

The backend's existing authorization system is role- and policy-based; this
repository has no separate Permission model or permission tables. Desktop
capabilities are defined once in the backend `DesktopPermission` enum and are
derived from the existing admin role. The authenticated user response carries
that permission list; the renderer filters its authorized-section list from
the server result. Each existing student, house, assignment, and user API route
checks the matching Sanctum ability for desktop tokens, in addition to the
controller's existing Laravel policy/FormRequest authorization.

Electron's main process encrypts the token with `safeStorage` and stores only
encrypted bytes in `app.getPath("userData")`. If OS-backed encryption is
unavailable, login works for the current process only and the token is not
persisted. If secure persistence fails, the client attempts to revoke the new
token and does not complete login. The renderer receives only safe user fields
and authentication status; it never receives the token.
