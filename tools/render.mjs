// Renders one video, checks it and leaves it in out/final: node tools/render.mjs <id> <es|en>
// Same command on this PC and on a cloud GPU. Frames already on disk are kept, so a run that stopped goes on where it was.
import fs from 'node:fs'; import { execFileSync, spawnSync } from 'node:child_process'; import { read, finalFile, srt, missingVoices } from './lib.mjs';
const [id, lang] = process.argv.slice(2), item = read('data/queue.json').items.find(i => i.id === id); if (!item || !/^(es|en)$/.test(lang || '')) throw Error('usage: render.mjs <id in data/queue.json> <es|en>'); if (missingVoices(id, lang).length) throw Error('voices missing: ' + missingVoices(id, lang));
const [w, h] = item.size.split('x'), q = `lang=${lang}&w=${w}&h=${h}&mb=3`, dir = `out/render/${id}-${lang}`, out = finalFile(id, lang), node = (...a) => execFileSync(process.execPath, a, { stdio: 'inherit' }); fs.mkdirSync('out/final', { recursive: true }); fs.mkdirSync(dir, { recursive: true });
// JPEG pictures use the BT.601 colour matrix and HD video BT.709: without converting, everything turns orange.
// Frames of an older version of the scene are never mixed with new ones.
const stampOf = () => ['engine', `voices/${id}/${lang}`].flatMap(d => fs.readdirSync(d).map(f => `${d}/${f}`)).concat(`episodes/${id}.json`).filter(f => fs.statSync(f).isFile()).reduce((s, f) => { for (const b of fs.readFileSync(f)) s = Math.imul(s ^ b, 16777619) >>> 0; return s; }, 2166136261).toString(16), sf = `${dir}/version.txt`, v = stampOf(); if (fs.existsSync(sf) && fs.readFileSync(sf, 'utf8') !== v) { for (const f of fs.readdirSync(dir)) fs.unlinkSync(`${dir}/${f}`); } fs.writeFileSync(sf, v);
node('tools/film.mjs', 'frames', item.scene, q, dir, '0', '1', '7200');
if (spawnSync('ffmpeg', ['-version']).status === 0) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%05d.jpg`, '-i', `${dir}/audio.wav`, '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
else node('tools/film.mjs', 'join', item.scene, q, dir, out);
fs.writeFileSync(finalFile(id, lang, 'srt'), srt(id, lang, read(`${dir}/says.json`)));
node('tools/gate.mjs', id, lang);
