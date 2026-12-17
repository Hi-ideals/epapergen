import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../utils/http.js';
import { one } from '../db.js';

/** imp = id of the super admin who opened this newspaper account ("open as admin"). */
export const signToken = (user, imp) =>
  jwt.sign({ sub: user.id, email: user.email, name: user.name, role: user.role, ...(imp ? { imp } : {}) }, config.jwtSecret, { expiresIn: imp ? '8h' : config.jwtExpiresIn });

// account status is re-checked on every request (cached for a few seconds), so a deactivated
// newspaper is locked out immediately, not only at the next sign-in
const statusCache = new Map();
export const forgetAccount = (id) => statusCache.delete(Number(id));
async function accountState(id) {
  const c = statusCache.get(id);
  if (c && Date.now() - c.at < 10000) return c.row;
  const row = await one('SELECT id, role, status FROM users WHERE id = ?', [id]);
  statusCache.set(id, { row, at: Date.now() });
  return row;
}

/** Short-lived token used by the headless print renderer to read one export job. */
export const signPrintToken = (payload) => jwt.sign({ ...payload, scope: 'print' }, config.jwtSecret, { expiresIn: '10m' });

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Authentication required'));
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (payload.scope === 'print') throw new Error('wrong scope');
    req.user = { id: payload.sub, email: payload.email, name: payload.name, role: payload.role, imp: payload.imp || null };
  } catch {
    return next(new HttpError(401, 'Session expired. Please sign in again.'));
  }
  accountState(req.user.id).then((row) => {
    if (!row) return next(new HttpError(401, 'This account no longer exists.'));
    req.user.role = row.role;
    if (row.status !== 'active' && !req.user.imp) return next(new HttpError(403, 'Your account has been deactivated. Please contact the platform administrator.'));
    next();
  }, next);
}

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new HttpError(403, 'You do not have access to this area.'));
  next();
};

/** Newspaper areas (editor, stories, media…) are for newspaper accounts; the super admin uses "open as admin". */
export function requireNewspaper(req, _res, next) {
  if (req.user?.role === 'superadmin') return next(new HttpError(403, 'Super admin accounts manage newspapers from the super admin panel. Use “Open” on a newspaper to work in it.'));
  next();
}

export function verifyPrintToken(token) {
  try {
    const p = jwt.verify(token, config.jwtSecret);
    if (p.scope !== 'print') return null;
    return p;
  } catch {
    return null;
  }
}
