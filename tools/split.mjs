// Splits one take per character (lines separated by pauses) into one WAV per line.
import fs from 'node:fs'; 
// Caps pauses inside a line at 0.5 s so the comic timing stays tight.
const squeeze = (pcm, hop, th) => { const out = [], n = hop * 2; let run = 0; for (let i = 0; i < pcm.length; i += n) { const f = pcm.subarray(i, i + n); let q = 0; for (let k = 0; k + 1 < f.length; k += 2) q += (f.readInt16LE(k) / 32768) ** 2; run = Math.sqrt(q / hop) > th ? 0 : run + 1; if (run <= 50) out.push(f); } return Buffer.concat(out); };
// Where the take is silent. cand: the pauses that may separate two lines.
function scan(b) {
  let p = 12, sr = 24000, at = 44, size = b.length - 44;
  while (p + 8 <= b.length) { const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4); if (id === 'fmt ') { sr = b.readUInt32LE(p + 12); if (b.readUInt16LE(p + 10) !== 1 || b.readUInt16LE(p + 22) !== 16) throw Error('need 16-bit mono'); } if (id === 'data') { at = p + 8; size = Math.min(n, b.length - at); break; } p += 8 + n + (n & 1); }
  const n = size >> 1, hop = Math.round(sr * .01), rms = [];
  for (let i = 0; i + hop <= n; i += hop) { let q = 0; for (let k = 0; k < hop; k++) q += (b.readInt16LE(at + 2 * (i + k)) / 32768) ** 2; rms.push(Math.sqrt(q / hop)); }
  const th = Math.max(...rms) * .025, on = rms.map(v => v > th), a = on.indexOf(true), z = on.lastIndexOf(true), gaps = [];
  for (let i = a, s = -1; i <= z; i++) { if (!on[i] && s < 0) s = i; if (on[i] && s >= 0) { gaps.push([s, i]); s = -1; } }
  return { sr, at, n, hop, th, on, a, z, gaps, cand: gaps.filter(g => g[1] - g[0] >= 20) }; }
// The pieces between those pauses, as 16-bit sound, to hear what each one says.
export function pieces(b) { const { at, n, hop, a, z, cand } = scan(b); return [...cand, [z + 1]].map((g, i) => b.subarray(at + 2 * Math.max(0, (i ? cand[i - 1][1] : a) - 4) * hop, at + 2 * Math.min(n, (g[0] + 8) * hop))); }
// Which pauses end a line, from the words heard in each piece: an actor may stop inside a line for longer than between two lines. like(said, text): 0..1
export function align(said, texts, like) { const memo = {}, best = (k, i) => { const key = k + ':' + i; if (memo[key]) return memo[key]; if (k === texts.length - 1) return memo[key] = [like(said.slice(i).join(' '), texts[k]), []]; let r = [-Infinity, []];
    for (let j = i + 1; j <= said.length - (texts.length - 1 - k); j++) { const [v, rest] = best(k + 1, j), t = v + like(said.slice(i, j).join(' '), texts[k]); if (t > r[0]) r = [t, [j - 1, ...rest]]; } return memo[key] = r; }; return best(0, 0)[1]; }
// ids: [{id, text}] in the order they are spoken. ends: numbers of the pauses that end a line (align); without them they are guessed from the lengths.
export function split(b, ids, dst, ends) { const who = ids[0].id, { sr, at, n, hop, th, on, a, z, gaps, cand } = scan(b);
  // Choose the cuts whose line durations best fit the text lengths, preferring long pauses.
  const chars = ids.reduce((x, l) => x + l.text.length + 4, 0), voiced = on.filter(Boolean).length;
  const speech = (x, y) => { let c = 0; for (let k = x; k < y; k++) c += on[k]; return Math.max(1, c); };
  const cost = (k, x, y) => Math.log(speech(x, y) / (voiced * (ids[k].text.length + 4) / chars)) ** 2;
  const memo = {}, best = (k, x, c0) => { const key = k + ':' + x; if (memo[key]) return memo[key]; if (k === ids.length - 1) return memo[key] = [cost(k, x, z + 1), []]; let b = [Infinity, []];
    for (let c = c0; c < cand.length; c++) { const [v, rest] = best(k + 1, cand[c][1], c + 1), t = v + cost(k, x, cand[c][0]) - Math.min(120, cand[c][1] - cand[c][0]) / 150; if (t < b[0]) b = [t, [cand[c], ...rest]]; } return memo[key] = b; };
  const cut = ends ? ends.map(i => cand[i]) : best(0, a, 0)[1]; if (cut.length !== ids.length - 1) throw Error('not enough pauses for ' + who);
  console.log(who); cut.forEach((g, i) => { const lo = i ? cut[i - 1][1] : a, hi = cut[i + 1]?.[0] ?? z, near = gaps.filter(q => q[0] > lo && q[1] < hi && q !== g), top = Math.max(0, ...near.map(q => q[1] - q[0])); if (g[1] - g[0] < top * .7) console.log(`  CHECK the cut after ${ids[i].id}: pause ${g[1] - g[0]}0 ms, but a nearby one lasts ${top}0 ms`); });
  let s = a; ids.forEach((l, i) => { const e = i < cut.length ? cut[i][0] : z + 1, from = Math.max(0, s - 4) * hop, to = Math.min(n, (e + 8) * hop), pcm = squeeze(b.subarray(at + from * 2, at + to * 2), hop, th), h = Buffer.alloc(44);
    h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync(`${dst}/${l.id}.wav`, Buffer.concat([h, pcm])); console.log(' ', l.id, ((s * hop) / sr).toFixed(2) + '-' + ((e * hop) / sr).toFixed(2) + 's', l.text); if (cut[i]) s = cut[i][1]; });
}
