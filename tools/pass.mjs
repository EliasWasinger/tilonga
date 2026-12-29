// Is this scheduled pass a main one (records, uploads) or only a render pass? node tools/pass.mjs -> main=true|false
// GitHub drops or delays scheduled runs, so the hour of the cron line is not trusted: the first pass after each main hour does its work.
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
export const SLOTS = ['08:04', '09:37', '15:37', '20:37'], FILE = 'data/passes.json'; // UTC; the free quotas renew at 08:00
export function due(now, last) { const day = d => SLOTS.map(s => Date.parse(`${new Date(d).toISOString().slice(0, 10)}T${s}:00Z`)); const slot = [...day(now - 864e5), ...day(now)].filter(t => t <= now).pop(); return !(last >= slot); }
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { const last = fs.existsSync(FILE) ? Date.parse(JSON.parse(fs.readFileSync(FILE, 'utf8')).main) : 0, now = Date.now(), main = due(now, last); if (main) fs.writeFileSync(FILE, JSON.stringify({ main: new Date(now).toISOString() }) + '\n'); console.log(`main=${main}`); }
