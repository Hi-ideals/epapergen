// Platform email over SMTP (settings managed by the super admin). Every attempt is logged.
import nodemailer from 'nodemailer';
import { query } from '../db.js';
import { config } from '../config.js';
import { getSetting, SMTP_DEFAULTS, GENERAL_DEFAULTS, decrypt } from './platform.js';
import { baseUrlFor } from './domains.js';

export async function smtpSettings() {
  const s = await getSetting('smtp', SMTP_DEFAULTS);
  return { ...s, notify: { ...SMTP_DEFAULTS.notify, ...(s.notify || {}) } };
}

function transportFor(s) {
  return nodemailer.createTransport({
    host: s.host,
    port: Number(s.port) || 587,
    secure: !!s.secure, // true for port 465, false for 587 (STARTTLS)
    auth: s.user ? { user: s.user, pass: decrypt(s.pass) } : undefined,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });
}

async function log(to, subject, template, status, error) {
  try {
    await query('INSERT INTO email_logs (to_email, subject, template, status, error) VALUES (?,?,?,?,?)',
      [to, subject.slice(0, 255), template || null, status, error ? String(error).slice(0, 1000) : null]);
  } catch (e) { console.warn('[mail] could not write email log:', e.message); }
}

/**
 * Send one email. Throws when `throwOnError` (used by "Send test email"); otherwise failures are
 * logged and reported in the return value so a missing SMTP setup never breaks the action itself.
 */
export async function sendMail({ to, subject, html, text, template, settings, throwOnError = false }) {
  const s = settings || (await smtpSettings());
  if (!s.host || !s.fromEmail) {
    const err = 'SMTP is not set up (Super admin → Email / SMTP)';
    if (throwOnError) throw new Error(err);
    return { sent: false, error: err };
  }
  if (!settings && !s.enabled) return { sent: false, error: 'Platform email is switched off' };
  try {
    const info = await transportFor(s).sendMail({
      from: s.fromName ? `"${s.fromName.replace(/"/g, '')}" <${s.fromEmail}>` : s.fromEmail,
      to, subject, html, text: text || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    });
    await log(to, subject, template, 'sent');
    return { sent: true, id: info.messageId };
  } catch (e) {
    await log(to, subject, template, 'failed', e.message);
    if (throwOnError) throw e;
    console.warn(`[mail] ${template || 'email'} to ${to} failed:`, e.message);
    return { sent: false, error: e.message };
  }
}

// ------------------------------------------------------------------ templates
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'never');

async function layout(title, bodyHtml, button) {
  const g = await getSetting('general', GENERAL_DEFAULTS);
  const name = esc(g.platformName || 'E-Paper Designer');
  const btn = button
    ? `<p style="margin:26px 0"><a href="${esc(button.url)}" style="background:linear-gradient(90deg,#4f46e5,#db2777);color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700;display:inline-block">${esc(button.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
  <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(15,23,42,.08)">
    <tr><td style="background:linear-gradient(90deg,#312e81,#7c3aed,#db2777);padding:20px 28px;color:#fff;font-size:20px;font-weight:800">${name}</td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 14px;font-size:21px">${esc(title)}</h1>
      <div style="font-size:15px;line-height:1.6;color:#334155">${bodyHtml}</div>${btn}
    </td></tr>
    <tr><td style="padding:16px 28px;background:#f8fafc;color:#94a3b8;font-size:12px">${g.supportEmail ? `Questions? Write to ${esc(g.supportEmail)}.` : 'This is an automatic message.'}</td></tr>
  </table></td></tr></table></body></html>`;
}

// sign-in link: the newspaper's own domain when it has a verified one
const loginUrl = async (user) => `${await baseUrlFor(user?.id, config.clientUrl)}/login`;

