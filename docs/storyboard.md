# Storyboard schema (`output/<slug>/storyboard.json`)

One file drives voice, visuals and the languages. Every user-visible text is `{ "en": "...", "hi": "...", "hl": "..." }` (fill the
language you are making). Hindi is natural spoken Hindi in Devanagari (not a word-for-word translation). Hinglish (`hl`) is code-mixed
Hindi-English in Roman script as Indian creators caption Reels; its narration also needs `hl_voice` (below). Numbers may stay as digits on screen.
The audience is Indian by default: ₹ and lakh/crore, DD/MM dates, metric units, Indian context, correct Sanskrit/Hindi names (the gate enforces it).
`examples/storyboards/sample.json` is a complete example (one per engine family in `examples/storyboards/`).

```jsonc
{
  "title": "Short title",
  "slug": "kebab-case-slug",            // folder + file names
  "topic": "the topic as given",
  "hook_pattern": "surprising-number",   // which hook pattern was used (reported at the end)
  "region": "india",                     // default; "global" switches off the India rules for a topic about elsewhere
  "hook_candidates": { "en": [ { "hook": "Why can't ChatGPT just open your Gmail?", "format": "question", "fit": 8 }, ... ] },
                                         // REQUIRED: 4-5 distinct openings per language; the video opens with the top-ranked (score >= 79)
  // narrator voice comes from config/voices.json (the final ElevenLabs voice); optional top-level "hosts": ["<voice key or ElevenLabs voice ID>", ...] overrides it
  "scenes": [                            // 4 scenes: hook, problem, payoff, cta (more allowed)
    {
      "id": "hook",                      // a-z, 0-9, dashes; unique
      "role": "hook",                    // hook | problem | payoff | cta
      "narration": { "en": "Spoken sentence(s).", "hi": "बोले जाने वाले वाक्य।",
                     "hl": "Socho, yeh war sirf 18 din chala.",          // Hinglish, Roman: what the captions show
                     "hl_voice": "सोचो, ये वॉर सिर्फ़ 18 दिन चला।" },       // the SAME tokens in Devanagari: what the voice reads
      "say": { "Dhritarashtra": "Dhrit-a-raash-tra" },  // optional pronunciation hints: the voice reads the hint, captions keep the spelling
      "headline":  { "en": "On-screen *keywords*", "hi": "स्क्रीन पर *मुख्य* शब्द" },  // 2-6 words, *stars* = accent
      "emoji": "☕",                      // one emoji (used by remotion styles)
      "icon": "coffee",                  // a Lucide icon name (lucide.dev; check: node explainroo/bin/explainroo.js icons <word>)

      // Optional data. Give each scene what the chosen style shows (see styles/INDEX.md "uses").
      "stat":    { "value": 10, "prefix": "", "suffix": { "en": " min", "hi": " मिनट" }, "label": { "en": "...", "hi": "..." }, "decimals": 0 },
      "items":   [ { "en": "Point one", "hi": "पहला" } ],                     // 2-3 short points
      "chart":   { "type": "bar", "unit": { "en": "%", "hi": "%" }, "items": [ { "label": { "en": "A", "hi": "ए" }, "value": 30 } ] },  // or "pie"
      "steps":   [ { "date": "2019", "label": { "en": "Launch", "hi": "लॉन्च" } } ],  // timeline
      "compare": { "left":  { "title": {...}, "emoji": "😴", "points": [ {...} ] },
                   "right": { "title": {...}, "emoji": "⚡", "points": [ {...} ] } },
      "places":  [ { "name": { "en": "India", "hi": "भारत" }, "lat": 20.6, "lon": 78.9 } ]
    }
  ]
}
```

Rules:
- Never invent numbers. A `stat`/`chart` value must come from the research notes, with its source listed in `research.md`.
- Length budget (delivered pace incl. pauses): English ≈ **2.9 words/s**, Hindi ≈ **2.4 words/s**. Very short scripts run longer per word (fixed lead/tail per scene).
- Narration: short sentences of 6–14 words, spoken to one person. No `*` in narration. Write numbers the way they should be spoken ("ten minutes", "दस मिनट").

