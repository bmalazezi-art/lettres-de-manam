// Tests the real files, with the real Chrome (needs internet for the fonts; takes about a minute).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderOrder, renderThankYou, checkPdf } from './render.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'lm-print-'));
test.after(() => rmSync(out, { recursive: true, force: true }));
const order = { id: 'LM-TEST', suiteId: 'valmont', colourId: 'bordeaux', pieceIds: ['invitation', 'place'], name1: 'Éloïse', name2: 'Gëzim', weddingDate: '2027-09-25', weddingTime: '16:30', ceremony: 'Château de Test', town: 'Prizren', initials: 'É & G', guestList: 'Ana Krasniqi - 1\nŁucja Nowak - 1\nÇelik Şahin - 2' };

test('an order of several pieces: PDFs of the right size and page count, fonts inside, phone images', async () => {
  const files = await renderOrder(root, order, join(out, 'a'), ['pdf', 'png']);
  assert.deepEqual(files.map((f) => f.piece + ' ' + f.kind), ['invitation print', 'invitation phone', 'place print', 'place phone']);
  const invitation = readFileSync(files[0].path).toString('latin1');
  assert.match(invitation, /\/MediaBox\s*\[\s*0 0 360 /, '5 inches wide');
  assert.match(invitation, /\/BaseFont\s*\/[A-Z]{6}\+/, 'fonts are inside');
  assert.equal((readFileSync(files[2].path).toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length, 3, 'a place card for each of the three guests');
  const png = readFileSync(files[1].path);
  assert.equal(png.readUInt32BE(16), 1080, 'the phone image is 1080 wide');
  // The checks themselves notice what is wrong.
  const ok = checkPdf(files[0].path, { widthIn: 5, heightIn: Number(invitation.match(/\/MediaBox\s*\[\s*0 0 360 ([\d.]+)/)[1]) / 72, pages: 1 });
  assert.ok(ok.fonts > 0);
  assert.throws(() => checkPdf(files[0].path, { widthIn: 6, heightIn: 4, pages: 1 }), /instead of 6/);
  assert.throws(() => checkPdf(files[2].path, { widthIn: 3.5, heightIn: 2, pages: 2 }), /3 pages instead of 2/);
  const half = join(out, 'half.pdf'); writeFileSync(half, readFileSync(files[0].path).subarray(0, 5000));
  assert.throws(() => checkPdf(half, { widthIn: 5, heightIn: 7, pages: 1 }), /not complete/);
});

test('the Merci card for the box', async () => {
  assert.equal((await renderThankYou(root, order, join(out, 'b'))).length, 2);
});

test('without its fonts nothing is printed: it fails, to be tried again', async () => {
  process.env.LM_TEST_NO_FONTS = '1';
  try { await assert.rejects(renderOrder(root, { ...order, pieceIds: ['invitation'] }, join(out, 'c'), ['pdf']), /could not load font|ERR_|Timeout|timeout/); } finally { delete process.env.LM_TEST_NO_FONTS; }
});
