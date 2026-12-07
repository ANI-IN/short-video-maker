# Setup audit and upgrade report (December 2026)

Target machine: MacBook Pro M5 Pro, 24 GB unified memory, 1 TB SSD, Apple Silicon (arm64), macOS 26.5.
Measured results are in [benchmarks.md](benchmarks.md).

## 1. What was already here

**Architecture.** `video.py` is the only entry point. It runs `pipeline/make_video.py`, which goes through these steps
in order:

| Step | Tool | Runs on |
|---|---|---|
| lint | humaniser and virality checks on the script | Python |
| voice | ElevenLabs takes, checked with Whisper | MLX Whisper on the GPU |
| footage | Openverse and Wikimedia search, ranked with CLIP | torch on MPS |
| timing | explainroo: audio master and word timings | Node, ONNX Whisper |
| base | explainroo draft video | Node and Chrome |
| composite | Remotion: scenes, footage motion, dissolves, karaoke captions | headless Chrome |
| mix | music and SFX | ffmpeg |
| export | libx264 | ffmpeg |
| QC | audio, video, OCR of burned-in text, frame balance | Python, Apple Vision OCR |
| post kit | cover, contact sheet, credits, caption | Python |

There were 27 styles before this upgrade; with `dev-screen` and `protocol-map` there are 29: 11 on explainroo and 18 on Remotion. Configuration lives in `.env`, `styles/styles.json` and `config/voices.json`.

**Already well suited to Apple Silicon:**
- every binary is arm64 (Python 3.12, Node, Homebrew ffmpeg built with VideoToolbox);
- Whisper runs on MLX;
- CLIP runs on MPS;
- OCR uses Apple Vision.

**Duplicate or unnecessary dependencies:** none found. explainroo and Remotion overlap a little (both use headless
Chrome), but each does a job the other doesn't. explainroo builds the audio master and word timings, and draws 16 styles.

## 2. Bottlenecks found (measured on the stock project)

| Problem | Evidence | Fix |
|---|---|---|
| Remotion composite ran at concurrency 2, or 1 after timeouts, on a 15-core machine | composite was 49 % of a `fast` run (83.8 of 169.9 s) | auto concurrency from cores and RAM (8 here); retries at half concurrency on a Chrome timeout instead of failing |
| Remotion encoded a CRF-10 x264 intermediate that ffmpeg re-encodes anyway, competing with Chrome for CPU | CPU at 95 % while Chrome tabs waited | VideoToolbox H.264 at 50 Mb/s (VMAF 99.5 vs ProRes HQ) |
| Remotion's video cache defaulted to half of RAM (12 GB) | Remotion docs; peak RSS | capped at RAM/12 (2 GB here) |
| Footage was searched again and re-ranked on every re-render | 39–98 s per run | pick cache keyed on scenes, region, language and the footage code |
| QC ran OCR one frame at a time and decoded every frame to count them | 20.6 s per video QC round | parallel OCR; ffprobe counts packets |
| A layout-only QC failure (frame balance) triggered a full blind re-render that cannot change the result | extra `max` rounds with identical output | layout-only failures stop the retry loop and are reported |
| explainroo's first-use model download restarted from zero and gave up on a slow line | it failed twice at 3 MB and 8 MB of 80 MB | `install.py` downloads it with resume |
| Homebrew tools were missing from PATH when started from a GUI app | `ffmpeg` not found from the desktop app | `plat.py` adds `/opt/homebrew/bin` on macOS |

## 3. Missing capabilities, now added

| Capability | How to use it |
|---|---|
| Render profiles in one file | `config/render_profiles.json` (`preview`, `fast`, `max`, `cinematic`; `1080`, `4k`) |
| Quick preview render | `--mode preview` (half resolution, fast encode, no QC) |
| 4K output | `--resolution 4k` (2160×3840; Remotion renders at 2×, so text stays sharp; HEVC via VideoToolbox) |
| Hardware detection | `plat.hw()` (cores, performance cores, RAM, Apple Silicon, VideoToolbox) |
| Benchmark tool | `pipeline/bench.py` (wall time, per-step times, CPU, memory, GPU) |
| Screen-recording style for coding tutorials | `--style dev-screen` (IDE with typed code, terminal, vector plots, chat app, diagrams) |
| System-map style for protocols and architectures | `--style protocol-map` (one world filmed by a flying camera, packets on wires, code / terminal / message panels, wire inspector) |
| Official Remotion agent skills for Claude Code | installed in `.agents/skills` and linked into `.claude/skills` |

