# Tilonga: channel plan

Animated 3D series for children aged 4 to 7, in English and Spanish. Working title.
Status 2026-12-25: third pass of the style test ("button2", 36 s) in EN and ES with sculpted 3D mouths, finger poses, speech gestures, new textures, set and acted voices. Three episodes and four Shorts written. Cloud workflows written, never run. No repository, channel or upload yet.

- [docs/reference-analysis.md](docs/reference-analysis.md): what works in Masha, PAW Patrol and Sheriff Labrador
- [docs/series-bible.md](docs/series-bible.md): world, characters, episode shape, look, voices, music
- [docs/songs.md](docs/songs.md): lyrics and music briefs
- [scripts/](scripts/): episodes 1 to 3

## 1. Decisions

| Topic | Decision | Why |
|---|---|---|
| Product | A few good episodes, not daily volume | YouTube suspends channels focused on low-quality kids content; templated, mass-produced video cannot be monetised |
| Characters | Built once in code (three.js, `engine/cast.js`), reused forever | Same face in every shot; free; nothing to install |
| Existing engine (blocky-shorts) | Same method (episode as data, frames in the cloud, checks), new plush look | Its flat blocky look is right for game jokes, not for this |
| Render | Episodes on the owner's PC; Shorts can be drawn in the cloud | Measured in section 3. Kaggle GPU for this engine is untested; Blender stays as plan B |
| Voices | Gemini TTS, one fixed voice per character (`tools/compile.mjs`) | Owner decision 2026-12-25; tested in EN and ES |
| Gemini terms | The API terms restrict services directed to under-18s; whether a finished video counts is not answered | Known and accepted by the owner; Azure is the replacement if it changes |
| Songs | ACE-Step 1.5 on Kaggle, as in the Christmas channel | Model card allows commercial use; disclose AI involvement |
| Languages | One channel, one video: English original plus a Spanish audio track, with title and description in both. Until the channel has Advanced features: separate EN and ES videos | Views and hours add up in one place. The track is added by hand in YouTube Studio (Languages); we found no API for it |
| Audience setting | Made for kids: yes, always (fixed in `tools/publish.mjs`) | YouTube requires it for content directed to children, original or not. No comments, end screens, cards, bell or personalised ads |
| Review | Automatic checks, then upload; the owner watches it on the channel | Owner decision 2026-12-25 |

## 2. How an episode is made

1. **Script** (EN and ES together) checked against the bible rules.
2. **Voices**, one line at a time with an emotion note; then transcription check against the script.
3. **Song**, three takes, pick one by ear.
4. **Scene in code:** poses, shots and sound cues per line, timed from the real voices. Check a contact sheet (`tools/sheet.mjs`) before the full render.
5. **Animation:** the scene file only says where each part wants to be (`pose(t)`); `engine/rig.js` adds springs, anticipation, walking, bending limbs, blinking, eye darts, lip shapes, loose ears and tail, and fur that trails. Smooth 30 fps with motion blur.
6. **Render** once per language, because lips and timing follow each voice. For a second audio track on the same video, the Spanish lines must be fitted to the English timing.
7. **Sound:** effects, music with gaps for punchlines, mix.
8. **Checks:** voices understood by a second model (`tools/listen.mjs`), black or frozen picture, silence, loudness (`tools/check.sh`).
9. **Shorts:** re-framed vertically from the same scenes, not cropped blindly.

## 3. Phases and gates

Each phase ends with something to see. If the gate fails, we change course before spending more.

| Phase | Output | Gate to continue |
|---|---|---|
| 0. Name and look | Name check in trademark registers; model sheets of the four characters; Bento and Pip in 3D; one finished still of the square | You like them, and a child you know can tell who is who |
| 1. Style test (DONE, second version 36 s) | "Don't Press the Button!" with voices, music and full render | You like it on a TV and on a phone |
| 2. Voice casting | Same 6 lines by 3 candidates per character, EN and ES | You choose the cast; terms of each voice confirmed in writing |
| 3. Pilot | Episode 1 complete, EN and ES, plus 4 Shorts | Two or three children watch it. Do they laugh, ask for it again, answer the question? |
| 4. Launch pack | Episodes 2 and 3, their Shorts, channel art, playlists | Channel created and authorised by you |
| 5. Season | One episode a week per language, then compilations | 90-day review below |

