import 'dotenv/config';
import { z } from 'zod';

const validTimeZone = (tz: string) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().optional(),
  // Secrets have dev-only fallbacks below; production must set them explicitly (a known default lets anyone forge tokens).
  JWT_SECRET: z.string().min(16).optional(),
  QR_SECRET: z.string().min(8).optional(),
  PAYMENT_PROVIDER: z.enum(['razorpay', 'stripe']).default('razorpay'),
  PAYMENT_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  EMAIL_FROM: z.string().default('ssa@example.com'),
  RESEND_API_KEY: z.string().optional(),
  CLOUDINARY_URL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
  PENDING_HOLD_MINUTES: z.coerce.number().default(15),
  MEMBERSHIP_YEAR_END: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'MM-DD').default('06-30'), // academic year end
  // The club's calendar: "today" for membership expiry/reminders and the cron schedules.
  APP_TIMEZONE: z.string().refine(validTimeZone, 'Unknown IANA time zone').default('Asia/Kolkata'),
  // Demo checkout: POST /api/payments/demo-confirm/:id marks a payment paid. Ignored while Razorpay keys are set.
  DEMO_PAYMENTS: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  // The site's public origin, e.g. https://skyline-student-association.up.railway.app. Every absolute link the API
  // writes (emails) is built from it, and production 301s any other hostname to it. Required in production.
  APP_URL: z.preprocess((v) => (v === '' ? undefined : v), z.string().url().refine((u) => !u.endsWith('/'), 'APP_URL must not end with a slash')
    .refine((u) => /^https?:\/\/[^/]+$/.test(u), 'APP_URL is an origin only (no path)').optional()),
  // Comma-separated browser origins allowed to call the API when the SPA is served from another host (Vercel).
  // `*` is supported inside an entry, e.g. https://skyline-student-association-*.vercel.app for preview deploys.
  // Unset: APP_URL (plus the Vite dev servers outside production).
  CORS_ORIGINS: z.preprocess((v) => (v === '' ? undefined : v), z.string().optional()),
});

const parsed = schema.parse(process.env);
const prod = parsed.NODE_ENV === 'production';

if (prod) {
  const missing = (['JWT_SECRET', 'QR_SECRET', 'APP_URL'] as const).filter((k) => !parsed[k]);
  if (missing.length) throw new Error(`Missing required setting(s) in production: ${missing.join(', ')}`);
  if (parsed.JWT_SECRET === parsed.QR_SECRET) throw new Error('QR_SECRET must differ from JWT_SECRET');
}

export const env = {
  ...parsed,
  JWT_SECRET: parsed.JWT_SECRET ?? 'dev-only-secret-change-me-please',
  QR_SECRET: parsed.QR_SECRET ?? 'dev-only-qr-secret',
  // Empty in production until Razorpay is configured: every webhook is then rejected instead of trusting a public default.
  PAYMENT_WEBHOOK_SECRET: parsed.PAYMENT_WEBHOOK_SECRET ?? (prod ? '' : 'whsec_test'),
  APP_URL: parsed.APP_URL ?? `http://localhost:${parsed.PORT}`,
};
/** Absolute URL on the site for `path` (which starts with "/"), e.g. appUrl('/tickets/12'). */
export const appUrl = (path = '/') => `${env.APP_URL}${path}`;
/** Browser origins the API answers for. Explicit CORS_ORIGINS wins; otherwise APP_URL (+ Vite dev servers). */
export const allowedOrigins = (() => {
  const configured = (parsed.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (configured.length) return configured;
  const site = parsed.APP_URL ?? `http://localhost:${parsed.PORT}`;
  return prod ? [site] : [site, 'http://localhost:5173', 'http://localhost:4173'];
})();
export const isProd = prod;
/** Demo payments only stand in for a missing gateway: with Razorpay keys configured, money must go through Razorpay. */
export const demoPaymentsEnabled = () => env.DEMO_PAYMENTS && !(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
export const isTest = env.NODE_ENV === 'test';
