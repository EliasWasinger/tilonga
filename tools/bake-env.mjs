// Works out the reflected light on this PC and keeps it in engine/env.bin. Run again after changing the sky or the houses in look.js: node tools/bake-env.mjs
import fs from 'node:fs'; import { openScene } from './page.mjs'; const { page, close } = await openScene('sh01-hide-and-seek', 'lang=es&w=108&h=192&live=1');
const d = await page.evaluate(() => { const u = new Uint8Array(envNow().buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }); await close();
const px = Buffer.from(d, 'base64'); if (px.every(v => !v)) throw Error('the light came out black'); fs.writeFileSync('engine/env.bin', px); console.log('env.bin', px.length);
