// Emails newspapers whose subscription is about to end (e.g. 7 days and 1 day before) and on the day
// it expires. Runs every hour; each reminder is sent once per expiry date.
import { query } from '../db.js';
import { getSetting, GENERAL_DEFAULTS } from './platform.js';
import { smtpSettings, mails } from './mailer.js';
import { planDto } from './plans.js';
import { recheckPendingDomains } from './domains.js';

export async function runExpiryReminders() {
  const smtp = await smtpSettings();
  if (!smtp.enabled || !smtp.host || !smtp.notify.expiry) return { sent: 0, skipped: 'Platform email or expiry reminders are switched off' };
  const g = await getSetting('general', GENERAL_DEFAULTS);
  const days = [...new Set([...(g.reminderDays || [7, 1]), 0])].sort((a, b) => b - a);
  const maxDays = Math.max(...days);
  const rows = await query(`SELECT u.*, p.name p_name, p.id p_id FROM users u JOIN plans p ON p.id = u.plan_id
    WHERE u.role = 'admin' AND u.status = 'active' AND u.plan_expires_at IS NOT NULL
    AND u.plan_expires_at < DATE_ADD(NOW(), INTERVAL ? DAY) AND u.plan_expires_at > DATE_SUB(NOW(), INTERVAL 1 DAY)`, [maxDays + 1]);
  let sent = 0;
  for (const u of rows) {
    const left = Math.ceil((new Date(u.plan_expires_at) - Date.now()) / 86400000);
    const due = days.find((d) => left <= d && (d > 0 ? left > 0 : true));
    if (due === undefined) continue;
    const key = new Date(u.plan_expires_at).toISOString().slice(0, 10);
    const [doneKey, doneList = ''] = String(u.reminders_sent || '').split('|');
    const done = doneKey === key ? doneList.split(',').filter(Boolean).map(Number) : [];
    if (done.includes(due)) continue;
    const r = await mails.expiry(u, planDto({ id: u.p_id, name: u.p_name }), Math.max(0, left));
    if (r.sent) {
      sent++;
      await query('UPDATE users SET reminders_sent = ? WHERE id = ?', [`${key}|${[...done, due].join(',')}`, u.id]);
    }
  }
  return { sent, checked: rows.length };
}

export function startReminderJob() {
  const run = () => runExpiryReminders().then((r) => { if (r.sent) console.log(`[reminders] ${r.sent} expiry reminder(s) sent`); })
    .catch((e) => console.warn('[reminders]', e.message))
    .then(() => recheckPendingDomains()).catch((e) => console.warn('[domains]', e.message));
  setTimeout(run, 30000).unref();
  setInterval(run, 60 * 60 * 1000).unref();
}