const mailsRaw = {
  async welcome(user, password, plan) {
    const html = await layout(`Welcome, ${user.name}!`, `
      <p>Your newspaper account${user.newspaper_name ? ` for <b>${esc(user.newspaper_name)}</b>` : ''} is ready.</p>
      <table cellpadding="6" style="background:#f8fafc;border-radius:10px;font-size:14px">
        <tr><td style="color:#64748b">Email</td><td><b>${esc(user.email)}</b></td></tr>
        ${password ? `<tr><td style="color:#64748b">Password</td><td><b>${esc(password)}</b></td></tr>` : ''}
        <tr><td style="color:#64748b">Plan</td><td><b>${esc(plan?.name || 'No plan')}</b></td></tr>
        <tr><td style="color:#64748b">Valid until</td><td><b>${fmtDate(user.plan_expires_at)}</b></td></tr>
      </table>
      ${password ? '<p>Please change the password after your first sign-in.</p>' : ''}`, { url: await loginUrl(user), label: 'Sign in' });
    return sendMail({ to: user.email, subject: 'Your e-paper account is ready', html, template: 'welcome' });
  },
  async status(user, active) {
    const html = await layout(active ? 'Your account is active again' : 'Your account has been deactivated', active
      ? '<p>You can sign in and work on your e-paper again.</p>'
      : '<p>Your account has been switched off by the platform administrator, so you cannot sign in at the moment. Please contact us if you think this is a mistake.</p>',
    active ? { url: await loginUrl(user), label: 'Sign in' } : null);
    return sendMail({ to: user.email, subject: active ? 'Account activated' : 'Account deactivated', html, template: 'status' });
  },
  async plan(user, plan) {
    const html = await layout('Your subscription was updated', `
      <p>Your newspaper is now on the <b>${esc(plan?.name || 'No plan')}</b> plan.</p>
      <p>Valid until: <b>${fmtDate(user.plan_expires_at)}</b></p>`, { url: await loginUrl(user), label: 'Open the designer' });
    return sendMail({ to: user.email, subject: `Plan: ${plan?.name || 'updated'}`, html, template: 'plan' });
  },
  async expiry(user, plan, days) {
    const html = await layout(days <= 0 ? 'Your subscription has expired' : `Your subscription ends in ${days} day${days === 1 ? '' : 's'}`, `
      <p>The <b>${esc(plan?.name || '')}</b> plan for ${esc(user.newspaper_name || 'your newspaper')} ${days <= 0 ? 'has expired' : `expires on <b>${fmtDate(user.plan_expires_at)}</b>`}.</p>
      <p>${days <= 0 ? 'You can still sign in and see your work, but new stories, pages and PDF exports are paused until it is renewed.' : 'Renew in time to keep publishing without interruption.'}</p>`);
    return sendMail({ to: user.email, subject: days <= 0 ? 'Subscription expired' : `Subscription ends in ${days} day(s)`, html, template: 'expiry' });
  },
  async passwordReset(user, url) {
    const html = await layout('Reset your password', `
      <p>Someone (hopefully you) asked to reset the password for <b>${esc(user.email)}</b>.</p>
      <p>The link works for 60 minutes. If you did not ask for this, ignore this email.</p>`, { url, label: 'Choose a new password' });
    return sendMail({ to: user.email, subject: 'Reset your password', html, template: 'password-reset' });
  },
  async test(to, settings) {
    const html = await layout('SMTP works!', '<p>This test email was sent from the super admin panel. Platform emails (welcome, plan changes, reminders, password reset) will be delivered with these settings.</p>');
    return sendMail({ to, subject: 'Test email from your e-paper platform', html, template: 'test', settings, throwOnError: true });
  },
};

// every email is best-effort: a problem while building or sending it is logged and reported, never thrown
// (except the SMTP test, which must show the real error)
export const mails = Object.fromEntries(Object.entries(mailsRaw).map(([k, fn]) => [k, k === 'test' ? fn : async (...a) => {
  try { return await fn(...a); } catch (e) {
    console.warn(`[mail] ${k} email could not be prepared:`, e.message);
    return { sent: false, error: e.message };
  }
}]));
