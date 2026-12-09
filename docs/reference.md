# Reference

Repository layout, configuration files, supported platforms, render speed, and security.

## Repository structure
```text
short-video-maker/
├── video.py                    ★ the one command (doctor, selftest, styles, voices, script, make, list, samples, ...)
├── install.py                  setup for every OS (run by setup.sh / setup.cmd)
├── setup.sh · setup.cmd        setup launchers: macOS/Linux · Windows
├── CLAUDE.md                   project guide Claude Code reads automatically
├── .claude/commands/           slash commands: setup, video-from-script, make-video, styles, voices
├── config/
│   ├── voices.json             ElevenLabs voice registry (IDs only; default narrator)
│   ├── brand.json              company logo overlay (Dexity; on by default)
│   └── render_profiles.json    render settings per mode (scale, encoder, CRF, QC rounds)
├── styles/
│   ├── styles.json             style registry (30 styles: engine, group, use case, sample, source)
│   ├── remotion/               Remotion project: React styles (src/styles/), reels (src/mcpreel/), fonts, logo (public/brand/)
│   └── explainroo/             explainroo-engine styles (one folder per style)
├── pipeline/                   the video engine
│   ├── make_video.py           orchestrator: storyboard → finished, checked MP4
│   ├── voice_worker.py         ElevenLabs narration + Whisper checks
│   ├── script_to_storyboard.py plain script → storyboard
│   ├── engines.py              explainroo + Remotion runners, final encode
│   ├── footage.py              licensed footage search (Openverse, Wikimedia Commons) + CLIP ranking
│   ├── sound_design.py         music bed, ducking, sound effects
│   ├── qc.py …                 quality checks (balance, captionband, textcheck, known_issues)
│   ├── humanize.py · viral.py · hooks.py   script checks used by /make-video
│   ├── voices.py · doctor.py · selftest.py · feedback.py   CLI tools behind video.py
│   ├── plat.py · asr.py · ocr.py   cross-platform layer (paths, Whisper backend, OCR backend)
│   ├── bench.py                render benchmark (CPU, memory, GPU, per-step time)
│   └── reel_*.py               tools used to hand-build the three explainer reels
├── examples/
│   ├── scripts/                plain-text scripts to try
│   ├── storyboards/            storyboards behind the style previews and the overview video
│   └── reels/                  scripts, word maps and research of the three explainer reels
├── projects/
│   ├── dexity-promo/           16:9 SaaS ad made with the saas-animation skill (page, voice, music, mix, rights notes)
│   └── cinematic-3d/           Blender scene, sound and encode scripts for the 3D sample
├── samples/                    sample videos (+ styles/: one preview .mp4 and poster .jpg per style)
├── docs/                       styles gallery, storyboard format, voices, architecture, troubleshooting, diagrams, SaaS and 3D guide
├── .github/workflows/          CI: install + self-test on Windows, macOS and Linux
├── requirements.txt            .venv packages  ·  requirements-voice.txt: .venv-tts packages
├── .env.example                configuration template (copy → .env)
├── learnings.json · learnings.md   what past videos taught (updated after each video and by `video.py feedback`)
├── skills-lock.json            lock file of the Remotion agent skills (remotion-dev/skills) Claude Code uses to edit styles
├── THIRD_PARTY.md · LICENSE
└── output/                     (created, git-ignored) your videos
```

Created on your machine and git-ignored: `.env`, `.venv/`, `.venv-tts/`, `explainroo/`, `node_modules/`, `output/`.

## Configuration reference
### `.env`

| Variable | Default | Meaning |
|---|---|---|
| `ELEVENLABS_API_KEY` | (required) | Your ElevenLabs API key |
| `REMOTION_CONCURRENCY` | auto | Remotion browser tabs. Auto = `min(cores/2+1, (RAM−4 GB)/2, 10)`, halved at 4K (8 on a 15-core / 24 GB Mac, 2 on an 8 GB Mac). Set a number to override |
| `REMOTION_CHUNK` | `900` | Frames per render chunk (long videos render in chunks, then join) |
| `ASR_BACKEND` | `mlx` on Apple Silicon, else `faster-whisper` | Whisper backend |
| `WHISPER_MODEL` | `large-v3-turbo` | faster-whisper model; `small` is faster on a slow CPU |

### `config/voices.json`

`model` (ElevenLabs model, `eleven_multilingual_v2`), `final` (default voice key), `languages` (per-language voice,
`null` = default), `voices.<key>`: `name`, `voice_id`, `gender`, `age`, `accent`, `tone`, `use_case`,
`recommended_for`, `description`, `preview_url`. No voice settings are stored; an optional `settings` object, if you
add one yourself, is passed to ElevenLabs unchanged.

### `styles/styles.json`

`default` (style used when `--style` is not given) and one entry per style: `n`, `engine`, `group`, `label`, `desc`,
`best_for`, `uses`, `music`, `assets`, `sample`, `example_storyboard`, `source`, optional `qc_not_applied`.

### `pipeline/voice_config.json`

Per language (`en`, `hi`, `hl`): `cer_max`, the character error rate Whisper may hear before a take is requested again.

### Storyboard

