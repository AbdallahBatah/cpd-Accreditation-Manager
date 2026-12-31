// Gives one staff account every role. Only someone with access to the server can do this; the Staff page does not offer it.
// Use: npm run staff:full-access                      (when there is only one staff account)
//      npm run staff:full-access -- name@example.com
import pg from 'pg';

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set.'); process.exit(1); }
const email = process.argv[2]?.trim().toLowerCase();
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query('begin');
  const all = (await db.query('select s.user_id id, u.email, u.disabled_at from staff_members s join app_users u on u.id = s.user_id for update of s')).rows;
  const picked = email ? all.filter((r) => r.email === email) : all;
  if (!picked.length) throw new Error('No such staff account. Make one first with: npm run staff:invite');
  if (picked.length > 1) throw new Error('There is more than one staff account. Add the email address of the one you want.');
  if (picked[0].disabled_at) throw new Error('Access to this account was removed. Give it back first.');
  await db.query("update staff_members set roles = array['sales', 'finance', 'administration', 'system']::staff_role[] where user_id = $1", [picked[0].id]);
  await db.query("insert into audit_events (action, subject_id, detail) values ('staff.roles_changed', $1, $2)", [picked[0].id, JSON.stringify({ roles: ['sales', 'finance', 'administration', 'system'], from: 'console' })]);
  await db.query('commit');
  console.log('Done. This account now has every role. The password and phone stay the same.');
} catch (e) {
  await db.query('rollback'); console.error(e.message); process.exitCode = 1;
} finally { await db.end(); }