## 4. The 16 repositories

Every link was checked against the GitHub API on 2026-12-06. Name clashes were resolved: "Hallmark" is Nutlope's design
skill, not the Markdown linter of the same name, and "unslop" is heydamir's Claude Code plugin.

### Integrated

| Repository | Purpose here |
|---|---|
| **Remotion** ([remotion-dev/remotion](https://github.com/remotion-dev/remotion)) | Already the composite engine. Now tuned: concurrency, hardware intermediate, cache cap, retry, 2× scale for 4K. Also the new `dev-screen` style. |
| **FFmpeg** ([FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg), Homebrew build) | Already the finishing encoder. Now uses `hevc_videotoolbox` for 4K, and libx264 settings come from the profiles. VMAF measurements in benchmarks.md. |
| **Remotion Skills** ([remotion-dev/skills](https://github.com/remotion-dev/skills)) | Official agent skills (best practices, render, captions and others). Claude Code uses them when it edits `styles/remotion`. Dev-time only; nothing runs during a render. |

### Evaluated, not integrated

| Repository | Reason |
|---|---|
| **HyperFrames** ([heygen-com/hyperframes](https://github.com/heygen-com/hyperframes)) | Same job as Remotion (HTML → headless Chrome → FFmpeg). A second engine would duplicate the pipeline with no measurable gain. |
| **Blender MCP** ([ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender)) | Interactive 3D modelling through an LLM; about 1 GB for Blender. No automated 9:16 use. |
| **Three.js** ([mrdoob/three.js](https://github.com/mrdoob/three.js)) | Only useful through `@remotion/three` for 3D title cards. No current style needs it. It is one `npm i` away when one does. |
| **Lottie** ([airbnb/lottie-web](https://github.com/airbnb/lottie-web)) | `@remotion/lottie` works, but the project has no Lottie assets. Adding the dependency now would be unused. |
| **rembg** ([danielgatis/rembg](https://github.com/danielgatis/rembg)) | Background removal has no step in this pipeline (footage is full-frame). The default model (bria-rmbg, 1 GB) is non-commercial, and CoreML must be selected by hand. Not downloaded. |
| **Real-ESRGAN** ([xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN)) | Could upscale low-resolution stills, but it is unmaintained (last binary 2022, unsigned), and GAN detail on real photos goes against the documentary look. Not downloaded. CLIP ranking already prefers sharp sources. |
| **EffectCraft** ([storytold/effectcraft](https://github.com/storytold/effectcraft)) | Two months old; its own README says it is not ready for production. Overlaps Remotion. |
| **ComfyUI** ([Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI)) | AI-generated visuals conflict with the licensed real-footage design. Models are several GB each. |
| **Meng To Skills** ([MengTo/Skills](https://github.com/MengTo/Skills)) | Agent skills for web landing pages. |
| **unslop** ([heydamir/unslop](https://github.com/heydamir/unslop)) | De-AIs web UI. Not for video frames. |
| **Impeccable** ([pbakaus/impeccable](https://github.com/pbakaus/impeccable)) | Design critique for DOM pages. Some typography ideas apply, and were used by hand for the dev-screen style, but its rules can't run on video frames. |
| **Taste Skill** ([Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill)) | Website-building skill (1440×900 sections). |
| **Hallmark** ([Nutlope/hallmark](https://github.com/Nutlope/hallmark)) | Anti-slop website themes and linting. Websites only. |

## 5. Recommended next upgrades (not done)

1. **60 fps.** 30 fps is hard-coded in about 20 places: Remotion styles, `engines.FPS`, QC and finishing. A
   `--fps 60` option means changing each of them and testing every style. It also doubles composite time.
2. **Captions in ffmpeg.** Homebrew's ffmpeg has no libass, freetype or drawtext. Captions stay in Remotion, which is fine.
3. **Batch rendering.** Renders must run one at a time (memory), so a batch is a simple loop.
   For example: `for f in boards/*.json; do python3 video.py make "$f" --style S --mode max; done`.
4. **Footage search** is network-bound: 40–98 s, now cached on re-render. Running searches in parallel is possible,
   but Openverse rate-limits.
