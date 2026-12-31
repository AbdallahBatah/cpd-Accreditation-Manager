// Makes a staff account without needing email, or lets someone back in who has lost their phone and backup codes.
// Use: npm run staff:invite -- name@example.com "Full Name" system
// Roles: system, administration, sales, finance
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';

const [email, name, role] = [process.argv[2]?.trim().toLowerCase(), process.argv[3]?.trim(), process.argv[4]?.trim()];
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set.'); process.exit(1); }
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !name || !['system', 'administration', 'sales', 'finance'].includes(role)) { console.error('Use: npm run staff:invite -- name@example.com "Full Name" system\nRoles: system, administration, sales, finance'); process.exit(1); }

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query('begin');
  const found = (await db.query('select id, kind from app_users where email = $1', [email])).rows[0];
  if (found && found.kind !== 'staff') throw new Error('This address already belongs to a client. Use a different address.');
  const id = found?.id ?? randomUUID();
  if (!found) {
    await db.query("insert into app_users (id, name, email, kind) values ($1, $2, $3, 'staff')", [id, name, email]);
    await db.query("insert into staff_members (user_id, roles) values ($1, array[$2]::staff_role[])", [id, role]);
  } else {
    console.log('This person already has a staff account. Their roles stay the same.');
    await db.query('delete from two_factors where user_id = $1', [id]);
    await db.query('delete from sessions where user_id = $1', [id]);
    await db.query('update app_users set two_factor_enabled = false, disabled_at = null where id = $1', [id]);
  }
  const token = randomBytes(32).toString('base64url');
  await db.query("update email_tokens set used_at = now() where user_id = $1 and purpose = 'staff_invite' and used_at is null", [id]);
  await db.query("insert into email_tokens (user_id, purpose, token_hash, expires_at) values ($1, 'staff_invite', $2, now() + interval '72 hours')", [id, createHash('sha256').update(token).digest('hex')]);
  await db.query("insert into audit_events (action, subject_id) values ('staff.invited_from_console', $1)", [id]);
  await db.query('commit');
  const base = process.env.REPLIT_DEV_DOMAIN && !process.env.REPLIT_DEPLOYMENT ? `https://${process.env.REPLIT_DEV_DOMAIN}` : (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  console.log(`\nOpen this link within 72 hours to choose a password. It works once, so do not share it:\n\n${base}/en/staff/accept?token=${token}\n`);
} catch (e) {
  await db.query('rollback'); console.error(e.message); process.exitCode = 1;
} finally { await db.end(); }