**Render time (measured, 1080p, 30 fps, PC with GPU).** 139 ms a frame with 2 samples; the final uses 3 to 8 samples, 200 to 290 ms a frame on average, so a 4-minute episode (7,200 frames) is about 25 to 35 minutes per language. GitHub without GPU was already 48 to 64 s a frame with the first, simpler version, so the new look is for the PC (or a Kaggle GPU, untested), not for GitHub.

## 4. Publishing

- **Launch:** three episodes on day one, so a child who likes one has another. Then one a week, same day.
- **Shorts:** two or three a week, each a complete joke. Shorts-feed viewing does not count towards the watch hours, so they bring people, not eligibility.
- **Compilations:** from episode 6, 20 to 30 minutes with new linking scenes. All three references lean on long videos or a large catalogue.
- **Titles:** the premise in simple words: "Bento Can Fly! 🎈 | Tilonga". No false or alarming titles.
- **Thumbnails:** one character, one emotion, one problem, no text.
- **YouTube Kids:** inclusion is decided by YouTube; quality rules above are the way in.
- **Season ideas after the pilot:** the longest slide, the school bell that sings, Oliva's mistake, a night without light, the smallest neighbour, Rosa's day off, the Mayor learns to swim, snow in Tilonga.

## 5. Money, honestly

- From 2027-02-01 new channels need 1,000 subscribers plus 8,000 qualified watch hours in 365 days, or 20 M qualified Shorts views in 90 days.
- 8,000 hours is about 192,000 views of 2.5 minutes each. One channel with two audio tracks reaches it once, not twice.
- One 300-channel sample puts kids and teens at a median of USD 0.33 per 1,000 views. 1 M views would be about USD 330.
- The value is in owning characters. Do not spend on merchandise before the audience exists.

## 6. 90-day review

Targets are our own starting points, not industry figures.

| Signal | Continue | Change the format | Stop |
|---|---|---|---|
| Average viewed, 4-min episode | over 50% | 35-50% | under 35% after 8 episodes |
| Still watching at 0:30 | over 70% | 55-70% | under 55% |
| Views from recommendations | growing monthly | flat | falling |
| Returning viewers | growing | flat | none |

## 7. Risks

| Risk | Answer |
|---|---|
| The 3D does not reach the quality we want | Gate 1 is 15 seconds, before any full episode |
| Taken for "AI slop" | Original scripts and models, distinct stories, low volume |
| Voices sound artificial | Short lines with acting notes; listening check; other takes |
| Too close to another series | Do-not-copy list in the analysis; name and design check in phase 0 |
| Free quotas run out | Shared calendar with the other channels; pilot before season |
| Rights unclear | Keep the licence of every model, voice, song and 3D asset in the repository |

## 8. Needs your explicit yes
Creating the public repository, the channel, Google permissions, scheduling, anything paid, any new tool (audited first).

## Sources
- Partner Program changes: https://support.google.com/youtube/answer/12843009?hl=en
- Monetisation policies: https://support.google.com/youtube/answer/1311392?hl=en
- Kids content quality: https://support.google.com/youtube/answer/10774223?hl=en
- Made for kids limits: https://support.google.com/youtube/answer/9527654?hl=en
- Multi-language audio: https://support.google.com/youtube/answer/13338784?hl=en
- Gemini API terms: https://ai.google.dev/gemini-api/terms
- Azure voices: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support
- ACE-Step 1.5: https://huggingface.co/ACE-Step/Ace-Step1.5
- Chatterbox: https://huggingface.co/ResembleAI/chatterbox
- Kids RPM sample: https://air.io/en/monetization/how-to-monetize-a-kids-youtube-channel-safely-in-2026
