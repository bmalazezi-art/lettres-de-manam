// Sends email through your email provider's SMTP settings (from .env).
import { PassThrough } from 'node:stream';
import nodemailer from 'nodemailer';
import { permanent } from './jobs.mjs';

// EMAIL=off in .env: the shop is open without email for now, and sends nothing even if the SMTP lines are filled in.
export function mailConfigured(env) {
  return env.EMAIL !== 'off' && Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

// Sends one email. { sent: true } means your provider accepted it for the recipient. That is the most a
// shop can know: whether it then lands in the inbox is up to the recipient's own provider.
// Throws when it was not accepted. error.permanent: trying again won't help. error.uncertain: it may have left.
export async function sendMail(env, message) {
  if (!mailConfigured(env)) return { sent: false, reason: 'email not set up in .env' };
  const port = Number(env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    // On any other port the connection must switch to encryption before the password is sent
    // (except to a mail server on this same computer, which only tests use).
    requireTLS: port !== 465 && !/^(localhost|127\.0\.0\.1)$/.test(env.SMTP_HOST),
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 20e3, greetingTimeout: 20e3, socketTimeout: 90e3,
    disableUrlAccess: true
  });
  let started = false; // did the email's text start to leave?
  transport.use('stream', (mail, done) => { mail.message.transform(() => { started = true; return new PassThrough(); }); done(); });
  try {
    // The emails say "reply to this email": an answer must reach the shop's real inbox, also when MAIL_FROM is an
    // address that only sends (such as orders@ at the shop's own domain).
    const info = await transport.sendMail({ from: env.MAIL_FROM || env.SMTP_USER, replyTo: env.SHOP_EMAIL || undefined, ...message });
    const to = String(message.to || '').toLowerCase();
    if (!(info.accepted || []).some((a) => String(a.address || a).toLowerCase() === to)) throw permanent('The email provider refused the recipient\u2019s address.');
    return { sent: true, messageId: info.messageId };
  } catch (e) {
    if (e.permanent) throw e;
    const code = Number(e.responseCode) || 0;
    if (e.code === 'EAUTH') throw permanent('The email provider refused the sign-in (SMTP_USER / SMTP_PASS in .env). ' + (e.response || ''));
    if (code >= 500) throw permanent(`The email provider refused the email (${code}). ` + (e.response || ''));
    if (started && !code) e.uncertain = true;
    throw e;
  } finally { transport.close(); }
}
