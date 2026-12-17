// Super admin API: newspapers (admin accounts), subscription plans, platform settings and SMTP.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { query, one, json } from '../db.js';
import { validate, HttpError, notFound, idParam } from '../utils/http.js';
import { signToken, forgetAccount } from '../middleware/auth.js';
import { logActivity } from '../utils/activity.js';
import { userDto } from './auth.js';
import { listPlans, planDto, accountPlan, usage, expiryFor, LIMIT_KEYS } from '../services/plans.js';
import { getSetting, setSetting, GENERAL_DEFAULTS, SMTP_DEFAULTS, encrypt, decrypt } from '../services/platform.js';
import { mails, smtpSettings } from '../services/mailer.js';
import { runExpiryReminders } from '../services/reminders.js';
import { addDomain, checkDomain, domainDto, normalizeDomain } from '../services/domains.js';

const r = Router();

const nullableInt = z.union([z.number().int().min(0), z.null()]).optional();
const genPassword = () => `${crypto.randomBytes(5).toString('base64url')}#${crypto.randomInt(10, 99)}`;
const monthly = (p) => {
  const price = Number(p.price) || 0;
  switch (p.billing_period) {
    case 'monthly': return price;
    case 'quarterly': return price / 3;
    case 'yearly': return price / 12;
    case 'custom': return p.duration_days ? (price * 30) / p.duration_days : 0;
    default: return 0; // lifetime
  }
};

async function adminOr404(id) {
  const u = await one("SELECT * FROM users WHERE id = ? AND role = 'admin'", [id]);
  if (!u) throw notFound('Newspaper account not found');
  return u;
}

// ---------------------------------------------------------------- dashboard
r.get('/dashboard', async (_req, res) => {
  const counts = await one(`SELECT
      COUNT(*) total,
      SUM(status = 'active') active,
      SUM(status = 'inactive') inactive,
      SUM(plan_expires_at IS NOT NULL AND plan_expires_at < NOW()) expired,
      SUM(plan_expires_at >= NOW() AND plan_expires_at < DATE_ADD(NOW(), INTERVAL 7 DAY)) expiring,
      SUM(created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')) new_this_month
    FROM users WHERE role = 'admin'`);
  const totals = await one(`SELECT
      (SELECT COUNT(*) FROM editor_projects) projects,
      (SELECT COUNT(*) FROM articles) articles,
      (SELECT COUNT(*) FROM pdf_exports WHERE created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')) exports_month,
      (SELECT COALESCE(SUM(size_bytes),0) FROM media_library) media_bytes`);
  const plans = await listPlans();
  const active = await query(`SELECT p.price, p.billing_period, p.duration_days FROM users u JOIN plans p ON p.id = u.plan_id
    WHERE u.role = 'admin' AND u.status = 'active' AND (u.plan_expires_at IS NULL OR u.plan_expires_at >= NOW())`);
  const mrr = active.reduce((s, p) => s + monthly(p), 0);
  const expiringSoon = await query(`SELECT u.id, u.name, u.newspaper_name, u.email, u.plan_expires_at, p.name plan_name
    FROM users u LEFT JOIN plans p ON p.id = u.plan_id WHERE u.role = 'admin' AND u.plan_expires_at IS NOT NULL
    AND u.plan_expires_at < DATE_ADD(NOW(), INTERVAL 14 DAY) ORDER BY u.plan_expires_at LIMIT 10`);
  const recent = await query(`SELECT u.id, u.name, u.newspaper_name, u.email, u.created_at, u.status, p.name plan_name
    FROM users u LEFT JOIN plans p ON p.id = u.plan_id WHERE u.role = 'admin' ORDER BY u.created_at DESC LIMIT 8`);
  const signups = await query(`SELECT DATE_FORMAT(created_at, '%Y-%m') m, COUNT(*) n FROM users WHERE role = 'admin'
    AND created_at >= DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-01'), INTERVAL 5 MONTH) GROUP BY m ORDER BY m`);
  const num = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, Number(v) || 0]));
  res.json({
    counts: num(counts), totals: { ...num(totals), media_mb: Math.round(Number(totals.media_bytes) / 1048576) },
    mrr: Math.round(mrr), currency: plans[0]?.currency || 'INR',
    plans: plans.map((p) => ({ id: p.id, name: p.name, color: p.color, accounts: p.accounts })),
    expiringSoon, recent, signups: signups.map((s) => ({ month: s.m, count: Number(s.n) })),
  });
});

