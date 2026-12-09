# SaaS ads and cinematic 3D

The main pipeline (`video.py`) makes narrated 9:16 explainers. Two other kinds of video live in this repository as standalone projects, because they are built differently:

| Kind | Example | Built with | Output |
|---|---|---|---|
| SaaS / product ad | [Dexity promo](../projects/dexity-promo/) | One HTML page animated in code, rendered in headless Chrome | 16:9, 4K, 25 fps |
| Cinematic 3D | [Monolith Field](../projects/cinematic-3d/) | Blender scene built from a Python script, rendered with Cycles | 16:9, 1080p, 24 fps |

Neither uses an AI image or video generator. Every frame comes from code, so a note like "hold this shot longer" is an edit and a re-render.

## SaaS ads with the `saas-animation` skill

The ad workflow comes from the `saas-animation` Claude Code plugin. It is not copied into this repository; install it from your organisation's Claude plugin catalog. It provides `render.mjs` (the frame renderer), HTML templates, sound tools and the reference notes Claude follows.

### Steps

1. In Claude Code, run `/saas-animation:saas-animation` and describe the product, the audience, the length and the call to action.
2. Claude researches the product (website, public brand assets) and writes an asset-rights note: what may be reused and on what basis. See [projects/dexity-promo/asset-rights.md](../projects/dexity-promo/asset-rights.md) for an example.
3. Claude shows a numbered storyboard and waits. Nothing is built, voiced or rendered until you approve it.
4. Claude builds the animation page, checks stills, then renders 4K frames.
5. Voiceover: ElevenLabs, using the key in `.env`. Pick a stock voice that suits the audience and record the choice in `voice-choice.md`.
6. Music and sound effects are synthesised in Python, then mixed under the voice and normalised.
7. QC: loudness, black or frozen frames, and a contact sheet checked by eye.

### Choosing a voice for marketing

For a US audience and a peer-to-peer tone, a warm conversational voice works better than an announcer voice. The Dexity promo uses ElevenLabs "Courtney – Friendly & Conversational" (`xd8j2LFPw16XKmJ5qeBK`); earlier drafts used "Brian". Use voices as delivered: no cloning or voice design.

### Using a brand's own assets

Check the site's `robots.txt`, terms and any press kit before downloading anything. A logo can be used when you work for that brand. Photos of real people and other companies' logos need the owner's consent, so keep them out of git and note them in the asset-rights file.

## Cinematic 3D with Blender

[projects/cinematic-3d/README.md](../projects/cinematic-3d/README.md) documents the tool choices and measured settings. In short:

- **Cycles on the Metal GPU** for glass and metal; EEVEE for previews and stylised work. GPU only: adding the CPU made Apple Silicon slower.
- **128 samples, noise threshold 0.015, OpenImageDenoise** looked the same as 256 samples at half the time.
- **Render to a 16-bit PNG sequence**, never straight to video, so a crash costs one frame and renders can resume.
- **AgX colour management**, bloom in Blender, and grain, vignette and fades in ffmpeg so the grade can change without re-rendering.
- **Assets from Poly Haven and ambientCG (CC0)**; every file and its licence goes in `CREDITS.md`.
- **Sound synthesised in Python**, so there is nothing to license.

For a new 3D piece, copy `projects/cinematic-3d/` to a new folder, change `scene.py` and `render_settings.json`, and render a few preview stills (`blender -b --python scene.py -- --stills`) before committing to a full render.

## Rules that apply to both

- Never run two renders at once. On macOS wrap long renders in `caffeinate -ims`.
- Keep the Dexity logo on Dexity videos (`config/brand.json`).
- A video that has not passed QC is not finished.
