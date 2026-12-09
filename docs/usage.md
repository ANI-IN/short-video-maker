# Making videos

Commands, options, script format, where results go, and how to add styles and voices.

## Making videos
### A. In Claude Code (recommended)

```text
/video-from-script examples/scripts/what-is-an-api.txt --style edtech
/video-from-script my-script.txt --style whiteboard --lang en --mode max --voice sarah
/make-video What is RAG in AI 60s --style edtech
/make-video Why did the Mughal empire decline 90s --style documentary-history --mode max
```

You can also paste a script straight into the chat after `/video-from-script`.

### B. From the terminal

Your own script (plain text file):

```bash
python3 video.py script examples/scripts/what-is-an-api.txt --title "What is an API" --style edtech
```

A storyboard JSON (full control over every scene; format in [docs/storyboard.md](storyboard.md)):

```bash
python3 video.py make examples/storyboards/edtech.json --style edtech --mode fast --allow-lint-fail --name api-test
```

Other commands:

```bash
python3 video.py -h            # every command
python3 video.py styles        # every style with its command
python3 video.py list          # videos made on this computer
python3 video.py feedback what-is-an-api-1125-2010 --views 12000 --likes 900 --rating good   # teach it what worked
```

### Options

| Option | Values | Default | Meaning |
|---|---|---|---|
| `--style` | any name from `video.py styles` | `edtech` | Visual style ([[Video styles](styles.md)](styles.md)) |
| `--lang` | `en`, `hi`, `hl` | `en` | English, Hindi, Hinglish (Roman captions, Devanagari voice text) |
| `--mode` | `preview`, `fast`, `max`, `cinematic` | `max` | `preview`: half resolution, quickest encode, no checks: to look before the real render. `fast`: one take, quick encode, checks without auto-fix. `max`: up to 3 takes per scene, full checks with 2 auto-fix rounds. `cinematic`: up to 5 takes, 4 fix rounds, slowest encode. On an M5 Pro a 46 s video takes ≈ 1.1 min (`fast`) / 4 min (`max`). Settings live in [`config/render_profiles.json`](../config/render_profiles.json) |
| `--resolution` | `1080`, `4k` | `1080` | `4k`: 2160×3840, rendered at 2× so text stays sharp, HEVC encoded with the Mac's hardware encoder (x264 on Windows/Linux, slower) |
| `--title` | text | required for `script` | Title; also names the output folder |
| `--name` | text | title + date-time | Output folder and file name |
| `--out` | folder | `output/<name>` | Where to write (`make`: next to the storyboard, except storyboards in `examples/`, which go to `output/<name>`) |
| `--voice` | a key from `video.py voices list` | the default voice | Narrator for this video (`script` only; storyboards use `"hosts"`) |
| `--allow-lint-fail` | flag | off | `make` only: don't stop on the hook/wording rules meant for AI-written scripts |
| `--brand` / `--no-brand` | flag | `on` | Add the company logo (Dexity, bottom-right, whole video) or leave it off. Without either flag `video.py` follows `"default"` in [`config/brand.json`](../config/brand.json): `on`, `off`, or `ask` (asks in the terminal). The logo file, size and position live there too |

### Script format

```text
# What is an *API*?
What does an API actually do? Most developers use one every day.

Two apps can't read each other's code. They need a contract.

# The *menu*
An API is the menu one app offers another:
- what you can ask for
- what you get back

Which API do you use most? Tell me in the comments.
```

- A **blank line** starts a new scene. Aim for 6–14 seconds per scene (about 15–35 words).
- The **first scene is the hook**, the **last is the call to action**.
- An optional first line `# Headline` sets the on-screen headline; `*word*` highlights a word.
- Lines starting with `- ` become numbered cards in styles that show lists.
- Length: about 2.5 words per second, so 150 words ≈ 60 s.
- Save as UTF-8 text (any editor does this; Hindi in Devanagari works).

### Region, branding and the Dexity series

- **Region:** any `"region"` other than `"india"` (e.g. `"us"`) in a storyboard turns off India-specific wording rules (rupees, Indian examples) for US
  audiences; leave it out for the default India rules.
- **Logo:** `config/brand.json` puts the Dexity logo (`styles/remotion/public/brand/dexity.png`) bottom-right on every
  video. QC ignores the logo area when it reads on-screen text. Use `--no-brand` only for personal tests.
- **Long explainers (about 5 min):** write a storyboard (see [docs/storyboard.md](storyboard.md)) and render it with one
  of the storyboard-only styles: `dev-screen` (coding), `protocol-map` (protocols/architecture), `agent-floor` (multi-agent
  systems). The three examples in `examples/storyboards/` (`rag-fundamentals`, `mcp-a2a`, `multi-agent-systems`) are the
  reference for each. A video is finished only when its QC report passes every check.
- **One render at a time:** never run two renders at once. On a laptop keep it plugged in and awake
  (macOS: prefix the command with `caffeinate -ims`); a sleeping Mac makes Remotion time out.

### What happens when you make a video

```mermaid
flowchart LR
    S[Script or topic] --> B[Storyboard]
    B --> V[ElevenLabs voice<br/>one take per scene, untouched]
    V --> W[Whisper check<br/>misheard? new take]
    W --> A[explainroo: audio master<br/>music bed, SFX, word timings]
    A --> R[Remotion: style scenes,<br/>captions, transitions]
    R --> E[ffmpeg: H.264, -15 LUFS]
    E --> Q[Quality checks<br/>auto-fix in max mode]
    Q --> O[[output/NAME/final/NAME.mp4]]
```