// ---------------------------------------------------------------- newspapers (admin accounts)
r.get('/admins', async (req, res) => {
  const where = ["u.role = 'admin'"];
  const params = [];
  if (req.query.search) {
    where.push('(u.name LIKE ? OR u.email LIKE ? OR u.newspaper_name LIKE ? OR u.phone LIKE ? OR EXISTS (SELECT 1 FROM newspaper_domains d WHERE d.user_id = u.id AND d.domain LIKE ?))');
    const q = `%${String(req.query.search).trim()}%`;
    params.push(q, q, q, q, q);
  }
  if (req.query.status === 'active' || req.query.status === 'inactive') { where.push('u.status = ?'); params.push(req.query.status); }
  if (req.query.status === 'expired') where.push('u.plan_expires_at < NOW()');
  if (req.query.plan_id) { where.push('u.plan_id = ?'); params.push(Number(req.query.plan_id)); }
  const rows = await query(`SELECT u.id, u.name, u.newspaper_name, u.email, u.phone, u.status, u.plan_id, u.plan_started_at, u.plan_expires_at,
      u.last_login_at, u.created_at, u.limits_override, p.name plan_name, p.color plan_color,
      (SELECT d.domain FROM newspaper_domains d WHERE d.user_id = u.id AND d.status = 'verified' ORDER BY d.is_primary DESC, d.id LIMIT 1) domain,
      (SELECT COUNT(*) FROM editor_projects x WHERE x.user_id = u.id) projects,
      (SELECT COUNT(*) FROM articles x WHERE x.user_id = u.id) articles,
      (SELECT COUNT(*) FROM pdf_exports x WHERE x.user_id = u.id) exports
    FROM users u LEFT JOIN plans p ON p.id = u.plan_id WHERE ${where.join(' AND ')} ORDER BY u.created_at DESC`, params);
  res.json(rows.map((u) => ({
    ...u, projects: Number(u.projects), articles: Number(u.articles), exports: Number(u.exports),
    limits_override: json(u.limits_override, {}), expired: !!(u.plan_expires_at && new Date(u.plan_expires_at) < new Date()),
  })));
});

const adminSchema = z.object({
  name: z.string().trim().min(2).max(120),
  newspaper_name: z.string().trim().max(190).optional().nullable(),
  email: z.string().trim().toLowerCase().email().max(190),
  phone: z.string().trim().max(40).optional().nullable(),
  password: z.string().max(200).optional().nullable(),
  plan_id: z.number().int().positive().optional().nullable(),
  expires_at: z.string().optional().nullable(), // yyyy-mm-dd, overrides the plan's duration
  status: z.enum(['active', 'inactive']).optional(),
  notes: z.string().max(5000).optional().nullable(),
  send_email: z.boolean().optional(),
});

