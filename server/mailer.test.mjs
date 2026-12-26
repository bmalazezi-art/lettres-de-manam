// Tests real sending, over a real connection, to a pretend mail server on this computer. Nothing leaves it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { sendMail } from './mailer.mjs';

// mode: ok, badlogin, noaddress, busy, cut (the line breaks in the middle of the email), deaf (never confirms)
async function mailServer(mode) {
  const got = [];
  const sockets = new Set();
  const server = createServer((s) => {
    sockets.add(s); s.on('close', () => sockets.delete(s)); s.on('error', () => {});
    let data = null, buf = '';
    s.write('220 test\r\n');
    s.on('data', (chunk) => {
      buf += chunk.toString('latin1');
      if (data !== null) {
        if (mode === 'cut') { s.destroy(); return; }
        if (buf.includes('\r\n.\r\n')) { got.push(Buffer.from(buf, 'latin1').toString('utf8')); buf = ''; data = null; s.write('250 queued\r\n'); }
        return;
      }
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (/^EHLO/i.test(line)) s.write('250-test\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH/i.test(line)) s.write(mode === 'badlogin' ? '535 wrong password\r\n' : '235 ok\r\n');
        else if (/^MAIL/i.test(line)) s.write(mode === 'busy' ? '421 busy, later\r\n' : '250 ok\r\n');
        else if (/^RCPT/i.test(line)) s.write(mode === 'noaddress' && !/owner/.test(line) ? '550 no such person\r\n' : '250 ok\r\n');
        else if (/^DATA/i.test(line)) { data = ''; s.write('354 go on\r\n'); return; }
        else if (/^QUIT/i.test(line)) { s.write('221 bye\r\n'); s.end(); }
        else s.write('250 ok\r\n');
      }
    });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { got, env: { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(server.address().port), SMTP_USER: 'shop@example.com', SMTP_PASS: 'x', MAIL_FROM: '"Lettres de Manam" <shop@example.com>' }, stop: () => { sockets.forEach((s) => s.destroy()); server.close(); } };
}
const message = { to: 'elise@example.com', bcc: 'owner@example.com', subject: 'Votre commande · Élise', text: 'Chère Élise', messageId: '<order-1-delivery@example.com>' };
const attempt = async (mode) => { const m = await mailServer(mode); try { return { r: await sendMail(m.env, message), got: m.got }; } catch (e) { return { e }; } finally { m.stop(); } };

test('an email the provider takes is sent, with a fixed id', async () => {
  const { r, got } = await attempt('ok');
  assert.equal(r.sent, true);
  assert.equal(got.length, 1);
  assert.match(got[0], /Message-ID: <order-1-delivery@example\.com>/i);
  assert.ok(!/bcc:/i.test(got[0]), 'the customer does not see your copy');
});
test('answers go to the shop\u2019s real inbox, unless the email names someone else', async () => {
  const m = await mailServer('ok'); const env = { ...m.env, SHOP_EMAIL: 'inbox@example.com' };
  try { await sendMail(env, message); await sendMail(env, { ...message, replyTo: 'customer@example.com' }); } finally { m.stop(); }
  assert.match(m.got[0], /^Reply-To: inbox@example\.com\r$/im);
  assert.match(m.got[1], /^Reply-To: customer@example\.com\r$/im);
});
test('without settings nothing is called sent', async () => { assert.equal((await sendMail({}, message)).sent, false); });
test('a wrong password or address is final; a busy server is tried again; a cut line is uncertain', async () => {
  const kind = async (mode) => { const { e } = await attempt(mode); assert.ok(e, mode + ' must fail'); return [Boolean(e.permanent), Boolean(e.uncertain)]; };
  assert.deepEqual(await kind('badlogin'), [true, false]);
  assert.deepEqual(await kind('noaddress'), [true, false], 'your own copy being accepted does not count');
  assert.deepEqual(await kind('busy'), [false, false]);
  assert.deepEqual(await kind('cut'), [false, true]);
  const m = await mailServer('ok'); m.stop();
  const e = await sendMail(m.env, message).catch((x) => x);
  assert.deepEqual([Boolean(e.permanent), Boolean(e.uncertain)], [false, false], 'nobody there: try again later');
});
