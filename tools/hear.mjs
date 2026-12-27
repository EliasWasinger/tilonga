// Listens to every recorded line on its own and compares it with the script: node tools/hear.mjs <story,story...> <es|en> [who,who]
// Ends with an error when a line does not say its text (a take cut in the wrong place moves the words to the next line). One small request per line, on the light models, which have their own free quota. Needs GEMINI_API_KEY.
import fs from 'node:fs'; import { read } from './lib.mjs';
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'], RATE = 24000, HOP = 240, wait = ms => new Promise(r => setTimeout(r, ms));
export const wav = pcm => { const h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
// [from, to] byte ranges of the spoken parts, separated by pauses of at least `gap` hundredths of a second
export function chunks(pcm, gap = 22) {
  const e = []; for (let i = 0; i + HOP * 2 <= pcm.length; i += HOP * 2) { let q = 0; for (let k = 0; k < HOP * 2; k += 2) q += (pcm.readInt16LE(i + k) / 32768) ** 2; e.push(Math.sqrt(q / HOP)); }
  const th = Math.max(...e) * .03, out = []; let s = -1, last = -1; e.forEach((v, i) => { if (v <= th) return; if (s >= 0 && i - last > gap) { out.push([s, last]); s = i; } if (s < 0) s = i; last = i; }); if (s >= 0) out.push([s, last]);
  return out.filter(([a, b]) => b - a >= 6).map(([a, b]) => [Math.max(0, a - 5) * HOP * 2, Math.min(pcm.length, (b + 9) * HOP * 2)]);
}
// 0..1: how much of the line was heard. Spelling, accents and drawn-out sounds do not count.
const NUM = { es: ['cero', 'uno', 'dos', 'tres'], en: ['zero', 'one', 'two', 'three'] };
const plain = (t, lang) => t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[0-3]/g, d => ` ${NUM[lang][d]} `).normalize('NFD').replace(/[^a-z ]/g, '').replace(/(.)\1+/g, '$1').replace(/ +/g, ' ').trim();
export function alike(said, text, lang = 'es') { const a = plain(said, lang), b = plain(text, lang); let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = n; } return 1 - row[b.length] / Math.max(a.length, b.length, 1); }
const spent = new Set();
export async function hear(pcm, lang) { const body = JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: wav(pcm).toString('base64') } }, { text: `Transcribe this short ${lang === 'es' ? 'Spanish' : 'English'} cartoon line. Write only the words that are said, all of them, without comments.` }] }], generationConfig: { temperature: 0 } });
  for (let n = 0; n < 5; n++) { for (const m of MODELS) { if (spent.has(m)) continue; const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(40000) }).catch(e => ({ status: e.name, text: () => '' })), t = await r.text(); if (r.status === 200) return (JSON.parse(t).candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim(); if (r.status === 404 || (r.status === 429 && /PerDay/.test(t))) { spent.add(m); console.log('no more', m, r.status); } } if (spent.size === MODELS.length) break; await wait(20000); }
  throw Error('the listening service did not answer'); }
if (process.argv[1]?.endsWith('hear.mjs')) { const [ids, lang, only] = process.argv.slice(2); let bad = 0;
  for (const id of ids.split(',')) for (const l of read(`episodes/${id}.json`).lines) for (const w of l.who) if (!only || only.split(',').includes(w)) { const said = await hear(fs.readFileSync(`voices/${id}/${lang}/${l.id}-${w}.wav`).subarray(44), lang), k = alike(said, l[lang], lang); if (k < .7) bad++; console.log(k < .7 ? 'BAD ' : 'ok  ', k.toFixed(2), `${id}/${lang}/${l.id}-${w}`, JSON.stringify(l[lang]), '->', JSON.stringify(said)); await wait(1500); }
  console.log(bad ? `${bad} lines do not say their text` : 'every line says its text', ids, lang); if (bad) process.exitCode = 1; }
