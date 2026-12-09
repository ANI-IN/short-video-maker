# Cinematic 3D with Blender ("Monolith Field", 18 s)

Watch the result: [samples/monolith-field.mp4](../../samples/monolith-field.mp4) (a smaller copy of the master).

A breathing field of ~12,300 procedural pillars (geometry nodes), with a glass sphere, a gold core and an orbiting ring hovering above it. The camera does an eased arc and dolly-in with a slow lens push and shallow depth of field. Music and sound design are fully synthesised.

## Files
| File | What |
|---|---|
| `scene.py` | Builds the whole scene with bpy (reproducible). `--preview`, `--stills`, `--render`, `name.blend` flags |
| `render_settings.json` | Final and preview resolution, samples, noise threshold, fps, frame count |
| `render.sh` | Full render. Wrapped in `caffeinate -ims`, resumable (skips finished frames), logs to `logs/` |
| `sound.py` | Score + SFX + ambience; writes `audio/stems/*.wav` and `audio/mix.wav` |
| `encode.sh` | Final FFmpeg encode → `monolith_field.mp4` |
| `CREDITS.md` | Asset licences |

## Rebuild

You need Blender 4.2 or newer (tested on 5.3) on your PATH as `blender`, and ffmpeg. The scripts are written for macOS (`zsh`, `caffeinate`) but `scene.py` and `sound.py` run anywhere Blender runs.

1. Download the CC0 lighting file (6 MB) from Poly Haven into `assets/hdri/`:
   ```bash
   mkdir -p assets/hdri
   curl -L -o assets/hdri/studio_small_09_2k.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/studio_small_09_2k.hdr
   ```
2. Render the frames (about 1.5 hours on an M5 Pro; safe to stop and restart, finished frames are skipped): `./render.sh`
3. Make the music and sound: `/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I sound.py` (any Python 3 with numpy works)
4. Encode: `./encode.sh` writes `monolith_field.mp4`

`frames/`, `audio/`, `logs/` and `assets/` are generated or downloaded and are not in git.

## Work in progress: "The Iron Regent" (`villain/`)

A character trailer test using the CC0 Blender Foundation human base mesh, rigged, armoured and cloth-simulated in code. It is not finished and has no sample video yet. It needs the Human Base Meshes bundle v1.4.1 unpacked into `assets/human-base-meshes/bundle/` (see `CREDITS.md`).

## Tool choices (researched + tested on this machine)

**Render engine: Cycles on Metal (GPU only).** Path tracing gives the "real" look: correct glass refraction, metal reflections and soft area-light shadows. EEVEE Next is 10–50× faster and is great for stylised work, motion graphics and lookdev. But it still breaks down on glass-in-glass refraction and on reflections of objects off-screen, which is exactly what a hero product shot needs. Rule of thumb: use EEVEE for previews and graphic styles, and Cycles for anything with glass or metal.
- **GPU only, not GPU+CPU.** Measured: 3 preview stills took ~3.5 min with CPU+GPU enabled (including the first-run Metal kernel compile), and ~2 s each with GPU only. On Apple Silicon the CPU device mostly competes with the GPU for the same unified memory and power budget.
- **Samples:** adaptive sampling with OpenImageDenoise (OIDN 2 runs on the Metal GPU; OptiX is NVIDIA-only and not available on Mac). Albedo and normal guide passes, "Accurate" prefilter. **128 samples at noise threshold 0.015 looked identical to 256 at 0.01** in a 1:1 crop of the glass sphere, at 12 s/frame instead of 26 s/frame.
- Clamp indirect light (6), filter glossy (1.0), caustics off: this kills fireflies, which are the main cause of frame-to-frame flicker after denoising.
- Persistent data on, so the BVH is reused between frames.
- **Resolution and frame rate:** 1920×1080 at 24 fps with a 180° shutter (0.5) gives the film look. 4K costs about 4× and 60 fps about 2.5×, with no cinematic gain. Upscale later if needed.
- **Background and resumable rendering:** run `blender -b` (no UI). Frames go to a PNG sequence (16-bit), never straight to a video file, so a crash costs one frame. `use_overwrite=False` + placeholders let you resume, or run frame ranges (`-s/-e`) in chunks. Use `caffeinate -ims` so the Mac doesn't sleep.

**Geometry nodes / procedural:** the pillar field is one grid → points → instanced cube. Its height comes from 4D noise and a radial sine ripple driven by Scene Time, so it animates with no keyframes, and there is a clearing under the hero. Instancing keeps 12k objects cheap in memory. The height is stored as an instance attribute that drives a warm emissive edge on the tallest pillars.

**Assets:** Poly Haven (CC0) is the best free source for HDRIs, textures and models. Here one 2K studio HDRI (6 MB) provides reflections and fill light. A Light Path "Is Camera Ray" switch hides it from the camera, so the background falls to black. ambientCG (CC0) is a good second source for PBR textures.

**Lighting:** 3 large area lights (warm key, cool rim, soft top) plus the HDRI. Large sources give soft, expensive-looking highlights on glass and metal. The warm/cool split gives colour contrast.

**Camera:** 3 keyframes with Bezier auto-clamped easing (no linear starts or stops). It moves along an arc plus a dolly-in plus a lens change from 38 to 55 mm, with a Track-To constraint on a slowly rising target. DoF focuses on the sphere at f/2.2 with 7 aperture blades (polygonal bokeh). Motion blur is on.

**Colour management:** AgX with the "Medium High Contrast" look. AgX (default since Blender 4.0) desaturates very bright colours gracefully. Filmic turns saturated highlights (the gold, the orange glow) into flat yellow or cyan blobs. Use AgX unless you are matching an old Filmic project.

**Compositing:** in Blender, a subtle Bloom glare (threshold 1.0). Grading-style finishing is done in FFmpeg so it can change without re-rendering: vignette, fade in/out and fine temporal grain. The grain dithers 16-bit gradients down to 8-bit H.264 without banding.

**Sound:** a layered mix synthesised in `sound.py`, so there is nothing to license:
- pad: D minor → B♭maj7 → F → Csus, detuned saws with the filter opening across the shot;
- sub bass following the chord roots;
- glass-like plucked arpeggio with convolution reverb;
- SFX: opening sub boom, three whooshes panned with the camera moves, a shimmer swell as the sphere fills the frame, a final low hit;
- room-tone ambience.

Each layer is saved as a stem. For real productions, licensed libraries such as Pixabay Music/SFX or freesound.org (CC0 only) are alternatives; record each file's licence in `CREDITS.md`.

**Final encode:** x264 CRF 14, preset slow, `-tune film`, yuv420p, BT.709 tags and `+faststart`, with audio loudness-normalised to −14 LUFS / −1 dBTP and AAC 256k. `hevc_videotoolbox` is much faster but gives less quality per bit; it's fine for previews.

## Measured times (M5 Pro, 16-core GPU, Blender 5.3)
| Step | Time |
|---|---|
| Scene build (`scene.py`) | ~1 s |
| Preview still, 960×540, 64 spp | ~2 s |
| Final still, 1080p, 256 spp / 0.01 | 23–30 s |
| Final still, 1080p, 128 spp / 0.015 (used) | ~12 s |
| Full 432-frame render | 87 min (5218 s, avg 12.1 s/frame) |
| Audio synthesis | ~3 s |
| Encode | 14 s (x264 slow, CRF 14 → 99 MB, ~44 Mbps) |
