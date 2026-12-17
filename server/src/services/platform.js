// Platform-wide settings (kept in the platform_settings table) and small helpers for secrets.
import crypto from 'node:crypto';
import { query, one } from '../db.js';
import { config } from '../config.js';

export const GENERAL_DEFAULTS = {
  platformName: 'E-Paper Designer',
  allowSignup: true,
  supportEmail: '',
  reminderDays: [7, 1],
  // custom domains: newspapers get <name>.<baseDomain> subdomains (needs a wildcard DNS record
  // *.baseDomain pointing at the server), custom domains must point at serverTarget (IP or host name)
  baseDomain: '',
  serverTarget: '',
};

export const SMTP_DEFAULTS = {
  host: '', port: 587, secure: false, user: '', pass: '', fromName: 'E-Paper Designer', fromEmail: '',
  enabled: false,
  notify: { welcome: true, status: true, plan: true, expiry: true, passwordReset: true },
};

const parse = (v) => {
  if (v == null) return null;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch { return null; }
};

export async function getSetting(name, defaults = {}) {
  const row = await one('SELECT value FROM platform_settings WHERE name = ?', [name]);
  const v = parse(row?.value) || {};
  return { ...defaults, ...v };
}

export async function setSetting(name, value) {
  await query(
    'INSERT INTO platform_settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
    [name, JSON.stringify(value)],
  );
}

// ---- secrets (SMTP password) are stored encrypted with a key derived from JWT_SECRET ----
const key = () => crypto.createHash('sha256').update(`smtp:${config.jwtSecret}`).digest();

export function encrypt(text) {
  if (!text) return '';
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return `enc:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}

export function decrypt(value) {
  if (!value) return '';
  if (!String(value).startsWith('enc:')) return value;
  try {
    const [, iv, tag, data] = String(value).split(':');
    const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  } catch {
    return ''; // JWT_SECRET changed: the password must be entered again
  }
}
