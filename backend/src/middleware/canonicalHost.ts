import type { RequestHandler } from 'express';

/**
 * Paths that answer on any hostname: health checks, and every `/api/*` request.
 *
 * Since the frontend moved to Vercel, `APP_URL` is the Vercel origin while this API lives on `*.onrender.com`.
 * API calls must never be 301'd to the frontend: browsers follow the redirect, lose the JSON POST body, and the
 * `/api` path 404s on Vercel. Webhooks also have to answer on whatever host the provider was configured with.
 */
const PASS = [/^\/health$/, /^\/api\//];

/**
 * After a domain change, send every other request on an old hostname (e.g. the previous *.up.railway.app name) to
 * the same path on `appUrl` with a 301. `trust proxy` is on, so `req.hostname` is the host the visitor used.
 */
export function canonicalHost(appUrl: string): RequestHandler {
  const target = new URL(appUrl);
  return (req, res, next) => {
    if (req.hostname === target.hostname || PASS.some((p) => p.test(req.path))) return next();
    res.redirect(301, `${target.origin}${req.originalUrl}`);
  };
}
