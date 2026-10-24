/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Laravel API, e.g. "" (same origin via dev proxy) or "http://127.0.0.1:8000". */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
