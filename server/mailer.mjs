// Sends email through your email provider's SMTP settings (from .env).
import nodemailer from 'nodemailer';

export function mailConfigured(env) {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export async function sendMail(env, message) {
  if (!mailConfigured(env)) return { sent: false, reason: 'email not set up in .env' };
  const port = Number(env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
  });
  await transport.sendMail({ from: env.MAIL_FROM || env.SMTP_USER, ...message });
  return { sent: true };
}