r.post('/admins', validate(adminSchema), async (req, res) => {
  const b = req.body;
  if (await one('SELECT id FROM users WHERE email = ?', [b.email])) throw new HttpError(409, 'An account with this email already exists');
  if (b.password && b.password.length < 8) throw new HttpError(422, 'Password must be at least 8 characters');
  const password = b.password || genPassword();
  const plan = b.plan_id ? planDto(await one('SELECT * FROM plans WHERE id = ?', [b.plan_id])) : null;
  if (b.plan_id && !plan) throw new HttpError(422, 'Plan not found');
  const now = new Date();
  const expires = b.expires_at ? new Date(`${b.expires_at}T23:59:59`) : expiryFor(plan, now);
  const x = await query(`INSERT INTO users (name, newspaper_name, email, phone, password_hash, role, status, plan_id, plan_started_at, plan_expires_at, notes)
    VALUES (?,?,?,?,?, 'admin', ?, ?, ?, ?, ?)`,
  [b.name, b.newspaper_name || null, b.email, b.phone || null, await bcrypt.hash(password, 10), b.status || 'active',
    plan?.id || null, plan ? now : null, plan ? expires : null, b.notes || null]);
  if (plan) await query('INSERT INTO subscription_history (user_id, plan_id, action, starts_at, expires_at, created_by) VALUES (?,?,?,?,?,?)', [x.insertId, plan.id, 'assigned', now, expires, req.user.id]);
  await query('UPDATE users SET admin_set_password = ?, admin_set_password_at = NOW() WHERE id = ?', [encrypt(password), x.insertId]);
  const user = await one('SELECT * FROM users WHERE id = ?', [x.insertId]);
  await logActivity(req.user.id, 'superadmin.admin.create', 'user', user.id, { email: user.email, plan: plan?.name });
  let mail = null;
  if (b.send_email !== false) mail = await mails.welcome(user, password, plan);
  res.status(201).json({ user: userDto(user), password, mail });
});

r.get('/admins/:id', async (req, res) => {
  const u = await adminOr404(idParam(req));
  const ap = await accountPlan(u.id);
  const used = await usage(u.id);
  const history = await query(`SELECT h.*, p.name plan_name FROM subscription_history h LEFT JOIN plans p ON p.id = h.plan_id
    WHERE h.user_id = ? ORDER BY h.id DESC LIMIT 50`, [u.id]);
  const projects = await query(`SELECT pr.id, pr.name, pr.updated_at, (SELECT COUNT(*) FROM newspaper_pages pg WHERE pg.project_id = pr.id) pages
    FROM editor_projects pr WHERE pr.user_id = ? ORDER BY pr.updated_at DESC`, [u.id]);
  const activity = await query('SELECT action, entity_type, created_at FROM activity_logs WHERE user_id = ? ORDER BY id DESC LIMIT 30', [u.id]);
  res.json({
    user: { ...userDto(u), phone: u.phone, notes: u.notes || '', plan_id: u.plan_id, plan_started_at: u.plan_started_at, plan_expires_at: u.plan_expires_at, last_login_at: u.last_login_at, created_at: u.created_at },
    plan: ap.plan, expired: ap.expired, override: ap.override,
    limits: LIMIT_KEYS.map(([key, label]) => ({ key, label, limit: ap.limits[key], planLimit: ap.plan ? ap.plan[key] : null, used: used[key], overridden: ap.override[key] !== undefined })),
    history, projects: projects.map((p) => ({ ...p, pages: Number(p.pages) })), activity,
  });
});

