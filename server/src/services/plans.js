// Subscription plans, usage and limit checks for newspaper (admin) accounts.
import { query, one } from '../db.js';
import { HttpError } from '../utils/http.js';

export const LIMIT_KEYS = [
  ['max_projects', 'Editions / projects'],
  ['max_pages', 'Pages per edition'],
  ['max_articles', 'Stories in total'],
  ['max_articles_month', 'New stories per month'],
  ['max_ads', 'Advertisements'],
  ['max_media_mb', 'Picture storage (MB)'],
  ['max_exports_month', 'PDF exports per month'],
];

const parse = (v) => {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try { return JSON.parse(v) || {}; } catch { return {}; }
};

export const planDto = (p) => p && ({
  id: p.id, name: p.name, description: p.description || '', price: Number(p.price) || 0, currency: p.currency,
  billing_period: p.billing_period, duration_days: p.duration_days, color: p.color,
  is_active: !!p.is_active, is_default: !!p.is_default, sort_order: p.sort_order,
  features: parse(p.features),
  ...Object.fromEntries(LIMIT_KEYS.map(([k]) => [k, p[k] ?? null])),
});

/** The plan and effective limits of one account (per-account overrides win over the plan). */
export async function accountPlan(userId) {
  const u = await one('SELECT id, role, status, plan_id, plan_started_at, plan_expires_at, limits_override FROM users WHERE id = ?', [userId]);
  if (!u) return null;
  const plan = u.plan_id ? planDto(await one('SELECT * FROM plans WHERE id = ?', [u.plan_id])) : null;
  const override = parse(u.limits_override);
  const limits = {};
  for (const [k] of LIMIT_KEYS) {
    // no plan at all = unlimited (accounts that existed before plans were introduced)
    let v = plan ? plan[k] : null;
    if (override[k] !== undefined && override[k] !== '') v = override[k] === null ? null : Number(override[k]);
    limits[k] = v == null || Number.isNaN(v) ? null : v;
  }
  const expired = !!(u.plan_expires_at && new Date(u.plan_expires_at) < new Date());
  return { plan, limits, override, expired, expiresAt: u.plan_expires_at, startedAt: u.plan_started_at, unlimited: !plan };
}

export async function usage(userId) {
  const [p, a, am, ad, m, e] = await Promise.all([
    one('SELECT COUNT(*) n FROM editor_projects WHERE user_id = ?', [userId]),
    one('SELECT COUNT(*) n FROM articles WHERE user_id = ?', [userId]),
    one("SELECT COUNT(*) n FROM articles WHERE user_id = ? AND created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')", [userId]),
    one('SELECT COUNT(*) n FROM advertisements WHERE user_id = ?', [userId]),
    one('SELECT COALESCE(SUM(size_bytes),0) b FROM media_library WHERE user_id = ?', [userId]),
    one("SELECT COUNT(*) n FROM pdf_exports WHERE user_id = ? AND created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')", [userId]),
  ]);
  const maxPages = await one(
    'SELECT COALESCE(MAX(c),0) n FROM (SELECT COUNT(*) c FROM newspaper_pages pg JOIN editor_projects pr ON pr.id = pg.project_id WHERE pr.user_id = ? GROUP BY pg.project_id) t', [userId]);
  return {
    max_projects: Number(p.n), max_articles: Number(a.n), max_articles_month: Number(am.n), max_ads: Number(ad.n),
    max_media_mb: Math.round((Number(m.b) / 1048576) * 10) / 10, max_exports_month: Number(e.n), max_pages: Number(maxPages.n),
  };
}

const LABEL = Object.fromEntries(LIMIT_KEYS);

/**
 * Throw 402 when an action would go over the plan. `adding` is how many are being added
 * (for storage: MB, for pages: the page count the edition would have).
 */
export async function assertWithin(user, key, adding = 1) {
  if (!user || user.role === 'superadmin') return;
  const ap = await accountPlan(user.id);
  if (!ap) return;
  if (ap.expired) throw new HttpError(402, `Your ${ap.plan?.name || ''} subscription expired on ${new Date(ap.expiresAt).toLocaleDateString('en-IN')}. Please renew it to continue — contact your platform administrator.`);
  const limit = ap.limits[key];
  if (limit == null) return;
  if (key === 'max_pages') {
    if (adding > limit) throw new HttpError(402, `Your plan allows ${limit} pages per edition (this edition would have ${adding}). Upgrade the plan for more pages.`);
    return;
  }
  const used = (await usage(user.id))[key];
  if (used + adding > limit) {
    const unit = key === 'max_media_mb' ? ` MB (used ${used} MB)` : ` (used ${used})`;
    throw new HttpError(402, `Plan limit reached: ${LABEL[key]} — your plan allows ${limit}${unit}. Ask your platform administrator to upgrade the plan.`);
  }
}

/** Expiry date for a plan starting now (or at `from`). */
export function expiryFor(plan, from = new Date()) {
  if (!plan?.duration_days) return null;
  const d = new Date(from);
  d.setDate(d.getDate() + Number(plan.duration_days));
  return d;
}

export async function defaultPlan() {
  return planDto(await one('SELECT * FROM plans WHERE is_default = 1 AND is_active = 1 ORDER BY sort_order LIMIT 1'));
}

export async function listPlans({ activeOnly = false } = {}) {
  const rows = await query(`SELECT p.*, (SELECT COUNT(*) FROM users u WHERE u.plan_id = p.id AND u.role = 'admin') AS accounts
    FROM plans p ${activeOnly ? 'WHERE is_active = 1' : ''} ORDER BY sort_order, id`);
  return rows.map((r) => ({ ...planDto(r), accounts: Number(r.accounts) }));
}