## character-story (2D cutout puppets)

Top level: the cast. A `description` drives the character generator: skin ("blue", "dusky", "fair"), headwear ("crown", "peacock feather", "turban", "helmet", "long hair", "veil"), prop ("bow", "flute", "mace", "sword", "dice", "chakra", "scroll", "lotus", "staff"), build ("strong", "slim", "tall"), age ("old", "white beard"), "woman/queen", "blind", "blindfold", "armor", "villain/scheming". `voice` is optional, per language, used when that character speaks. English: a description of the voice (`"design:An old man with a sly, raspy voice"`, designed once with Qwen3 VoiceDesign and cached in `pipeline/voices/`; old Kokoro names like `bm_george` are mapped to a matching description). Hindi: `hi_male`/`hi_female` (Voxtral) or a Maya2 speaker name (`Vasant`, `Vaidehi`, `Abhay`, … for distinct character voices). `"backend:voice"` forces a backend, e.g. `"kokoro:am_adam"`.

```jsonc
"characters": [
  { "id": "krishna", "name": { "en": "Krishna", "hi": "कृष्ण" }, "description": "blue skin, peacock feather crown, holds a flute, calm guide, royal",
    "voice": "will" }   // a key from config/voices.json, an ElevenLabs voice ID, or a short description ("gentle young man") that is mapped to a registry voice of that gender
],
```

Per scene: a `stage`. Times (`at`) are fractions of the scene's narration (0..1), so the same staging works in every language.

```jsonc
"stage": {
  "background": "court | throne-room | battlefield | forest | river | village | night",
  "camera": "push-in | pull-out | pan-left | pan-right | static",
  "set": [ { "kind": "dice-board | throne | chariot | campfire | lamp", "x": 0.5, "depth": 1 } ],
  "cast": [ { "id": "arjuna", "x": 0.28, "facing": "right", "depth": 0, "pose": "kneeling",
              "actions": [ { "at": 0.4, "pose": "despair" } ], "walk": { "from": 0.1, "to": 0.3, "at": 0.0, "dur": 0.4 } } ],
  "speaker": "krishna | narrator",
  "focus": "krishna"
}
```

Poses: standing, idle, pointing, gesturing, explaining, blessing, namaste, bowing, walking, holding, weapon-raised, drawing-bow, fighting-stance, sitting, sitting-talk, kneeling, despair, arms-raised, throwing, shocked, laughing, thinking, flute. Use 2–4 characters per scene, at `x` 0.15–0.85. `depth: 1` puts a character in the back row. Write dialogue scenes as the character speaking ("Arjuna, stand up…") with `speaker` set to that character. Narration scenes use `"speaker": "narrator"`.

## dev-screen (a software engineer's screen)

Every scene carries a `dev` block; the style draws one window per scene, timed to the narration. `cue` fields name a
word of the narration (the first word starting with it); the thing appears when that word is spoken. Without a cue,
items are spread over the scene. Example: [`examples/storyboards/rag-fundamentals.json`](../examples/storyboards/rag-fundamentals.json).

Common fields: `kind`, `step` (0-5 lights Ingest, Chunk, Embed, Store, Retrieve, Generate on the pipeline rail; -1 hides
the highlight; `rail_all: true` lights every step), `chapter` (small label above the headline).

