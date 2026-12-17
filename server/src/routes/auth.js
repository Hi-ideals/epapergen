import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { query, one } from '../db.js';
import { validate, HttpError } from '../utils/http.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { logActivity } from '../utils/activity.js';
import { config } from '../config.js';
import { getSetting, GENERAL_DEFAULTS } from '../services/platform.js';
import { accountPlan, usage, defaultPlan, expiryFor, LIMIT_KEYS } from '../services/plans.js';
import { mails, smtpSettings } from '../services/mailer.js';
import { newspaperForHost, baseUrlFor } from '../services/domains.js';

const r = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  newspaper_name: z.string().trim().max(190).optional(),
  email: z.string().trim().toLowerCase().email().max(190),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
  portal: z.enum(['app', 'superadmin']).optional(),
  host: z.string().max(253).optional(),
});

export const userDto = (u, imp) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, newspaper_name: u.newspaper_name || '', status: u.status,
  ...(imp ? { impersonatedBy: imp } : {}),
});

/** Public: what the login page needs to know (sign-up allowed, platform name). */
r.get('/platform', async (req, res) => {
  const g = await getSetting('general', GENERAL_DEFAULTS);
  const smtp = await smtpSettings();
  // opened on a newspaper's own domain: brand the sign-in page for that newspaper
  const paper = await newspaperForHost(req.query.host || req.hostname);
  res.json({
    platformName: g.platformName,
    allowSignup: g.allowSignup !== false && !paper,
    passwordReset: !!(smtp.enabled && smtp.host && smtp.notify.passwordReset),
    newspaper: paper ? { name: paper.newspaper_name || paper.name, domain: paper.domain, active: paper.status === 'active' } : null,
  });
});

r.post('/register', validate(registerSchema), async (req, res) => {
  const g = await getSetting('general', GENERAL_DEFAULTS);
  if (g.allowSignup === false) throw new HttpError(403, 'New sign-ups are closed. Please contact the platform administrator for an account.');
  const { name, email, password, newspaper_name: paper } = req.body;
  if (await one('SELECT id FROM users WHERE email = ?', [email])) throw new HttpError(409, 'An account with this email already exists');
  if (await newspaperForHost(req.query.host || req.hostname)) throw new HttpError(403, 'New newspapers cannot sign up on another newspaper\'s address.');
  const hash = await bcrypt.hash(password, 10);
  const plan = await defaultPlan();
  const now = new Date();
  const result = await query(
    `INSERT INTO users (name, newspaper_name, email, password_hash, role, status, plan_id, plan_started_at, plan_expires_at)
     VALUES (?,?,?,?, 'admin', 'active', ?, ?, ?)`,
    [name, paper || null, email, hash, plan?.id || null, plan ? now : null, plan ? expiryFor(plan, now) : null]);
  const user = await one('SELECT * FROM users WHERE id = ?', [result.insertId]);
  if (plan) await query('INSERT INTO subscription_history (user_id, plan_id, action, starts_at, expires_at, note) VALUES (?,?,?,?,?,?)', [user.id, plan.id, 'assigned', now, user.plan_expires_at, 'Self sign-up']);
  await logActivity(user.id, 'user.register', 'user', user.id);
  const smtp = await smtpSettings();
  if (smtp.notify.welcome) mails.welcome(user, null, plan).catch(() => {});
  res.status(201).json({ token: signToken(user), user: userDto(user) });
});

r.post('/login', validate(loginSchema), async (req, res) => {
  const user = await one('SELECT * FROM users WHERE email = ?', [req.body.email]);
  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) throw new HttpError(401, 'Invalid email or password');
  const portal = req.body.portal || 'app';
  if (portal === 'superadmin' && user.role !== 'superadmin') throw new HttpError(403, 'This sign-in is only for the super admin. Newspaper accounts sign in on the normal login page.');
  if (portal === 'app' && user.role === 'superadmin') throw new HttpError(403, 'Super admin accounts sign in at /superadmin/login.');
  if (user.status !== 'active') throw new HttpError(403, 'Your account has been deactivated. Please contact the platform administrator.');
  if (portal === 'app') {
    // a newspaper's own address only signs in that newspaper
    const paper = await newspaperForHost(req.body.host || req.hostname);
    if (paper && paper.id !== user.id) throw new HttpError(403, `This sign-in page belongs to ${paper.newspaper_name || paper.name}. Please use your own newspaper's address.`);
  }
  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  await logActivity(user.id, 'user.login', 'user', user.id, { portal });
  res.json({ token: signToken(user), user: userDto(user) });
});

