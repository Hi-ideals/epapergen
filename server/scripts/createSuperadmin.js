// Create (or reset) a super admin account:
//   npm run create-superadmin -- owner@example.com "StrongPassword1" "Your Name"
import bcrypt from 'bcryptjs';
import { pool, one, query } from '../src/db.js';

const [email, password, name = 'Super Admin'] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: npm run create-superadmin -- <email> <password> [name]');
  process.exit(1);
}
if (password.length < 8) { console.error('The password must be at least 8 characters.'); process.exit(1); }
try {
  const hash = await bcrypt.hash(password, 10);
  const u = await one('SELECT id, role FROM users WHERE email = ?', [email.toLowerCase()]);
  if (u) {
    await query("UPDATE users SET password_hash = ?, role = 'superadmin', status = 'active', name = ? WHERE id = ?", [hash, name, u.id]);
    console.log(`Updated ${email}: it is now a super admin with the new password.`);
  } else {
    await query("INSERT INTO users (name, email, password_hash, role, status) VALUES (?,?,?, 'superadmin', 'active')", [name, email.toLowerCase(), hash]);
    console.log(`Created super admin ${email}.`);
  }
  console.log('Sign in at http://localhost:5173/superadmin/login');
} catch (e) {
  console.error('Failed:', e.message);
  if (/role/.test(e.message)) console.error('Run  npm run migrate  first.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