The 13 quality checks: caption timing, pace (reported only), word pace, clicks at joins, music level under the voice,
cut placement, pronunciation (Whisper re-hears the final mix), footage relevance, motion, frame balance, text layout,
caption band and stray text. A video that fails a check is reported as failed, with the reason, in its report.
More diagrams: [docs/diagrams/](diagrams/).

## Where outputs are stored
Everything you make goes into `output/` (git-ignored), one folder per video:

```text
output/
├── what-is-an-api-1125-2010/          one video (name = title + date-time, or --name)
│   ├── storyboard.json                the scenes, made from your script or by /make-video
│   ├── research.md, hooks.json        /make-video only: research notes, sources, hook candidates
│   ├── final/
│   │   ├── what-is-an-api-1125-2010.mp4              ← THE VIDEO (1080×1920, 30 fps, H.264 + AAC)
│   │   ├── what-is-an-api-1125-2010.cover.jpg        cover frame for Instagram/YouTube
│   │   ├── what-is-an-api-1125-2010.caption.txt      post caption + hashtags
│   │   ├── what-is-an-api-1125-2010.report.json      every QC check, timings, voice, fixes applied
│   │   ├── what-is-an-api-1125-2010.sheet.jpg        contact sheet of frames for a quick visual review
│   │   └── what-is-an-api-1125-2010.CREDITS.txt      licences of any footage used (footage styles)
│   ├── voice/en/
│   │   ├── <scene>.wav                ElevenLabs narration per scene, exactly as delivered (edge silence trimmed)
│   │   ├── takes/                     every take received, including ones Whisper rejected
│   │   └── voice_qc.json              what Whisper heard per take, which take was used
│   ├── footage/                       downloaded licensed photos/clips (footage styles)
│   └── work/
│       ├── mix-en.wav                 final audio: voice + ducked music + sound effects
│       ├── mix-voice.wav              voice stem
│       ├── music-ducked.wav           music bed after ducking
│       ├── composite-en.mp4           picture before the final encode
│       └── pipeline-en.log            full log of the run
├── voice-tests/                       clips from `video.py voices test`
├── scripts/                           scripts you pasted into /video-from-script
└── .cache/                            ElevenLabs takes and footage cache (safe to delete; keeping it saves credits)
```

`python3 video.py list` prints every finished video with its path. Delete a video's folder to remove it.

## Adding new styles and voices
### A new voice

- **From your ElevenLabs account** (a voice you designed, or a Voice Library voice you added to *My Voices*): copy its
  ID (Voices → ⋯ → *Copy voice ID*), then
  ```bash
  python3 video.py voices add AbCdEfGhIjKlMnOpQrSt --name "My narrator"
  python3 video.py voices use my-narrator
  ```
- **By hand:** add an entry to `config/voices.json` (`name`, `voice_id`, `gender`, `accent`, `description`, ...).
- Only use voices you have the right to use, and never clone a real person's voice without their consent.

### A new style

1. **Remotion style** (effects and designed layouts): create `styles/remotion/src/styles/MyStyle.tsx` exporting a
   `StyleDef` (`Scene`, optional `Background`, `Overlay`, `captions`), and register it in
   `styles/remotion/src/styles/index.ts`. [`EdTech.tsx`](../styles/remotion/src/styles/EdTech.tsx) is a complete example.
   **explainroo style** (drawn and data looks): copy a folder in `styles/explainroo/`, export `scene(s, sc, ctx)` from
   `style.js`, and set theme and transition in `config.json`. Helpers: `styles/explainroo/_lib.js`.
2. Add an entry to [`styles/styles.json`](../styles/styles.json) (fields listed in its `_about` line).
3. Preview it live while you work: `cd styles/remotion && npx remotion studio`.
4. Render its sample (uses credits once): `python3 video.py samples my-style`.
5. Regenerate the gallery: `python3 video.py styles-doc`.

Or ask Claude Code: *"Add a new style called retro-poster based on EdTech.tsx with a cream background and red
headlines, then render its sample."* Details: [docs/styles.md § Add a style](styles.md#add-a-style).

## FAQ
**Can I use it without ElevenLabs?** No. All narration is ElevenLabs; everything else runs locally.

**Can I use it without Claude Code?** Yes for your own scripts (`python3 video.py script …`). Writing scripts from a
topic (`/make-video`) needs Claude Code.

**How long does a video take?** On an 8 GB M2: fast mode 3–5 minutes per 60 s, max mode 10–15 minutes.

**Hindi and Hinglish?** `--lang hi` (Devanagari) or `--lang hl` (Roman captions; `/make-video` writes the Devanagari
voice text for you). Pick a voice that sounds natural in Hindi: test it with `video.py voices test`.

**Can I post the videos commercially?** Check your ElevenLabs plan's licence (paid plans include commercial use),
Remotion's licence (free for individuals and small companies; see THIRD_PARTY.md) and each footage item's licence in
`CREDITS.txt`.

**Why two Python environments?** Whisper (MLX or faster-whisper) and PyTorch pin different library versions; keeping
them apart avoids conflicts.