Scenes, headlines, per-style data (items, stats, charts, maps, characters), voices (`hosts`, `narrator`) and
pronunciation hints (`say`): [docs/storyboard.md](storyboard.md).

## Platform support and verification
| | macOS (Apple Silicon) | macOS (Intel) | Windows 10/11 | Linux |
|---|---|---|---|---|
| Setup | `./setup.sh` | `./setup.sh` | `setup.cmd` | `./setup.sh` |
| Run | `python3 video.py …` | `python3 video.py …` | `py video.py …` | `python3 video.py …` |
| Whisper | mlx-whisper (GPU) | faster-whisper (CPU) | faster-whisper (CPU, or NVIDIA CUDA) | faster-whisper (CPU, or NVIDIA CUDA) |
| On-screen text check | Apple Vision (ocrmac) | Apple Vision (ocrmac) | RapidOCR | RapidOCR |
| Claude Code | native | native | native (needs Git for Windows) | native |

**How it was verified**

- **macOS (Apple Silicon M2, 8 GB):** full end-to-end videos with real ElevenLabs narration, all 27 style previews,
  the three explainer reels, `doctor` and `selftest`.
- **Windows, macOS and Linux:** the [CI workflow](../.github/workflows/selftest.yml) runs on every push: a clean install
  with `install.py`, `video.py doctor --no-key`, the CLI, and `video.py selftest` (script → storyboard, Whisper with
  word timings, OCR, explainroo, a Remotion render through headless Chromium, an ffmpeg encode). See the badge at the
  top and the [Actions tab](https://github.com/ANI-IN/short-video-maker/actions).
- **Not run in CI:** the ElevenLabs narration step and full video renders, because they need a paid API key and spend
  credits. That code is the same Python on every system; after setup, run
  `python3 video.py script examples/scripts/what-is-an-api.txt --title "Test" --mode fast` once to confirm it on your machine.

**Known platform limits**

- Without Apple Silicon or an NVIDIA GPU, the Whisper checks run on the CPU: a 60 s video's checks take a few minutes
  longer. `WHISPER_MODEL=small` in `.env` makes them faster at a small accuracy cost.
- Windows: keep the project path short (node_modules paths can exceed 260 characters). Claude Code on Windows needs
  Git for Windows.
- Linux servers without a desktop need Chromium's libraries (see [[Installation](setup.md#installation)](setup.md#linux-ubuntudebian)).

## Render speed, profiles and Apple Silicon
What the pipeline does on a Mac with Apple Silicon (detected by `pipeline/plat.py:hw()`; other systems keep the
portable path):

| Part | Apple Silicon path |
|---|---|
| Remotion composite | Auto concurrency from cores and RAM; intermediate encoded by VideoToolbox (H.264, 50 Mb/s), so Chrome gets the CPU; video cache capped at RAM/12 |
| Final encode | 1080p: libx264 (best quality per byte, preset and CRF per mode). 4K: `hevc_videotoolbox` |
| Whisper checks | MLX on the GPU |
| Footage ranking (CLIP) | PyTorch on MPS |
| OCR checks | Apple Vision, several frames at once |

Measured on an M5 Pro, before and after these settings:

| 46 s real-footage video | Before | After |
|---|---|---|
| `--mode fast` | 169.9 s | 108.5 s (65.0 s when re-rendering: footage picks are cached) |
| `--mode max` | 399.8 s | 237.8 s |
| Remotion composite alone | 83.8 s | 17.3 s |

All render settings (scale, encoder preset, CRF, QC rounds, search breadth, 4K encoder) are in
[`config/render_profiles.json`](../config/render_profiles.json).

**Measure a render yourself:**

```bash
python3 pipeline/bench.py --label my-run --out output/bench/my-run.json -- python3 video.py make examples/storyboards/edtech.json --style edtech --mode fast --allow-lint-fail --name bench
```

**Several videos:** renders use most of the machine, so run them one after another, never at the same time:

```bash
for f in my-boards/*.json; do python3 video.py make "$f" --style dev-screen --mode max --allow-lint-fail; done
```

**Known limitations**

- 30 fps only: the frame rate is fixed across the styles and checks. 60 fps would double render time for little gain on Reels.
- Homebrew's ffmpeg has no libass or drawtext, so captions are drawn by Remotion (as before).
- The footage step depends on the network (Openverse and Wikimedia): 40–100 s on the first render, cached after that.
- 4K enlarges footage photos (text and shapes are re-rendered sharp); sources below 4K stay as sharp as their originals.
- Remotion agent skills (`.agents/skills`, linked into `.claude/skills`) help Claude Code edit styles; they are not used during a render.

## Security and privacy
- **API key:** only in `.env` on your machine (git-ignored; file mode 600 when saved by `video.py voices key`). It is
  read when a request is made and never printed, logged or written to reports. Never paste it into chat.
- **What leaves your machine:** narration text to ElevenLabs; footage search words to Openverse and Wikimedia
  Commons (footage styles only); with `/make-video`, the topic and web research go through Claude Code. Rendering,
  speech checks and footage ranking are local.
- **Voices:** this repository stores voice IDs, never voice audio or models. Use only voices you may use; never clone
  someone's voice without consent.
