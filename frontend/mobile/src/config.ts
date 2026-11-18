// Address of the Laravel API, e.g. http://192.168.1.10:8000 (set in .env).
const raw = process.env.EXPO_PUBLIC_API_URL ?? '';

export const API_URL = raw.replace(/\/+$/, '');
export const API_CONFIGURED = API_URL.length > 0;