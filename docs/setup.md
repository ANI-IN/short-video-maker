# Setup

Everything needed before the first video: tools, installation on each system, Claude Code and ElevenLabs.

## Prerequisites and dependencies
### Tools you install

| Tool | Version | Why | macOS | Windows | Linux (Debian/Ubuntu) |
|---|---|---|---|---|---|
| **Python** | 3.12 (3.11+ works, 3.12 tested) | Pipeline and checks | `brew install python@3.12` | `winget install Python.Python.3.12` | `sudo apt install python3.12 python3.12-venv` |
| **Node.js** | 20 or newer (22 tested) | Remotion and explainroo render engines | `brew install node` | `winget install OpenJS.NodeJS.LTS` | [nodejs.org](https://nodejs.org) or `nvm install 22` |
| **ffmpeg** (with ffprobe) | 6 or newer (9.0 tested) | Encoding, loudness, mixing | `brew install ffmpeg` | `winget install Gyan.FFmpeg` | `sudo apt install ffmpeg` |
| **git** | any | Cloning; setup downloads the explainroo engine | `xcode-select --install` | `winget install Git.Git` | `sudo apt install git` |
| **Claude Code** | latest | Runs the project's slash commands; writes scripts from topics | [[Claude Code](#claude-code)](#claude-code) | [[Claude Code](#claude-code)](#claude-code) | [[Claude Code](#claude-code)](#claude-code) |
| **ElevenLabs account** | paid plan (Starter or higher) | All narration | [[ElevenLabs](#elevenlabs)](#elevenlabs) | | |

On macOS, install [Homebrew](https://brew.sh) first. On Windows, `winget` ships with Windows 10/11; after installing a
tool, **open a new terminal** so it is on `PATH`. On Linux distributions other than Debian/Ubuntu use your package
manager's equivalents (`dnf`, `pacman`, ...).

### What the setup installs for you

| Where | What | Size |
|---|---|---|
| `.venv/` (Python) | PyTorch + transformers (CLIP footage ranking, depth), librosa, NumPy/SciPy, Pillow, OCR (`ocrmac` on macOS, `rapidocr-onnxruntime` elsewhere): [`requirements.txt`](../requirements.txt) | about 2–4 GB |
| `.venv-tts/` (Python) | Whisper speech recognition: `mlx-whisper` on Apple Silicon, `faster-whisper` elsewhere: [`requirements-voice.txt`](../requirements-voice.txt) | about 0.5 GB |
| `explainroo/` | [explainroo](https://github.com/vincentsch/explainroo) 0.6.2 render engine (MIT), cloned at a pinned commit, plus its Node packages | about 0.5 GB |
| `styles/remotion/node_modules/` | [Remotion](https://www.remotion.dev) 4 and a headless Chromium | about 0.6 GB |
| `~/.cache/huggingface/` (first video) | Whisper large-v3-turbo (about 1.6 GB); CLIP (about 0.6 GB, footage styles only) | about 2 GB |

### Hardware

8 GB RAM works (this project was built on a MacBook Air M2 with 8 GB); 16 GB is more comfortable. About 10 GB of
free disk. No graphics card needed. An Apple Silicon Mac or an NVIDIA GPU makes the Whisper checks faster.

## Installation
The setup is one script, [`install.py`](../install.py) (Python standard library only), wrapped by `setup.sh` and
`setup.cmd`. It is safe to re-run at any time (for example after `git pull`).

### macOS

```bash
brew install python@3.12 node ffmpeg git
git clone https://github.com/ANI-IN/short-video-maker.git
cd short-video-maker
./setup.sh
```

### Windows 10/11 (PowerShell or Command Prompt)

```bat
winget install Python.Python.3.12
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
winget install Git.Git
```

Close the terminal, open a new one, then:

```bat
git clone https://github.com/ANI-IN/short-video-maker.git
cd short-video-maker
setup.cmd
```

When installing Python from python.org instead, tick **Add python.exe to PATH**. Keep the project in a short path
(for example `C:\code\short-video-maker`) to stay clear of Windows' 260-character path limit inside `node_modules`.

### Linux (Ubuntu/Debian)

```bash
sudo apt update
sudo apt install -y python3.12 python3.12-venv ffmpeg git curl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
git clone https://github.com/ANI-IN/short-video-maker.git
cd short-video-maker
./setup.sh
```

If your distribution has no `python3.12` package, use [pyenv](https://github.com/pyenv/pyenv) or the deadsnakes PPA.
Remotion's headless Chromium needs the usual browser libraries; on a minimal server install them with
`sudo apt install -y libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libpango-1.0-0 libasound2`.
On a machine without an NVIDIA GPU, PyTorch's CPU wheels are much smaller: before running the setup,
`export PIP_EXTRA_INDEX_URL=https://download.pytorch.org/whl/cpu`.

### What the setup does

1. Checks Python, Node 20+, ffmpeg/ffprobe and git, and prints the install command for anything missing.
2. Creates `.venv` and installs `requirements.txt`.
3. Creates `.venv-tts` and installs `requirements-voice.txt` (the right Whisper backend for your system).
4. Clones explainroo at the tested commit and runs `npm ci` in it.
5. Runs `npm ci` in `styles/remotion`.
6. Creates `output/` and copies `.env.example` to `.env`.

### Check the installation

```bash
python3 video.py doctor      # every required row must say OK
python3 video.py selftest    # offline end-to-end check (no API key, no credits): Whisper, OCR, Remotion, explainroo, ffmpeg
```

## Claude Code
[Claude Code](https://docs.claude.com/en/docs/claude-code/overview) is Anthropic's agent for the terminal. In this
project it is the main interface: the repository ships slash commands (`.claude/commands/`) and a project guide
([`CLAUDE.md`](../CLAUDE.md)) so Claude Code knows how to set up, make and check videos.

### Install

| System | Command |
|---|---|
| macOS, Linux, WSL | `curl -fsSL https://claude.ai/install.sh \| bash` |
| Windows (PowerShell) | `irm https://claude.ai/install.ps1 \| iex` |
| Any system with Node 18+ | `npm install -g @anthropic-ai/claude-code` |

Windows also needs **Git for Windows** (`winget install Git.Git`): Claude Code uses its Git Bash to run commands.
Check the install with `claude --version`.

### Log in (once)

```bash
claude
```

The first start opens your browser to sign in with a Claude subscription (Pro or Max) or an Anthropic Console
account with API credits. Run `/login` inside Claude Code to switch accounts later.

### Use it in this project

```bash
cd short-video-maker
claude
```

Then type one of the project's commands:

| Command | What it does |
|---|---|
| `/setup` | Runs the setup for your OS, then `video.py doctor`, and walks you through the ElevenLabs key |
| `/video-from-script <file or pasted text> [--style S] [--lang en\|hi\|hl] [--mode fast\|max\|cinematic] [--voice KEY]` | Your own script, used word for word |
| `/make-video <topic> [60s] [--style S] [--mode M]` | Researches the topic (web search), writes and checks a script for Instagram Reels, then makes the video |
| `/styles [topic]` | Lists the styles with previews and commands, or recommends styles for a topic |
| `/voices [list \| use KEY \| add ID \| test "line" \| account]` | Lists, tests, adds or changes ElevenLabs voices |

Examples:

```text
/setup
/video-from-script examples/scripts/what-is-an-api.txt --style edtech --mode fast
/make-video How does UPI work 60s --style edtech
/make-video The story of the Konark Sun Temple 90s --style documentary-history
/styles a video about compound interest
/voices test "Hello from my first video" --voice sarah
```

You can also ask in plain words ("make a 45-second Hindi video from this script in the whiteboard style");
`CLAUDE.md` tells Claude Code which commands to run. Claude Code asks before running commands unless you allow them;
allowing `python3 video.py:*` (Windows `py video.py:*`) for this project saves the prompts.

**Never paste your ElevenLabs key into the Claude Code chat.** Put it in `.env` or run `python3 video.py voices key` in
your own terminal ([[ElevenLabs](#elevenlabs)](#elevenlabs)).

> **Do I need Claude Code?** For `/make-video` (topic research and script writing), yes. Your own scripts also work
> without it, straight from the terminal: `python3 video.py script ...` ([[Making videos](usage.md#making-videos)](usage.md#making-videos)).

## ElevenLabs
All narration comes from [ElevenLabs](https://elevenlabs.io) through its API, with **your own account**. The voice is
used **exactly as ElevenLabs delivers it**: no voice settings are sent (each voice keeps its own default speed,
stability and style) and the audio is never sped up, slowed down, re-paced or re-equalised. Each scene is one request,
with the neighbouring scenes sent as context so the read flows across cuts. Whisper then listens to every take; if it
mishears the script, that scene is requested again with a new seed.

### Plan

Use a **paid plan (Starter or higher)**. Paid plans include a commercial licence for the audio and API access to the
voice library. Every plan has a monthly character budget ("credits"): one credit per character spoken with
`eleven_multilingual_v2`. Check current plans and prices on [elevenlabs.io/pricing](https://elevenlabs.io/pricing).
For scale: this project was built on a Starter plan with 40,000 credits a month.

| Video | Script length | Credits |
|---|---|---|
| 30 s | about 450 characters | about 450 |
| 60 s | about 900 characters | about 900 |
| 90 s | about 1,350 characters | about 1,350 |

Re-rendering the same script costs nothing: takes are cached in `output/.cache/elevenlabs/`. A scene is paid for again
only when Whisper mishears it (max/cinematic modes) or when you change its words.

### Create the API key

1. Sign in at [elevenlabs.io](https://elevenlabs.io) and choose a paid plan under **Subscription**.
2. Open **Developers → API keys → Create API key** ([direct link](https://elevenlabs.io/app/settings/api-keys)).
3. Give it these permissions: **Text to Speech** (required), **Voices: Read** (required), **User: Read** (optional;
   shows your credit balance in `video.py voices account` and `doctor`). Optionally set a monthly credit limit on the key.
4. Copy the key. ElevenLabs shows it only once.

### Give the key to the project

Either open `.env` in the project folder (the setup created it from [`.env.example`](../.env.example)) and set:

```bash
ELEVENLABS_API_KEY=sk_your_key_here
```

or run this in **your own terminal** (input is hidden; the key is checked with ElevenLabs before it is saved):

```bash
python3 video.py voices key
```

`.env` is git-ignored and never leaves your computer except in requests to ElevenLabs. Verify:

```bash
python3 video.py voices account
# Key OK · plan: starter · 12,078 of 40,000 credits used · 27,922 left · resets 20/12/2026
```

### Voices

The registry [`config/voices.json`](../config/voices.json) lists the 21 official ElevenLabs default voices (usable by
every account) plus custom voices added by the team. The default narrator is **David** (`TN1kP6pZcw9FN1fZzGwC`, "Clear, Engaging Narrator"): a calm, warm American
male from the ElevenLabs Voice Library, added to the registry as a custom voice. Library voices must be added to
*My Voices* in your ElevenLabs account before your key can use them; if yours cannot, run
`python3 video.py voices use liam` (Liam is an ElevenLabs default voice every account has).

```bash
python3 video.py voices list                      # all voices; * marks the default
python3 video.py voices list --filter female      # filter by name, gender, accent, use
python3 video.py voices test "Is this the voice for my channel?" --voice sarah   # saves output/voice-tests/*.mp3
python3 video.py voices use sarah                 # make Sarah the default for every new video
python3 video.py voices use sarah --lang hi       # use Sarah only for Hindi videos
python3 video.py script my.txt --title "T" --voice george    # one video with George
```

In Claude Code: `/voices`, `/voices test "Hello" --voice sarah`, `/voices use sarah`.
Full voice table, per-language voices and voices inside storyboards: [docs/voices.md](voices.md).
