# Benchmarks: before and after the Apple Silicon upgrade

Machine: MacBook Pro M5 Pro, 15 cores (5 performance + 10 efficiency), 24 GB unified memory, macOS 26.5.1,
Homebrew ffmpeg with VideoToolbox, Remotion 4.0.542, Node 26, Python 3.12. Measured on 2026-12-06.

**How it was measured.** `pipeline/bench.py` wraps a command. Every 0.5 s it samples the whole process tree (CPU and
resident memory through `ps`), and it reads the per-step times from the pipeline's progress lines. "Before" is the
unchanged project (commit `76bfe62`, run from a separate git worktree with the same virtualenvs and caches). "After" is
this version. Both runs used the same storyboard (the 4-scene KPMG real-footage video, `--style real-footage`, 46.5 s), the same
ElevenLabs takes (cached, so the voice costs nothing and takes the same time) and the same machine, one run at a time.

```bash
python3 pipeline/bench.py --label after-fast --out output/bench/after-fast.json -- \
  python3 video.py make output/bench-kpmg/storyboard.json --style real-footage --mode fast \
  --name bench-kpmg --out output/bench-kpmg --allow-lint-fail
```

GPU utilisation comes from `ioreg` ("Device Utilization %", the same figure Activity Monitor shows). It is noisy:
the idle reading before a run varied from 0 to 14 %, so treat the GPU numbers as indicative only.

## End-to-end, 46.5 s video

| Run | Before | After | Change |
|---|---|---|---|
| `--mode fast`, cold footage cache | 169.9 s | 108.5 s | **−36 %** |
| `--mode fast`, footage already picked (re-render) | (no pick cache: 169.9 s) | 65.0 s | **−62 %** |
| `--mode max`, cold | 399.8 s | 237.8 s | **−41 %** |
| `--mode preview` (new: half resolution, no QC) | n/a | 75.6 s cold | new |
| `--resolution 4k --mode fast` (new: 2160×3840 HEVC) | n/a | 165.8 s cold | new |
| Peak memory, fast | 3.6 GB | 6.3 GB | more Chrome tabs in parallel; still about a quarter of RAM |
| Average CPU, fast | 10.9 % of machine | 13.3 % | the composite now uses the cores it was leaving idle |
| GPU average / peak, fast | 12 % / 100 % | 15 % / 98 % | Chrome compositing and VideoToolbox; the GPU is never the bottleneck |

### Where the time went, per step (seconds)

| Step | fast before | fast after | max before | max after |
|---|---|---|---|---|
| footage search + CLIP ranking (network-bound) | 38.8 | 42.2 | 98.1 | 83.4 |
| timing (Whisper alignment + audio master) | 6.8 | 7.4 | 12.8 | 13.2 |
| base (explainroo) | 5.0 | 5.0 | 9.7 | 9.5 |
| **composite (Remotion)** | **83.8** | **17.3** | **169.6** | **34.2** |
| music / SFX mix | 2.2 | 2.4 | 4.4 | 4.5 |
| export (ffmpeg, x264) | 7.2 | 8.1 | 43.4 | 48.9 |
| **QC pass (per round)** | 21.1 | 21.4 | **28.3** | **18.8** |

The footage step talks to Openverse and Wikimedia, so its time varies with the network by ±15 s between identical runs.
On a re-render it is now skipped (the pick is cached in `footage/footage.key`), which is where the warm 65 s comes from.

## A long video: 4 min 42 s coding tutorial (`dev-screen`, `--mode max`)

`examples/storyboards/rag-fundamentals.json`, 16 scenes, 8,462 frames, voice already QC-checked (cached):

| Step | Time |
|---|---|
| timing (Whisper alignment + audio master) | 20.2 s |
| base (explainroo) | 21.2 s |
| composite (Remotion, 8 tabs, VideoToolbox intermediate) | 64.9 s (130 frames/s) |
| music / SFX mix | 12.4 s |
| export (x264 slow CRF 14) | 45.1 s |
| QC (all 13 checks) | 68.4 s |
| **total** | **230.7 s**, peak memory 4.9 GB, all checks passed |

## Composite step alone (the Remotion render of the same 46.5 s video)

| Concurrency | Intermediate encode | Time | Note |
|---|---|---|---|
| 1 | x264 CRF 10 (before) | 80.3 s | old default with `REMOTION_CONCURRENCY=1` |
| 4 | x264 CRF 10 | 25.3 s | |
| 8 | x264 CRF 10 | 19.0 s | CPU 95 % peak: x264 competes with Chrome |
| 8 | VideoToolbox ProRes HQ | 15.8 s | 260 MB file |
| **8** | **VideoToolbox H.264 50 Mb/s (chosen)** | **15.8 s** | 86 MB, CPU 57 % peak |
| 12 | VideoToolbox H.264 50 Mb/s | 14.0 s | 7 GB RSS; not worth the memory |

Quality of the intermediate against ProRes HQ: VideoToolbox H.264 50 Mb/s **VMAF 99.51**, x264 CRF 10 VMAF 99.43. The
hardware intermediate is as good and leaves the CPU free. Auto concurrency (`pipeline/engines.py:remotion_concurrency`)
picks `min(cores/2 + 1, (RAM − 4 GB) / 2, 10)` = 8 here, and half that at 4K.

## Final encode (export step, same composite)

| Encoder | Time | Size | VMAF vs. ProRes source |
|---|---|---|---|
| x264 veryfast CRF 20 (`fast`) | 3.4 s | 19.5 MB | 97.25 |
| **x264 slow CRF 14 + psy (`max`)** | 19.2 s | 84.0 MB | **99.22** |
| VideoToolbox H.264 q 65 | 5.1 s | 17.2 MB | 97.06 |
| VideoToolbox H.264 q 75 | 5.1 s | 35.4 MB | 98.59 |
| VideoToolbox HEVC q 65 | 5.5 s | 10.5 MB | 96.44 |
| VideoToolbox HEVC q 75 | 5.5 s | 23.7 MB | 98.41 |

Decision: the final 1080p encode stays on libx264 (best quality per byte, and Instagram / YouTube re-encode anyway, so
the source should be as clean as possible). VideoToolbox HEVC q 75 is used for 4K, where x264 `slow` would take
minutes and the file would be very large.

**Output unchanged.** The `max` output after the upgrade scores VMAF 98.8 against the `max` output before it (the only
differences are the hardware intermediate and encoder noise).

## QC

The burned-in-text OCR now runs frames in parallel (`textcheck.ocr_many`), and ffprobe counts packets instead of
decoding every frame: video QC went from 20.6 s to 14.2 s per round on the same video, and the `max` QC round from
28.3 s to 18.8 s.

## Reproduce

```bash
python3 pipeline/bench.py --label NAME --out output/bench/NAME.json -- python3 video.py make <storyboard> --style S --mode M --name bench
```

Results land in `output/bench/` (`.json` summary, `.log` full output). Run one benchmark at a time.
