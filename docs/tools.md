# Optional tools for creative work

Seven open-source projects that work well with Claude Code for video. None of them is required to make a video with
this repository. Licences were checked in December 2026; check them again before you ship work made with them.

| Tool | What it adds | Licence | How it fits here |
|---|---|---|---|
| [librosa](https://github.com/librosa/librosa) | Audio and music analysis | ISC | **Already built in.** QC uses it to measure music ducking and audio levels (`pipeline/qc.py`, `pipeline/sound_design.py`). |
| [Manim](https://github.com/ManimCommunity/manim) | Precise maths and diagram animation in Python | MIT | Optional. Good for equations, graphs and geometry. Render a clip with `manim` and use it as footage in a storyboard. Needs Cairo, and LaTeX for formulas. |
| [Lemo Opuscar](https://github.com/lemomo-ai/lemo-opuscar) | 99 film styles for Claude Code, built in code without a video model | Code MIT; style prompts CC BY-NC 4.0 | Optional Claude Code plugin: `claude plugin marketplace add lemomo-ai/lemo-opuscar`. The style prompts are non-commercial, so do not use them for paid or client work. |
| [Video ShotCraft](https://github.com/Vincentwei1021/video-shotcraft) | Product promo videos in Remotion from your screenshots | Apache-2.0 | Optional skill for 16:9 product promos, an alternative to the `saas-animation` skill: `npx skills add Vincentwei1021/video-shotcraft`. |
| [pixelfx](https://github.com/patch-gg/pixelfx) | 244 pixel-art effects as small JavaScript modules | MIT | Optional. Fits the `pixel-art` style; effects can be drawn on a canvas inside a Remotion composition. |
| [Blender MCP](https://github.com/ahujasid/mcp-for-blender) | Lets Claude drive Blender directly | GPL-3.0 | Optional for 3D work (`projects/cinematic-3d/` builds scenes from scripts instead). Its Blender add-on opens an **unauthenticated local socket**: only run it on a trusted machine, and turn the add-on off when you are done. Some of its asset generators need paid API keys. |
| [React Three Rapier](https://github.com/pmndrs/react-three-rapier) | Physics (falling, colliding objects) for React Three Fiber | MIT | Not used. Remotion renders frames in parallel and out of order, while a physics simulation steps forward in time, so results differ between frames. Precompute the motion or use keyframes instead. |

## Rules that still apply

- No AI image or video generators in the finished video unless the user asks for them.
- Record every asset and its licence in the video's credits.
- ElevenLabs voices are used exactly as delivered; never clone a voice.
