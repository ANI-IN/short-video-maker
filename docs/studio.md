# Studio films

Narrated, captioned 9:16 lessons, each with its own art direction, rendered locally with Remotion.

```bash
python3 video.py studio <name|all>      # full quality, 1080x1920 30 fps
python3 video.py studio <name> --stills # silent layout check, two frames per chapter
python3 video.py studio <name> --preview # half resolution
```

## Films

| Name | Topic | Style | Length |
|---|---|---|---|
| `teardown-llm` | How an LLM picks its next word | 3D machine taken apart, one continuous camera | 65 s |
| `kinetic-agents` | From chatbots to agents | Kinetic typography (GSAP) | 61 s |
| `particles-diffusion` | How diffusion models make images | 14,000-point particle image | 68 s |
| `sketch-https` | How HTTPS keeps secrets | Hand-drawn notebook | 62 s |
| `math-gradient` | Gradient descent | Plotted maths | 67 s |
| `blueprint-hashmap` | How a hash map works | Engineering blueprint | 59 s |
| `iso-vectors` | How search finds meaning | Isometric map | 66 s |
| `anatomy-gpu` | What is inside a GPU | Exploded anatomy plate | 62 s |
| `fluid-smoke` | How computers simulate fluids | Live fluid solver in WebGL2 | 69 s |
| `physics-montecarlo` | Estimating pi by chance | Sampling experiment with real counts | 58 s |
| `doc-neuralnets` | The history of neural networks | Archive documentary, drawn diagrams only | 59 s |
| `cinema-rag` | Retrieval augmented generation | Cinematic 3D archive | 60 s |
| `hud-qlearning` | Reinforcement learning | Futuristic console, real Q-learning run | 61 s |
| `lottie-dns` | How DNS works | Storybook illustration, Lottie animations written here | 57 s |
| `recon-3d` | 3D shape from photos | Real space carving from 48 rendered views | 63 s |
| `cinema-fiber` | How fiber optics work | Blender Cycles loops | 63 s |

`recon-3d` needs its views and voxels, and `cinema-fiber` its loops, built once with Blender:

```bash
blender -b -P pipeline/studio_assets/recon_views.py -- styles/remotion/public/studio/recon
.venv/bin/python pipeline/studio_assets/recon_carve.py styles/remotion/public/studio/recon styles/remotion/src/studio/styles/recon.json
for s in core bounce bundle; do
  blender -b -P pipeline/studio_assets/fiber_shots.py -- /tmp/fiber_$s $s
  ffmpeg -framerate 30 -i /tmp/fiber_$s/%04d.png -vf scale=1080:1920,format=yuv420p -c:v libx264 -crf 16 styles/remotion/public/studio/fiber/$s.mp4
done
```

The photos in `recon-3d` are renders of Blender's built-in monkey head, not camera photos.

Output: `output/studio/<name>/<name>.mp4`, with `.report.json` (checks) and `.sheet.jpg`.

## Layout

- `examples/studio/<name>/`: `script.json` (narration by chapter) and `film.json` (style, `gpu`, opening `hook`)
- `styles/remotion/src/studio/`: shared engine (`engine.tsx`) and one file per style
- `pipeline/studio.py`: narrate, mix, render, check
- `config/studio.json`: voice (Matilda, US English), music, quality levels, concurrency

## Performance (Apple M5 Pro, 24 GB)

One film renders at a time. Most 2D films use automatic concurrency, 3D films 4 workers with Metal (`--gl=angle`),
and `fluid-smoke` one worker because its solver steps forward. Full renders took about 20 seconds to 2 minutes per
film, not counting the Blender loops. Every film gives the same result each time it is rendered.

## Not built

Gaussian splats, which need captured scan data. See [studio-research.md](studio-research.md) for the reference projects.