r.put('/admins/:id', validate(adminSchema.partial().omit({ password: true, plan_id: true, expires_at: true, send_email: true, status: true })), async (req, res) => {
  const u = await adminOr404(idParam(req));
  const b = req.body;
  if (b.email && b.email !== u.email && (await one('SELECT id FROM users WHERE email = ? AND id <> ?', [b.email, u.id]))) throw new HttpError(409, 'Another account already uses this email');
  const fields = ['name', 'newspaper_name', 'email', 'phone', 'notes'].filter((k) => b[k] !== undefined);
  if (fields.length) await query(`UPDATE users SET ${fields.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...fields.map((k) => b[k] || null), u.id]);
  await logActivity(req.user.id, 'superadmin.admin.update', 'user', u.id);
  res.json({ ok: true });
});

r.put('/admins/:id/status', validate(z.object({ status: z.enum(['active', 'inactive']), send_email: z.boolean().optional() })), async (req, res) => {
  const u = await adminOr404(idParam(req));
  await query('UPDATE users SET status = ? WHERE id = ?', [req.body.status, u.id]);
  forgetAccount(u.id);
  await logActivity(req.user.id, `superadmin.admin.${req.body.status === 'active' ? 'activate' : 'deactivate'}`, 'user', u.id);
  const smtp = await smtpSettings();
  if (req.body.send_email !== false && smtp.notify.status) mails.status(u, req.body.status === 'active').catch(() => {});
  res.json({ ok: true, status: req.body.status });
});

r.put('/admins/:id/plan', validate(z.object({
  plan_id: z.number().int().positive().nullable(),
  starts_at: z.string().optional().nullable(),
  expires_at: z.string().optional().nullable(),
  amount: z.number().min(0).optional().nullable(),
  note: z.string().max(500).optional().nullable(),
  send_email: z.boolean().optional(),
})), async (req, res) => {
  const u = await adminOr404(idParam(req));
  const b = req.body;
  const plan = b.plan_id ? planDto(await one('SELECT * FROM plans WHERE id = ?', [b.plan_id])) : null;
  if (b.plan_id && !plan) throw new HttpError(422, 'Plan not found');
  // same plan and no start date given (e.g. only "Valid until" extended): keep the original start
  const start = b.starts_at ? new Date(`${b.starts_at}T00:00:00`)
    : plan && u.plan_id === plan.id && u.plan_started_at ? new Date(u.plan_started_at) : new Date();
  const expires = !plan ? null : b.expires_at ? new Date(`${b.expires_at}T23:59:59`) : expiryFor(plan, start);
  await query('UPDATE users SET plan_id = ?, plan_started_at = ?, plan_expires_at = ?, reminders_sent = NULL WHERE id = ?', [plan?.id || null, plan ? start : null, expires, u.id]);
  await query('INSERT INTO subscription_history (user_id, plan_id, action, starts_at, expires_at, amount, note, created_by) VALUES (?,?,?,?,?,?,?,?)',
    [u.id, plan?.id || null, plan ? (u.plan_id === plan.id ? 'renewed' : 'assigned') : 'removed', plan ? start : null, expires, b.amount ?? null, b.note || null, req.user.id]);
  await logActivity(req.user.id, 'superadmin.admin.plan', 'user', u.id, { plan: plan?.name || null });
  const smtp = await smtpSettings();
  if (b.send_email !== false && smtp.notify.plan) mails.plan({ ...u, plan_expires_at: expires }, plan).catch(() => {});
  res.json({ ok: true, plan_expires_at: expires });
});

r.post('/admins/:id/extend', validate(z.object({ days: z.number().int().min(1).max(3650), note: z.string().max(500).optional() })), async (req, res) => {
  const u = await adminOr404(idParam(req));
  if (!u.plan_id) throw new HttpError(422, 'Give this newspaper a plan first.');
  const from = u.plan_expires_at && new Date(u.plan_expires_at) > new Date() ? new Date(u.plan_expires_at) : new Date();
  from.setDate(from.getDate() + req.body.days);
  await query('UPDATE users SET plan_expires_at = ?, reminders_sent = NULL WHERE id = ?', [from, u.id]);
  await query('INSERT INTO subscription_history (user_id, plan_id, action, expires_at, note, created_by) VALUES (?,?,?,?,?,?)', [u.id, u.plan_id, 'extended', from, req.body.note || `+${req.body.days} days`, req.user.id]);
  await logActivity(req.user.id, 'superadmin.admin.extend', 'user', u.id, { days: req.body.days });
  res.json({ ok: true, plan_expires_at: from });
});

/** Per-newspaper limits that override the plan (e.g. a special story limit). null = unlimited, omitted = plan value. */
r.put('/admins/:id/limits', validate(z.object(Object.fromEntries(LIMIT_KEYS.map(([k]) => [k, z.union([z.number().int().min(0), z.null(), z.literal('plan')]).optional()])))), async (req, res) => {
  const u = await adminOr404(idParam(req));
  const o = {};
  for (const [k] of LIMIT_KEYS) if (req.body[k] !== undefined && req.body[k] !== 'plan') o[k] = req.body[k];
  await query('UPDATE users SET limits_override = ? WHERE id = ?', [Object.keys(o).length ? JSON.stringify(o) : null, u.id]);
  await logActivity(req.user.id, 'superadmin.admin.limits', 'user', u.id, o);
  res.json({ ok: true, override: o });
});

r.post('/admins/:id/password', validate(z.object({ password: z.string().max(200).optional().nullable(), send_email: z.boolean().optional() })), async (req, res) => {
  const u = await adminOr404(idParam(req));
  if (req.body.password && req.body.password.length < 8) throw new HttpError(422, 'Password must be at least 8 characters');
  const password = req.body.password || genPassword();
  await query('UPDATE users SET password_hash = ?, admin_set_password = ?, admin_set_password_at = NOW() WHERE id = ?', [await bcrypt.hash(password, 10), encrypt(password), u.id]);
  await logActivity(req.user.id, 'superadmin.admin.password', 'user', u.id);
  let mail = null;
  if (req.body.send_email) mail = await mails.welcome(u, password, u.plan_id ? planDto(await one('SELECT * FROM plans WHERE id = ?', [u.plan_id])) : null);
  res.json({ ok: true, password, mail });
});

/** The last password the super admin set (null when the admin has chosen their own since then). */
r.get('/admins/:id/password', async (req, res) => {
  const u = await adminOr404(idParam(req));
  const password = u.admin_set_password ? decrypt(u.admin_set_password) || null : null;
  if (password) await logActivity(req.user.id, 'superadmin.admin.password_view', 'user', u.id);
  res.json({ password, set_at: password ? u.admin_set_password_at : null });
});

/** "Open" a newspaper: a session as that admin, marked so the UI shows a way back. */
r.post('/admins/:id/impersonate', async (req, res) => {
  const u = await adminOr404(idParam(req));
  await logActivity(req.user.id, 'superadmin.admin.open', 'user', u.id);
  res.json({ token: signToken(u, req.user.id), user: userDto(u, req.user.id) });
});

r.delete('/admins/:id', async (req, res) => {
  const u = await adminOr404(idParam(req));
  if (req.query.confirm !== u.email) throw new HttpError(422, 'Type the account email to confirm deleting it.');
  await query('DELETE FROM users WHERE id = ?', [u.id]);
  forgetAccount(u.id);
  await logActivity(req.user.id, 'superadmin.admin.delete', 'user', u.id, { email: u.email });
  res.json({ ok: true });
});

// ---------------------------------------------------------------- domains of a newspaper
r.get('/admins/:id/domains', async (req, res) => {
  const u = await adminOr404(idParam(req));
  const g = await getSetting('general', GENERAL_DEFAULTS);
  const rows = await query('SELECT * FROM newspaper_domains WHERE user_id = ? ORDER BY is_primary DESC, id', [u.id]);
  res.json({ domains: rows.map(domainDto), baseDomain: g.baseDomain || '', serverTarget: g.serverTarget || '' });
});

r.post('/admins/:id/domains', validate(z.object({ domain: z.string().max(253).optional(), subdomain: z.string().max(63).optional() })), async (req, res) => {
  const u = await adminOr404(idParam(req));
  if (!req.body.domain && !req.body.subdomain) throw new HttpError(422, 'Enter a domain or a subdomain name.');
  let row = await addDomain(u.id, req.body);
  if (row.kind === 'custom') row = await checkDomain(row); // maybe the DNS is already in place
  await logActivity(req.user.id, 'superadmin.domain.add', 'user', u.id, { domain: row.domain });
  res.status(201).json(domainDto(row));
});

const domainOr404 = async (id) => {
  const d = await one('SELECT * FROM newspaper_domains WHERE id = ?', [id]);
  if (!d) throw notFound('Domain not found');
  return d;
};

r.post('/domains/:id/verify', async (req, res) => {
  const row = await checkDomain(await domainOr404(idParam(req)));
  res.json(domainDto(row));
});

r.put('/domains/:id/primary', async (req, res) => {
  const d = await domainOr404(idParam(req));
  await query('UPDATE newspaper_domains SET is_primary = (id = ?) WHERE user_id = ?', [d.id, d.user_id]);
  await logActivity(req.user.id, 'superadmin.domain.primary', 'user', d.user_id, { domain: d.domain });
  res.json({ ok: true });
});

r.delete('/domains/:id', async (req, res) => {
  const d = await domainOr404(idParam(req));
  await query('DELETE FROM newspaper_domains WHERE id = ?', [d.id]);
  if (d.is_primary) await query('UPDATE newspaper_domains SET is_primary = 1 WHERE user_id = ? ORDER BY id LIMIT 1', [d.user_id]);
  await logActivity(req.user.id, 'superadmin.domain.remove', 'user', d.user_id, { domain: d.domain });
  res.json({ ok: true });
});

// ---------------------------------------------------------------- plans
const planSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(500).optional().nullable(),
  price: z.number().min(0),
  currency: z.string().trim().min(1).max(8).optional(),
  billing_period: z.enum(['monthly', 'quarterly', 'yearly', 'lifetime', 'custom']),
  duration_days: nullableInt,
  ...Object.fromEntries(LIMIT_KEYS.map(([k]) => [k, nullableInt])),
  features: z.record(z.string(), z.any()).optional(),
  color: z.string().max(16).optional(),
  is_active: z.boolean().optional(),
  is_default: z.boolean().optional(),
  sort_order: z.number().int().optional(),
});
const planCols = ['name', 'description', 'price', 'currency', 'billing_period', 'duration_days', ...LIMIT_KEYS.map(([k]) => k), 'features', 'color', 'is_active', 'is_default', 'sort_order'];
const planVals = (b) => planCols.map((c) => {
  if (c === 'features') return JSON.stringify(b.features || {});
  if (c === 'is_active') return b.is_active === false ? 0 : 1;
  if (c === 'is_default') return b.is_default ? 1 : 0;
  if (c === 'currency') return b.currency || 'INR';
  if (c === 'color') return b.color || '#4f46e5';
  if (c === 'sort_order') return b.sort_order ?? 0;
  if (c === 'duration_days' && b.billing_period !== 'custom') return { monthly: 30, quarterly: 90, yearly: 365, lifetime: null }[b.billing_period];
  return b[c] ?? null;
});

r.get('/plans', async (_req, res) => res.json(await listPlans()));

r.post('/plans', validate(planSchema), async (req, res) => {
  if (req.body.is_default) await query('UPDATE plans SET is_default = 0');
  const x = await query(`INSERT INTO plans (${planCols.join(', ')}) VALUES (${planCols.map(() => '?').join(', ')})`, planVals(req.body));
  await logActivity(req.user.id, 'superadmin.plan.create', 'plan', x.insertId, { name: req.body.name });
  res.status(201).json(planDto(await one('SELECT * FROM plans WHERE id = ?', [x.insertId])));
});

r.put('/plans/:id', validate(planSchema), async (req, res) => {
  const id = idParam(req);
  if (!(await one('SELECT id FROM plans WHERE id = ?', [id]))) throw notFound('Plan not found');
  if (req.body.is_default) await query('UPDATE plans SET is_default = 0 WHERE id <> ?', [id]);
  await query(`UPDATE plans SET ${planCols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...planVals(req.body), id]);
  await logActivity(req.user.id, 'superadmin.plan.update', 'plan', id, { name: req.body.name });
  res.json(planDto(await one('SELECT * FROM plans WHERE id = ?', [id])));
});

