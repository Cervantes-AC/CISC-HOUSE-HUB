# Desktop API configuration

The desktop main process communicates with Laravel directly; API requests and
authentication credentials are not exposed through a general-purpose renderer
IPC method. The preload bridge currently exposes only the application version
and a fixed health-check operation.

## API URL and timeout

Set `DESKTOP_API_BASE_URL` to the Laravel server origin (or an origin already
ending in `/api/v1`). The client normalizes the URL to the existing `/api/v1`
prefix. In development, it defaults to `http://127.0.0.1:8000`; packaged
applications require the variable to be configured and do not default to a
production host.

`DESKTOP_API_TIMEOUT_MS` sets the request timeout in milliseconds. It defaults
to `10000` and accepts whole numbers from `1` through `120000`.

For example, in PowerShell before starting the desktop app:

```powershell
$env:DESKTOP_API_BASE_URL = "http://127.0.0.1:8000"
$env:DESKTOP_API_TIMEOUT_MS = "10000"
npm run dev
```

Configure these variables in the packaged application's launch environment for
production. The URL is configuration, not a credential; never put passwords or
tokens in environment values that are bundled into an application build.

## Authentication direction

The existing web client uses Sanctum's stateful cookie/CSRF flow, which is tied
to browser-origin and cookie behavior and is not assumed to work for Electron.
The backend already has Sanctum personal-access-token storage and the
`User::HasApiTokens` trait, but its current login endpoint only starts a web
session and does not issue a token. Also, protected API routes currently use the
generic `auth` middleware while the configured default guard is the web session
guard; existing token storage alone does not establish that those routes accept
bearer tokens.

If desktop sign-in is added later, keep the same user records and use Sanctum
personal access tokens. The protected routes will need a Sanctum guard (or a
dedicated token-authenticated route group) while retaining the existing
stateful web-session behavior, plus explicit administrator-role enforcement.
Keep tokens in the Electron main process, not renderer storage or IPC results.
No authentication endpoint, middleware, or database change is part of this
API-connection step.
