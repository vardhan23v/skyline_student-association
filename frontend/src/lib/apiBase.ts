/**
 * Where the API lives.
 *
 * Split deployment (Vercel frontend + Render backend): set `VITE_API_BASE_URL` at build time to the backend
 * origin, e.g. `https://ssa-api.onrender.com` or `https://ssa-api.onrender.com/api`.
 *
 * Empty (local dev through Vite's proxy, or a build served by Express): calls stay relative, so `/api/...` hits
 * the same origin and nothing changes for the existing single-service setup.
 *
 * Only public configuration belongs here: anything prefixed `VITE_` is inlined into the browser bundle.
 */
const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const base = configured ? (/\/api$/.test(configured) ? configured : `${configured}/api`) : '/api';

/** Absolute URL for an API path that starts with `/`, e.g. apiUrl('/events') → https://api.example.com/api/events. */
export const apiUrl = (path: string) => `${base}${path}`;