r.delete('/plans/:id', async (req, res) => {
  const id = idParam(req);
  const n = await one("SELECT COUNT(*) n FROM users WHERE plan_id = ? AND role = 'admin'", [id]);
  if (Number(n.n) > 0) throw new HttpError(409, `${n.n} newspaper(s) use this plan. Move them to another plan first, or switch the plan off instead.`);
  await query('DELETE FROM plans WHERE id = ?', [id]);
  await logActivity(req.user.id, 'superadmin.plan.delete', 'plan', id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- platform settings
r.get('/settings/general', async (_req, res) => res.json(await getSetting('general', GENERAL_DEFAULTS)));
r.put('/settings/general', validate(z.object({
  platformName: z.string().trim().min(1).max(120),
  allowSignup: z.boolean(),
  supportEmail: z.string().trim().max(190).optional(),
  reminderDays: z.array(z.number().int().min(0).max(90)).max(5).optional(),
  baseDomain: z.string().trim().max(200).optional(),
  serverTarget: z.string().trim().max(200).optional(),
})), async (req, res) => {
  const b = { ...req.body };
  if (b.baseDomain !== undefined) b.baseDomain = normalizeDomain(b.baseDomain);
  if (b.serverTarget !== undefined) b.serverTarget = normalizeDomain(b.serverTarget);
  await setSetting('general', { ...(await getSetting('general', GENERAL_DEFAULTS)), ...b });
  await logActivity(req.user.id, 'superadmin.settings.general', 'settings', null);
  res.json(await getSetting('general', GENERAL_DEFAULTS));
});

const smtpOut = (s) => ({ ...s, pass: undefined, hasPassword: !!s.pass });
r.get('/settings/smtp', async (_req, res) => res.json(smtpOut(await smtpSettings())));

const smtpSchema = z.object({
  host: z.string().trim().max(190),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean(),
  user: z.string().trim().max(190).optional(),
  pass: z.string().max(500).optional(), // empty / omitted = keep the saved one
  fromName: z.string().trim().max(120).optional(),
  fromEmail: z.string().trim().max(190).optional(),
  enabled: z.boolean().optional(),
  notify: z.record(z.string(), z.boolean()).optional(),
});
const mergeSmtp = async (b) => {
  const cur = await smtpSettings();
  return { ...cur, ...b, pass: b.pass ? encrypt(b.pass) : cur.pass, notify: { ...cur.notify, ...(b.notify || {}) } };
};

r.put('/settings/smtp', validate(smtpSchema), async (req, res) => {
  const next = await mergeSmtp(req.body);
  await setSetting('smtp', next);
  await logActivity(req.user.id, 'superadmin.settings.smtp', 'settings', null, { host: next.host });
  res.json(smtpOut(next));
});

/** Sends a test email with the settings in the form (saved or not). */
r.post('/settings/smtp/test', validate(z.object({ to: z.string().trim().email(), settings: smtpSchema.optional() })), async (req, res) => {
  const s = req.body.settings ? await mergeSmtp(req.body.settings) : await smtpSettings();
  try {
    const out = await mails.test(req.body.to, s);
    res.json({ ok: true, id: out.id });
  } catch (e) {
    throw new HttpError(400, `Could not send: ${e.message}`);
  }
});

r.get('/emails', async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  res.json(await query(`SELECT * FROM email_logs ORDER BY id DESC LIMIT ${limit}`));
});

r.post('/reminders/run', async (_req, res) => res.json(await runExpiryReminders()));

r.get('/activity', async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 150));
  const rows = await query(`SELECT a.*, u.name user_name, u.newspaper_name, u.role FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.id DESC LIMIT ${limit}`);
  res.json(rows.map((x) => ({ ...x, details: json(x.details, null) })));
});

export default r;
