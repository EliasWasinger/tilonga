// Start of a story in the square: set, rigs, clock of the lines. line(l, who, at, pan) books a voice and returns when it ends.
import { open, say } from './stage.js'; import { CAST } from './cast.js'; import { plaza } from './set-plaza.js';
export async function begin(id, cast, at) { const st = await open(id), set = plaza(); set.position.set(...at); set.userData.barrel.visible = false; const rigs = Object.fromEntries(cast.map(k => [k, CAST[k]()])); st.S.add(set, ...Object.values(rigs)); const T = {}, says = []; const line = (l, who, t, pan = 0) => { const key = `${l}-${who}`; T[l] = t; says.push({ key, who, at: t, pan }); return T[l + 'e'] = t + st.dur(key); }; return { st, S: st.S, set, rigs, T, says, line, act: (who, seed, pose, more = {}) => ({ rig: rigs[who], seed, say: say(says, who), pose, ...more }) }; }
export const cutAt = (t, ...a) => t < .02 || a.some(x => t >= x && t < x + .02);
export const steps = (a, z, v = .7, d = .15) => Array.from({ length: Math.max(0, Math.floor((z - a) / d)) }, (_, i) => ['step', a + i * d, v]);
// A point of a body part in the world
export const spot = (rig, part, l, out) => { rig.updateMatrixWorld(true); return rig.userData.J[part].localToWorld(out.set(...l)); };