| kind | Fields | What you see |
|---|---|---|
| `ide` | `file`, `tabs`, `code` (lines ≤ 59 chars), `type_from` (lines already on screen), `type_until` (fraction of the scene the typing may use), `symbol`, `focus` (1-based lines to highlight) + `focus_cue`, `run` (terminal lines; first is the command) + `run_cue`, `history` (earlier commands and output already in the integrated terminal, which stays open), `term_h` (panel height, default 400) | Code typed with a human cadence (auto-indent, pauses at line ends), then the cursor clicks Run and the integrated terminal streams the output |
| `terminal` | `cwd`, `cmds: [{cue, lines}]` | zsh window; each command is typed, then its output streams |
| `vectors` | `groups: [{name, color, x, y, items}]`, `points_cue`, `pair: [i, j]` + `pair_cue`, `query: {text, x, y, cue, near_cue, k, results: [[score, text]]}` | 2-D embedding plot: clusters appear, a pair of look-alikes is linked, the query lands and its nearest neighbours light up with scores |
| `diagram` | `title`, `nodes: [{label, sub, icon, cue, color, mono}]`, `groups: [{label, from, to, color}]` | Vertical pipeline drawn faintly from the start; each node lights on its cue, packets flow along the arrows |
| `chat` | `app`, `question`, `sources: [{file, text, score}]` + `sources_cue`, `answer` (`[1]` markers become citation chips) + `answer_cue`, `bad` + `bad_note`, `note`, `model`, `k`, `server` (title of the terminal tiled below), `log: [[seconds, line]]` (replaces the default server log), `log_h` | The app as a user sees it: the question is typed, passages are retrieved, the answer streams in |. A terminal under the browser shows the app's server log (request, retrieval, model call) as each happens
| `notes` | `title`, `items: [{title, body, cue, color}]` | Numbered cards, upcoming ones dimmed, that light up one by one |

Terminal and `run` lines: `!bar label` animates a progress bar, `!ok`, `!dim`, `!hi` colour a line, `!pause 0.6` waits.

**Documents on screen.** A document is data: `{file, org, title, meta, footer, pages, blocks: [{h: "1. Scope"}, {id: "opened", p: "paragraph text"}]}`,
drawn as a real page (letterhead, headings, paragraphs, page footer) in a Preview-style PDF viewer. Paragraph `id`s are
what highlights, chunk brackets and notes point at. Where it can appear:

| Field | On | What you see |
|---|---|---|
| `doc: {doc, cue/at, focus, hl: {id: colour}, hl_cue, marks: {id: {text, color, cue}}}` | `chat` | The source document opens under the chat (replacing the server log from `cue`; `at: 0` from the start), scrolled to `focus`, passages highlighted, notes such as `[1]` in the margin |
| `finder: {files, titles, total, h, select: [{cue, n}]}` | `terminal` | The docs folder in Finder (page previews as icons) tiled above the terminal; the first `n` files are selected on each cue |
| `pip: {view, place, cue, until/until_cue, h, ...}` | `ide` | A window floating over the editor. `place: low` sits over the terminal and leaves when the code runs; `high` sits over the code. `view: pdf` (`doc`, `focus`, `zoom`, `scan` + `scan_cue`/`scan_end_cue` for text extraction, `chunks: [{from, to, color, cue}]` for chunk brackets, `highlight`, `marks`), `notebook` (`cells: [{in, out, cue}]`), `table` (`cols`, `widths`, `rows`), `text` (`lines`) |
| `docs: n` (+ `doc_tag`) | `diagram` nodes, `notes` items | A small stack of page thumbnails (with a version tag) |

Don't name a field `en`, `hi` or `hl`: the pipeline reads such objects as translations. Notes longer than 4 characters sit under their paragraph, so leave a heading after it (as in the example).

## protocol-map (a living system map)

`--style protocol-map` films one continuous "world" (cards on drafting paper) with a virtual camera for the whole video,
with panels swinging in over it. Example: `examples/storyboards/mcp-a2a.json`.

Sharpness: the camera is 2D only (no CSS perspective, which resamples big layers and blurs them), and the style has
`"supersample": 2` in `styles/styles.json`, so at 1080 it renders at 2160×3840 and downscales with Lanczos. That doubles
composite time; any other text-heavy style can opt in the same way.

The **first scene** carries the world in `pm.world`:

| Field | What it is |
|---|---|
| `nodes[]` | `{id, type, x, y, w, h, c, title, sub, icon, tag}`. `type`: `agent`, `server`, `chip`, `region` (dashed area), `tile`, `bar`, `label` (`rot`, `size`), `phone` (chat), `doc`, `wall` (cracks when hidden), `fog` (hides what is behind it). `c`: `mcp`, `a2a`, `host`, `gold`, `ink`, `red`, `green`. World units are pixels at zoom 1. |
| `wires[]` | `{id, a, b, kind}`. `kind`: `mcp`, `a2a`, `host`, `red`, `mess` (grey tangle). Optional `vert`, `ax/ay/bx/by` (anchor offsets), `arc`, `wob`. |

