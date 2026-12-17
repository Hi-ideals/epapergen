// Web addresses of newspapers: custom domains (verified with a DNS TXT record and an A/CNAME record
// pointing at the server) and subdomains of the platform's base domain.
import dns from 'node:dns/promises';
import crypto from 'node:crypto';
import { query, one } from '../db.js';
import { HttpError } from '../utils/http.js';
import { getSetting, GENERAL_DEFAULTS } from './platform.js';

const DOMAIN_RE = /^(?=.{4,190}$)(?!-)([a-z0-9-]{1,63}(?<!-)\.)+[a-z]{2,63}$/;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** "https://Epaper.KashiPutra.com/login" -> "epaper.kashiputra.com" */
export function normalizeDomain(input) {
  let d = String(input || '').trim().toLowerCase();
  d = d.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/\.$/, '');
  return d;
}

export const TXT_NAME = (domain) => `_epaper-verify.${domain}`;
export const TXT_VALUE = (token) => `epaper-verify=${token}`;
export const newToken = () => crypto.randomBytes(16).toString('hex');

export const domainDto = (r) => r && ({
  id: r.id, domain: r.domain, kind: r.kind, is_primary: !!r.is_primary, status: r.status,
  txt_ok: !!r.txt_ok, dns_ok: !!r.dns_ok, last_error: r.last_error, verified_at: r.verified_at,
  last_checked_at: r.last_checked_at, created_at: r.created_at,
  txt: { name: TXT_NAME(r.domain), value: TXT_VALUE(r.verify_token) },
  url: `https://${r.domain}`,
});

/** Add a custom domain or a subdomain label for a newspaper. */
export async function addDomain(userId, { domain, subdomain }) {
  const g = await getSetting('general', GENERAL_DEFAULTS);
  let name;
  let kind = 'custom';
  if (subdomain) {
    const label = String(subdomain).trim().toLowerCase();
    if (!g.baseDomain) throw new HttpError(422, 'Set the platform base domain first (Super admin → Settings → Domains).');
    if (!LABEL_RE.test(label)) throw new HttpError(422, 'A subdomain may only use a–z, 0–9 and “-” (e.g. kashiputra).');
    if (['www', 'api', 'admin', 'superadmin', 'mail', 'app'].includes(label)) throw new HttpError(422, `“${label}” is reserved, choose another name.`);
    name = `${label}.${normalizeDomain(g.baseDomain)}`;
    kind = 'subdomain';
  } else {
    name = normalizeDomain(domain);
    if (!DOMAIN_RE.test(name)) throw new HttpError(422, 'Enter a domain like epaper.kashiputra.com (no http://, no path).');
    if (g.baseDomain && (name === normalizeDomain(g.baseDomain) || name.endsWith(`.${normalizeDomain(g.baseDomain)}`))) {
      throw new HttpError(422, 'That is a platform address — add it as a subdomain instead.');
    }
  }
  const taken = await one('SELECT user_id FROM newspaper_domains WHERE domain = ?', [name]);
  if (taken) throw new HttpError(409, taken.user_id === userId ? 'This newspaper already has that domain.' : 'Another newspaper already uses that domain.');
  const hasPrimary = await one('SELECT id FROM newspaper_domains WHERE user_id = ? AND is_primary = 1', [userId]);
  // subdomains of the platform need no DNS work of their own (wildcard record)
  const sub = kind === 'subdomain' ? 1 : 0;
  const x = await query(`INSERT INTO newspaper_domains (user_id, domain, kind, is_primary, status, verify_token, txt_ok, dns_ok, verified_at)
    VALUES (?,?,?,?,?,?,?,?, IF(?, NOW(), NULL))`, [userId, name, kind, hasPrimary ? 0 : 1, sub ? 'verified' : 'pending', newToken(), sub, sub, sub]);
  return one('SELECT * FROM newspaper_domains WHERE id = ?', [x.insertId]);
}

const safe = async (fn) => { try { return await fn(); } catch { return []; } };

/** Look up DNS for a custom domain and record the result. */
export async function checkDomain(row) {
  if (row.kind === 'subdomain') return row;
  const g = await getSetting('general', GENERAL_DEFAULTS);
  const target = normalizeDomain(g.serverTarget);
  const errors = [];

  const txt = (await safe(() => dns.resolveTxt(TXT_NAME(row.domain)))).map((parts) => parts.join(''));
  const txtOk = txt.includes(TXT_VALUE(row.verify_token));
  if (!txtOk) errors.push(txt.length ? `TXT record found but the value is different (${txt[0].slice(0, 60)})` : `No TXT record at ${TXT_NAME(row.domain)} yet`);

  let dnsOk = true;
  if (target) {
    const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(target);
    const a = await safe(() => dns.resolve4(row.domain));
    if (isIp) dnsOk = a.includes(target);
    else {
      const cname = (await safe(() => dns.resolveCname(row.domain))).map((c) => c.toLowerCase().replace(/\.$/, ''));
      const targetIps = await safe(() => dns.resolve4(target));
      dnsOk = cname.includes(target) || a.some((ip) => targetIps.includes(ip));
    }
    if (!dnsOk) errors.push(a.length ? `${row.domain} points to ${a.join(', ')}, not to ${target}` : `${row.domain} does not point anywhere yet (add the ${isIp ? 'A' : 'CNAME'} record)`);
  }
  const verified = txtOk && dnsOk;
  await query(`UPDATE newspaper_domains SET txt_ok = ?, dns_ok = ?, status = ?, last_error = ?, last_checked_at = NOW(),
    verified_at = IF(? AND verified_at IS NULL, NOW(), verified_at) WHERE id = ?`,
  [txtOk ? 1 : 0, dnsOk ? 1 : 0, verified ? 'verified' : (row.status === 'verified' ? 'failed' : 'pending'), errors.join(' · ').slice(0, 500) || null, verified ? 1 : 0, row.id]);
  return one('SELECT * FROM newspaper_domains WHERE id = ?', [row.id]);
}

/** Re-check custom domains that are still waiting for DNS (run hourly). */
export async function recheckPendingDomains() {
  const rows = await query("SELECT * FROM newspaper_domains WHERE kind = 'custom' AND status <> 'verified' AND created_at > DATE_SUB(NOW(), INTERVAL 14 DAY)");
  for (const r of rows) await checkDomain(r).catch(() => {});
  return rows.length;
}

/** Which active newspaper (if any) a host name belongs to. */
export async function newspaperForHost(host) {
  const d = normalizeDomain(host);
  if (!d || d === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(d)) return null;
  return one(`SELECT u.id, u.name, u.newspaper_name, u.status, nd.domain FROM newspaper_domains nd JOIN users u ON u.id = nd.user_id
    WHERE nd.domain = ? AND nd.status = 'verified' AND u.role = 'admin'`, [d]);
}

/** Base URL for links in emails: the newspaper's primary verified domain, else the platform URL. */
export async function baseUrlFor(userId, fallback) {
  let r = null;
  try {
    r = userId ? await one("SELECT domain FROM newspaper_domains WHERE user_id = ? AND status = 'verified' ORDER BY is_primary DESC, id LIMIT 1", [userId]) : null;
  } catch (e) {
    console.warn('[domains]', e.message);
  }
  return r ? `https://${r.domain}` : String(fallback).replace(/\/$/, '');
}
