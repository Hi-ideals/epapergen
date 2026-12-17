import { AsyncLocalStorage } from 'node:async_hooks';
import { query } from '../db.js';

// the request that is being handled, so every logActivity() call knows the visitor's IP and browser
const requestContext = new AsyncLocalStorage();

/** Express middleware: remember IP + user agent for this request. */
export function activityContext(req, _res, next) {
  let ip = req.ip || req.socket?.remoteAddress || '';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7); // IPv4 written as IPv6
  if (ip === '::1') ip = '127.0.0.1';
  requestContext.run({ ip: ip.slice(0, 45), ua: String(req.get('user-agent') || '').slice(0, 255) }, next);
}

let hasIpColumns = true; // false until `npm run migrate` adds them

export async function logActivity(userId, action, entityType = null, entityId = null, details = null) {
  const ctx = requestContext.getStore() || {};
  const base = [userId || null, action, entityType, entityId, details ? JSON.stringify(details) : null];
  try {
    if (hasIpColumns) {
      await query('INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, ip_address, user_agent) VALUES (?,?,?,?,?,?,?)',
        [...base, ctx.ip || null, ctx.ua || null]);
    } else {
      await query('INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details) VALUES (?,?,?,?,?)', base);
    }
  } catch (e) {
    if (e.code === 'ER_BAD_FIELD_ERROR' && hasIpColumns) {
      hasIpColumns = false;
      console.warn('[activity] IP columns missing — run  npm run migrate');
      return logActivity(userId, action, entityType, entityId, details);
    }
    console.warn('[activity] failed to log', action, e.message);
  }
}