Every scene's `pm` (all cues are spoken words, `"word#2"` for a second occurrence, or seconds):

| Field | What it does |
|---|---|
| `ch`, `kicker` | chapter colour (`mcp`, `a2a`, `both`, `intro`) and the small label above the headline |
| `cam[]` | `{cue, x, y, z, tilt, roll, sy, d}`: fly the camera so world point (x, y) sits at screen y `sy`, zoom `z`, in `d` s. The camera drifts slightly at all times and carries on across scenes. |
| `show[]` / `hide[]` | `{id, cue, stagger}`: `id` is one id, a list, or a prefix ending in `*` |
| `focus[]` | `{id, cue, until}`: glow a node or wire |
| `packets[]` | `{wire, cue, label, dir (1 or -1), c, icon, dur}`: one message travelling a wire |
| `ambient[]` | `{wire, cue, until, every, alt, labels}`: steady traffic |
| `bubbles[]` | `{node, text, cue, until, side}`: speech bubble (typing dots first) |
| `chat[]` | `{node, from: user or agent, text, cue}`: a message in a `phone` node |
| `log[]` | `{cue, p: MCP / A2A / APP, d: → or ←, text}`: a line in the wire inspector under the captions |
| `insets[]` | panels: `editor` (`code`, `insert {line, cue}`, `marks`, `schema`), `terminal` (`lines`, `!wait cue`, `lit`), `rpc` (`msgs`, `strikes`), `states` (`path`), `table` (`cols`, `rows`), `list` (`items`), `timeline` (`items`), `big` (`segs`), `card` (an Agent Card), `duo`. Each has `cue`, optional `until` and `box {x, y, w, h}`. Keep panels inside y 300 to 1400. |

Do not use the keys `en`, `hi` or `hl` anywhere inside `pm`: an object with one of them is read as a translation and
replaced by its English value. Highlights are therefore called `lit`.

## agent-floor (a live multi-agent run)

`--style agent-floor` shows agents at work on a light operations console. Example: `examples/storyboards/multi-agent-systems.json`.
A dark **run bar** (agents · tokens · cost) sits on top for the whole video, and a scrolling **run timeline** under the captions
draws every agent's activity as a live trace. Each scene carries `af`:

| key | what |
|---|---|
| `kicker`, `c` | chapter label and accent colour (`lead`, `teal`, `amber`, `rose`, `sky`, `violet`, `lime`, `red`, `green`, `slate`) |
| `blocks` | what the stage shows (below); each block has `cue`, optional `out`, `y`/`h` (stage is 1000×1070), `enter: false` to continue from the previous scene |
| `cam` | `[{cue, z, x, y, d}]` 2D zoom/pan of the stage (clipped to the stage) |
| `meter` | `[{cue, agents, tokens, cost, d}]` run-bar values, eased |
| `act` | `[{cue, until, lane 0-5, label, c}]` bars on the run timeline |
| `run` | run name in the run bar (first scene) |

Blocks: `floor` (a `lead` pane on top, up to six `workers` below; panes have `lines [{cue, k: call/res/note/warn/err/out, text}]`,
`ctx [{cue, v 0-1}]` for the context gauge, `status [{cue, s}]`, `flags`, and the lead can have `plan` and `inbox`; `flows`
carry briefs and summaries between panes) · `topo` (pattern diagram: `nodes`, `edges` with `bend`, `pulses`, `badges`,
`counters`, `hot`/`dim` windows) · `code` (light editor typed at `cps`, `lit` lines, a `term` with `cmd` and `out`) · `stat`
(`big` count-up, `bars`, `note`, `source`) · `list` · `groups` · `split` · `chips` · `table` (with `bad` cells and a `stamp`).
Small text that would be unreadable is avoided by design: panes show names, not long labels; keep log lines under ~32 characters
in worker panes. Never use the keys `en`, `hi` or `hl` inside `af` (they are read as translations).
