import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { stage, weekly, roomToday, status, meta, srt, read, LANGS } from '../tools/lib.mjs';
const Q = read('data/queue.json'), it = Q.items[0], now = Date.parse('2026-12-25T12:00:00Z');
test('a video moves from render to publish to done, and a done one is never repeated', () => { assert.equal(stage(it, 'es', () => false, {}), 'render'); assert.equal(stage(it, 'es', () => true, {}), 'publish'); assert.equal(stage(it, 'es', () => true, { [`${it.id}-es`]: {} }), 'done'); assert.equal(stage({ ...it, scene: 'nope' }, 'es', () => false, {}), 'needs animation'); });
test('release times: right day, right language, never one in use', () => { const slots = [{ lang: 'es', day: 5, time: '21:00' }, { lang: 'en', day: 5, time: '22:00' }], s = weekly(slots, [], 8, now); assert.deepEqual(s.map(x => [x.lang, x.at]), [['es', '2026-12-25T21:00:00.000Z'], ['en', '2026-12-25T22:00:00.000Z'], ['es', '2027-01-01T21:00:00.000Z'], ['en', '2027-01-01T22:00:00.000Z']]); assert.equal(weekly(slots, [s[0].at], 8, now).length, 3); assert.equal(weekly(slots, [], 8, Date.parse('2026-12-25T20:45:00Z'))[0].lang, 'en'); });
test('uploads are private until their time and always made for kids', () => { const s = status('public', '2027-01-01T21:00:00Z'); assert.equal(s.privacyStatus, 'private'); assert.equal(s.selfDeclaredMadeForKids, true); });
test('every queued video has clean titles in one language', () => { for (const i of Q.items) for (const l of LANGS) assert.ok(meta(i.id, l).title); });
test('subtitles never overlap and hide the acting notes', () => { const t = srt(it.id, 'en', [{ key: 'l3-bento', at: 1, len: 2 }, { key: 'l4-leo', at: 3.1, len: 1 }]); assert.match(t, /00:00:01,000 --> 00:00:03,060\nNo\. You see a lamp\./); assert.ok(!/</.test(t)); });

test('a long video never asks for voices of its own', () => { const long = { id: 'long01-crazy-day', scene: 'card', parts: ['sh04-the-toast-machine'] }; assert.notEqual(stage(long, 'en', () => false, {}), 'voices'); assert.notEqual(stage(long, 'xx', () => false, {}), 'voices'); });

import { alike } from '../tools/hear.mjs';
test('a line that says other words is found, small hearing mistakes are not', () => { assert.ok(alike('Very round.', 'I lost my orange.', 'en') < .7); assert.ok(alike('Uno, dos,', 'Uno, dos, tres... ¡estatuas!', 'es') < .7); assert.ok(alike('1 2 3 statues', 'One, two, three... statues!', 'en') > .9); assert.ok(alike('¿Pinto se movió?', '¿Bento se movió?', 'es') > .7); });
// Works on a copy: the other test files run at the same time and copy the real recordings.
test('voices recorded again have to be heard again', () => { const q = Q.items.find(i => !i.parts), home = process.cwd(), d = fs.mkdtempSync(path.join(os.tmpdir(), 'heard-')); try { for (const x of ['data', 'episodes', 'engine', `voices/${q.id}`]) fs.cpSync(x, path.join(d, x), { recursive: true }); process.chdir(d); assert.notEqual(stage(q, 'es', () => false, {}), 'listen'); fs.writeFileSync(`voices/${q.id}/es/heard.json`, JSON.stringify({ files: 'x' })); assert.equal(stage(q, 'es', () => false, {}), 'listen'); } finally { process.chdir(home); fs.rmSync(d, { recursive: true, force: true }); } });
test('the daily limit counts from 08:00 UTC, when the shared API units renew', () => { const log = { a: { uploaded_at: '2026-12-30T07:59:00Z' }, b: { uploaded_at: '2026-12-30T10:00:00Z' }, c: { uploaded_at: '2026-12-31T02:00:00Z' } }, at = t => roomToday(log, 4, Date.parse(t)); assert.equal(at('2026-12-31T07:59:00Z'), 2); assert.equal(at('2026-12-31T08:00:00Z'), 4); assert.equal(roomToday(log, 1, Date.parse('2026-12-31T03:00:00Z')), 0); });

test('numbers written in digits are compared as words', async () => {
  const { alike, words } = await import('../tools/hear.mjs');
  assert.equal(words(100, 'es'), 'cien'); assert.equal(words(25, 'en'), 'twenty five'); assert.equal(words(342, 'es'), 'trescientos cuarenta y dos');
  for (const said of ['100 dominoes', '100 Dominos']) assert.ok(alike(said, 'One hundred dominoes!', 'en') > .9, said);
  assert.ok(alike('100 fichas', '¡Cien fichas!', 'es') > .9); assert.ok(alike('200 dominoes', 'Nobody move.', 'en') < .7);
});
