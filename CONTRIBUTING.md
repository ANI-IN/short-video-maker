# Contributing

## Set up

Follow [Quick start](README.md#quick-start). For changes that do not touch narration you do not need an ElevenLabs key:
`python3 video.py doctor --no-key` and `python3 video.py selftest` run fully offline.

## Before you open a pull request

1. Run the self-test: `python3 video.py selftest`. CI runs the same test on macOS, Windows and Linux.
2. Run the linter: `pip install ruff && ruff check .`
3. If you changed a Remotion style, type-check it: `cd styles/remotion && npx tsc --noEmit`
4. If you added or changed a style, regenerate its preview (`python3 video.py samples <style>`, uses ElevenLabs credits) and the gallery (`python3 video.py styles-doc`).
5. Never commit `.env`, rendered output (`output/`) or full-resolution masters. Samples in `samples/` should stay under about 35 MB each.

## Adding a style or voice

See [Making videos: adding styles and voices](docs/usage.md#adding-new-styles-and-voices).

## Standalone projects

`projects/` holds work made outside `video.py` (SaaS ads, Blender films). Each project keeps its own README with rebuild steps, a `credits.md` or `CREDITS.md`, and a `.gitignore` for generated frames and audio. See [docs/saas-animation.md](docs/saas-animation.md).

## Rules for every video

- Use ElevenLabs voices exactly as delivered. No voice cloning, and no depictions of real people without their consent.
- Record the source and licence of every asset.
- A video that has not passed QC is not finished.
