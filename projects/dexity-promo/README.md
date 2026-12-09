# Dexity promo (59 s, 16:9, 4K)

A SaaS-style marketing film for Dexity, made with the `saas-animation` workflow (see [docs/saas-animation.md](../../docs/saas-animation.md)). The whole picture is one HTML page animated in code and rendered frame by frame in headless Chrome. The music is synthesised. The only generated media is the ElevenLabs voiceover.

Watch the result: [samples/dexity-promo.mp4](../../samples/dexity-promo.mp4) (1080p copy of the 4K master).

## Files

| Path | What it is |
|---|---|
| `script.md` | Final voiceover script (9 lines) |
| `storyboard/` | The approved storyboard (HTML and PNG) |
| `build/dexity-promo.html` | The animation. Open it in Chrome to scrub through it; `window.renderAt(t)` draws time `t` |
| `build/contact_sheet.py` | Builds a contact sheet from rendered stills, for checking frames by eye |
| `build/assets/` | Dexity logo files. Instructor photos and company logos are not in git (see below) |
| `voice/tts.py` | Generates the 9 voice lines with ElevenLabs (voice "Courtney") |
| `audio/music.py` | Synthesises the 100 BPM music bed |
| `audio/mix.py` | Mixes voice, music and whooshes, ducks the music under the voice, normalises to -16 LUFS |
| `voice-choice.md` | Which voice and why |
| `asset-rights.md` | What was checked before using anything from dexity.com |
| `credits.md` | Every asset and its source |

## Assets not in this repository

The page also shows 10 instructor photos, 3 learner photos and 12 company logos taken from dexity.com. They are real people and third-party trademarks, so they are not committed. Put them in `build/assets/mentors/`, `build/assets/learners/` and `build/assets/logos/` with the file names the page expects (search `dexity-promo.html` for `assets/`). Read `asset-rights.md` before publishing anything that uses them.

## Rebuild

You need Node 18+, ffmpeg, Google Chrome, Python 3, and the `saas-animation` plugin installed in Claude Code (it provides `render.mjs`).

```bash
cd projects/dexity-promo
python3 voice/tts.py ../../.env             # writes voice/c1.mp3 ... c9.mp3 (uses ElevenLabs credits)
cd audio
python3 music.py 59.2 music.wav
python3 mix.py                              # writes mix.wav
cd ../build
caffeinate -ims node <path-to-saas-animation>/scripts/render.mjs video dexity-promo.html dexity-promo-4k.mp4 --fps 25 --scale 2 --audio ../audio/mix.wav
```

`caffeinate -ims` is macOS only; leave it out on other systems. A 4K render takes 20 to 40 minutes on an M5 Pro because camera moves are rendered with 8-sample motion blur.

## QC (v3)

1,480 frames, -16.2 LUFS, true peak -1.5 dBTP, no black or frozen stretches apart from the planned fades. Frames were checked on a one-per-second contact sheet, at transition midpoints and in a 4K close-up. The Dexity logo is on screen throughout.
