import type { RequestHandler } from 'express';

/**
 * Origin allow list. Entries are exact origins or use a simple `*` wildcard,
 * e.g. `https://skyline-student-association-*.vercel.app` covers preview deployments.
 */
function matches(origin: string, pattern: string) {
  if (pattern === origin) return true;
  if (!pattern.includes('*')) return false;
  const rx = new RegExp('^' + pattern.split('*').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
  return rx.test(origin);
}

/**
 * The SPA used to share this origin, so no CORS was needed. Now that Vercel serves the frontend and Render serves the
 * API, browsers send preflights for the JSON + `Authorization` requests. Only configured origins are answered; the
 * API is stateless (JWT bearer, no cookies), so no credentials are exchanged.
 */
export function cors(allowed: string[]): RequestHandler {
  const patterns = allowed.map((s) => s.trim()).filter(Boolean);
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && patterns.some((p) => matches(origin, p))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    // Always finish the preflight here: an unknown origin gets no CORS headers, so the browser blocks the call.
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}
