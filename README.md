# Tilonga
Original animated series drawn in code (three.js). See [PLAN.md](PLAN.md).

| Step | Command |
|---|---|
| Scripts to episode data | `node tools/compile.mjs` |
| Voices (needs GEMINI_API_KEY) | `node tools/voices.mjs <episode> en,es` or the Voices workflow |
| Contact sheet of a scene | `node tools/sheet.mjs <scene> out/s.jpg "lang=es&w=960&h=540" 1,2,3` |
| Storyboard of a scene | `node tools/board.mjs <scene> out/s.jpg "lang=es&w=540&h=960&mb=2" 1,2,3` |
| Beat times | `node tools/times.mjs <scene> es` |
| Render + checks of one video | `node tools/render.mjs <id> es` (frames on disk are reused; scenes changed since are redone) |
| Listening check | `node tools/listen.mjs <file.wav>` |

## Production line
`data/queue.json` lists the videos and the weekly release times (UTC). What each one needs is worked out from the files, so running a step twice never repeats it.

1. **Voices**: `voices.mjs`, 10 free requests a day; what is missing goes on the next day.
2. **Render**: on a Kaggle GPU (`tools/kaggle`; sent again after 3 hours in the queue) or on the PC with `node tools/flow.mjs pc --store`. About 3 minutes per video on an RTX 5060.
3. **Gate** (`gate.mjs`): distinct pictures, black or still stretches, size, length, loudness, every line heard, titles in one language. A video that fails is not stored or uploaded.
4. **Storage**: private release `videos` (mp4, srt, report).
5. **Upload**: private with a release time, made for kids, subtitles; refuses any channel not called like `channel_title`; takes over a video uploaded by a run that died.
6. **Check**: next pass looks at the uploaded videos and repairs or reports.

`.github/workflows/flow.yml` runs it 3 times a day once the variable `AUTO` is `true`; it uploads only when `AUTO_PUBLISH` is also `true`. State: `node tools/flow.mjs status`; dry run: `node tools/flow.mjs publish --plan`.
Tests: `node --test tests/*.test.mjs`, `python3 tests/cloud_test.py`, `python3 tests/workflow_test.py`.

**New video:** script in `scripts/`, directed lines in `episodes/<id>.json` (with `act`; `compile.mjs` then leaves the file alone), scene `engine/<id>.js` built on `stage.js` (see `sh01-hide-and-seek.js`), texts in `data/meta.json`, entry in `data/queue.json`. Animating the scene is the only step not automatic.

## Engine
- `plush.js` fur, joints, eyes; `mats.js` textures; `cast.js` characters; `rig.js` motion; `set-rooftop.js` and `set-plaza.js` sets (the square, Leo's wheelchair); `stage.js` camera, motion blur and export for a scene; `look.js` light and lens; `sound.js` music, effects, voices.
- A scene is a file like `engine/button2.js`: timings from the voices, `pose(t)` per character, camera shots, sound cues.
- Voice lines take an `act` note and tags such as `<gasp>`, `<giggle>`, `<short pause>`. Free limit: 10 requests a day per model.
- Older first test: `test-button.js` (made for the previous engine, no longer matches it).

### Faces and hands
- The mouth is part of the head mesh (`MOUTHV` in `plush.js`): a fold that opens, with jaw, corners, cheeks, hollow, teeth and tongue. Controls: `talk`, `wide` (-1 round, 1 wide), `smile`, `sneer`, `soft` (scales the opening for whispers).
- Hands: `lc`/`rc` curl the fingers, `lp`/`rp` keep the index straight, `reach`/`reachR` stretch an arm (Pip's head hides short arms).
- `rig.js` adds stressed-syllable gestures, wandering holds, eyes that lead and a second arm that arrives late. `free` (0 to 1) says how much the hands may gesture on their own.
- `faces.js` is the expression test: `node tools/sheet.mjs faces out/f.jpg "who=pip&w=720&h=560&ry=0.35" 0,1,2,3,4,5`.
- Fingers curl toward the palm (+z at rest). With `lp`/`rp` at 1 the index also grows (`uX`, constant length even if the arm stretches). Best "warning finger" pose: see `T.warn` in `button2.js`.
- Brows are laid on the head surface with `front()`; they follow the skin when they move, so they stay attached in profile.
