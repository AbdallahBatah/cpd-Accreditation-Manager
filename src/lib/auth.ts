import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { twoFactor } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { credentials, sessions, twoFactors, users, verifications } from '@/db/schema';
import { mailReady } from './mail';
import { site } from './site';

/** Enough for staff to sign in and read enquiries, even while client accounts are closed. */
export const staffReady = () => !!process.env.DATABASE_URL && (process.env.AUTH_SECRET?.length ?? 0) >= 32;
/** Client accounts also need email, and the company's decision to open them. */
export const accountsReady = () => staffReady() && site.accountsOpen && mailReady();

const DAY = 86_400;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

/**
 * The library's own web addresses (/api/auth/...) are deliberately not published.
 * Only the actions in src/actions can call it, so sign-up and every limit go through our own checks.
 */
function create() {
  return betterAuth({
    appName: 'International CPD',
    baseURL: site.url,
    secret: process.env.AUTH_SECRET,
    database: drizzleAdapter(db(), {
      provider: 'pg',
      schema: { user: users, session: sessions, account: credentials, verification: verifications, twoFactor: twoFactors },
    }),
    emailAndPassword: { enabled: true, disableSignUp: true, requireEmailVerification: true, minPasswordLength: PASSWORD_MIN, maxPasswordLength: PASSWORD_MAX },
    session: { expiresIn: 7 * DAY, updateAge: DAY },
    databaseHooks: {
      session: {
        create: {
          // A disabled person cannot start a session, whichever way they sign in.
          before: async (session) => {
            const [u] = await db().select({ disabledAt: users.disabledAt }).from(users).where(eq(users.id, session.userId));
            if (!u || u.disabledAt) return false;
          },
        },
      },
    },
    plugins: [twoFactor({ issuer: 'International CPD' }), nextCookies()],
    advanced: { cookiePrefix: 'icpd', useSecureCookies: site.url.startsWith('https://') },
    telemetry: { enabled: false },
    logger: { level: 'error' },
  });
}

let instance: ReturnType<typeof create> | undefined;
export const auth = () => (instance ??= create());