r.get('/me', requireAuth, async (req, res) => {
  const user = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!user) throw new HttpError(401, 'User no longer exists');
  res.json({ user: userDto(user, req.user.imp) });
});

/** The signed-in newspaper's plan, limits and current usage (for the dashboard). */
r.get('/subscription', requireAuth, async (req, res) => {
  const ap = await accountPlan(req.user.id);
  const used = await usage(req.user.id);
  res.json({
    plan: ap.plan, expiresAt: ap.expiresAt, startedAt: ap.startedAt, expired: ap.expired, unlimited: ap.unlimited,
    limits: LIMIT_KEYS.map(([key, label]) => ({ key, label, limit: ap.limits[key], used: used[key] })),
  });
});

/** Change your own name / login email (and newspaper name for admins). A new email needs the current password. */
r.put('/profile', requireAuth, validate(z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(190),
  newspaper_name: z.string().trim().max(190).optional(),
  current: z.string().optional(),
})), async (req, res) => {
  if (req.user.imp) throw new HttpError(403, 'Open your own account to change these details.');
  const user = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
  const b = req.body;
  if (b.email !== user.email) {
    if (!b.current || !(await bcrypt.compare(b.current, user.password_hash))) throw new HttpError(400, 'Enter your current password to change the login email.');
    if (await one('SELECT id FROM users WHERE email = ? AND id <> ?', [b.email, user.id])) throw new HttpError(409, 'Another account already uses this email.');
  }
  const paper = user.role === 'admin' && b.newspaper_name !== undefined ? (b.newspaper_name || null) : user.newspaper_name;
  await query('UPDATE users SET name = ?, email = ?, newspaper_name = ? WHERE id = ?', [b.name, b.email, paper, user.id]);
  await logActivity(user.id, 'user.profile', 'user', user.id, b.email !== user.email ? { email: { from: user.email, to: b.email } } : null);
  const fresh = await one('SELECT * FROM users WHERE id = ?', [user.id]);
  res.json({ user: userDto(fresh) });
});

r.put('/password', requireAuth, validate(z.object({ current: z.string().min(1), password: z.string().min(8, 'Password must be at least 8 characters').max(200) })), async (req, res) => {
  const user = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(req.body.current, user.password_hash))) throw new HttpError(400, 'The current password is not correct');
  // their own choice: the copy the super admin could look up is removed
  await query('UPDATE users SET password_hash = ?, admin_set_password = NULL, admin_set_password_at = NULL WHERE id = ?', [await bcrypt.hash(req.body.password, 10), user.id]);
  await logActivity(user.id, 'user.password', 'user', user.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- forgot / reset password
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

r.post('/forgot', validate(z.object({ email: z.string().trim().toLowerCase().email(), portal: z.enum(['app', 'superadmin']).optional() })), async (req, res) => {
  const smtp = await smtpSettings();
  if (!smtp.enabled || !smtp.host || !smtp.notify.passwordReset) throw new HttpError(503, 'Password reset by email is not available. Please contact the platform administrator.');
  const user = await one('SELECT * FROM users WHERE email = ?', [req.body.email]);
  // same answer whether or not the address exists (no account probing)
  if (user && user.status === 'active') {
    const token = crypto.randomBytes(32).toString('hex');
    await query('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 60 MINUTE))', [user.id, sha(token)]);
    const base = user.role === 'superadmin' ? config.clientUrl.replace(/\/$/, '') : await baseUrlFor(user.id, config.clientUrl);
    const path = user.role === 'superadmin' ? '/superadmin/reset' : '/reset';
    await mails.passwordReset(user, `${base}${path}?token=${token}`);
  }
  res.json({ ok: true, message: 'If an account exists for that email, a reset link is on its way.' });
});

r.post('/reset', validate(z.object({ token: z.string().min(20), password: z.string().min(8, 'Password must be at least 8 characters').max(200) })), async (req, res) => {
  const row = await one('SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()', [sha(req.body.token)]);
  if (!row) throw new HttpError(400, 'This reset link is invalid or has expired. Ask for a new one.');
  await query('UPDATE users SET password_hash = ?, admin_set_password = NULL, admin_set_password_at = NULL WHERE id = ?', [await bcrypt.hash(req.body.password, 10), row.user_id]);
  await query('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [row.user_id]);
  await logActivity(row.user_id, 'user.password_reset', 'user', row.user_id);
  res.json({ ok: true });
});

export default r;
