import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { canonicalHost } from '../src/middleware/canonicalHost';
import { cors } from '../src/middleware/cors';
import { appUrl, env } from '../src/config/env';
import { siteLink } from '../src/lib/email';

/** The production app behind `canonicalHost`: what Railway serves on the old and the new hostname. */
function prodApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(canonicalHost('https://skyline-student-association.up.railway.app'));
  app.get('/health', (_req, res) => res.send('ok'));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.post('/api/webhooks/payment', (_req, res) => res.json({ received: true }));
  app.get('*', (_req, res) => res.send('page'));
  return app;
}

describe('domain switch (APP_URL)', () => {
  it('301s the old hostname to the same path and query on APP_URL', async () => {
    const r = await request(prodApp()).get('/events/12?action=register').set('Host', 'web-production-2ba70.up.railway.app');
    expect(r.status).toBe(301);
    expect(r.headers.location).toBe('https://skyline-student-association.up.railway.app/events/12?action=register');
  });

  it('serves the APP_URL hostname normally', async () => {
    const r = await request(prodApp()).get('/events').set('Host', 'skyline-student-association.up.railway.app');
    expect(r.status).toBe(200);
  });

  it('keeps health checks and payment webhooks working on the old hostname', async () => {
    const app = prodApp();
    expect((await request(app).get('/health').set('Host', 'web-production-2ba70.up.railway.app')).status).toBe(200);
    expect((await request(app).get('/api/health').set('Host', 'web-production-2ba70.up.railway.app')).status).toBe(200);
    expect((await request(app).post('/api/webhooks/payment').set('Host', 'web-production-2ba70.up.railway.app')).status).toBe(200);
  });

  it('builds email links from APP_URL', () => {
    expect(appUrl('/tickets/7')).toBe(`${env.APP_URL}/tickets/7`);
    expect(siteLink('/me', 'Renew')).toContain(`href="${env.APP_URL}/me"`);
  });

  it('never 301s /api requests: the API now lives on its own hostname', async () => {
    const r = await request(prodApp()).get('/api/events').set('Host', 'skyline-api.onrender.com');
    expect(r.status).toBe(200);
    expect(r.headers.location).toBeUndefined();
  });
});

describe('CORS for the split deployment', () => {
  const allowed = ['https://skyline-student-association.vercel.app', 'https://skyline-student-association-*.vercel.app'];
  function app() {
    const a = express();
    a.use(cors(allowed));
    a.get('/api/health', (_req, res) => res.json({ ok: true }));
    a.post('/api/orders', (_req, res) => res.json({ ok: true }));
    return a;
  }

  it('answers a preflight from the Vercel origin with the allow headers', async () => {
    const r = await request(app()).options('/api/orders').set('Origin', allowed[0])
      .set('Access-Control-Request-Method', 'POST').set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(r.status).toBe(204);
    expect(r.headers['access-control-allow-origin']).toBe(allowed[0]);
    expect(r.headers['access-control-allow-headers']).toBe('Authorization, Content-Type');
  });

  it('allows preview deployments through the wildcard entry', async () => {
    const preview = 'https://skyline-student-association-abc123-vardhan23vs-projects.vercel.app';
    const r = await request(app()).get('/api/health').set('Origin', preview);
    expect(r.headers['access-control-allow-origin']).toBe(preview);
  });

  it('does not grant CORS to an unknown origin', async () => {
    const r = await request(app()).get('/api/health').set('Origin', 'https://evil.example');
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
  });
});
