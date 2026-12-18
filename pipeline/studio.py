"""Studio films: narrate -> mix -> render -> check, one film at a time.

usage: python3 video.py studio <name|all> [--preview] [--stills] [--force-voice]
A film is examples/studio/<name>/film.json {style, gpu} + script.json [{chapter, cap, voice}].
Outputs output/studio/<name>/<name>.mp4 (+ .sheet.jpg, .report.json). Narration is cached until the script changes."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import plat; plat.ensure_utf8()  # noqa: E401,E702
import argparse, hashlib, json, shutil, subprocess, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REM = ROOT / "styles" / "remotion"
CFG = json.loads((ROOT / "config" / "studio.json").read_text(encoding="utf-8"))
FILMS = ROOT / "examples" / "studio"


def sh(cmd, cwd=ROOT, capture=False):
    r = subprocess.run([str(c) for c in cmd], cwd=cwd, capture_output=capture, text=True)
    if r.returncode:
        sys.exit(f"failed: {' '.join(map(str, cmd))}\n{(r.stderr or '')[-3000:]}")
    return (r.stdout or "") + (r.stderr or "")


def narrate(name, out, force):
    import voice_worker
    script = FILMS / name / "script.json"
    vid = voice_worker.voice_entry(CFG["voice"] or voice_worker.default_voice("en"))["voice_id"]
    key = hashlib.sha256(script.read_bytes() + vid.encode()).hexdigest()
    mark = out / "voice.key"
    if not force and (out / "words.json").exists() and mark.exists() and mark.read_text() == key:
        return
    shutil.copy(script, out / "script.json")
    sh([plat.venv_python(), ROOT / "pipeline" / "reel_voice.py", out, "--voice", vid, "--lang", "en"])
    mark.write_text(key)


def mix(out, words, dur):
    """Narration over the one series music bed (config/studio.json), with a soft whoosh at each new chapter; -14 LUFS."""
    import numpy as np, soundfile as sf, sound_design as sd
    m = CFG["music"]; n = int(dur * sd.SR)
    bed = sd.make_bed(dur, m["mood"], m["seed"]); bed = bed if bed.ndim == 2 else np.stack([bed, bed], 1)
    sf.write(out / "music.wav", np.pad(bed, ((0, max(0, n - len(bed))), (0, 0)))[:n].astype(np.float32), sd.SR)
    sfx = np.zeros((n, 2))
    for t0 in [w["s"] for i, w in enumerate(words) if i and w["chapter"] != words[i - 1]["chapter"]]:
        x = sd.whoosh(0.55, low=True); x = x if x.ndim == 2 else np.stack([x, x], 1)
        i = max(0, int((t0 - 0.3) * sd.SR)); j = min(n, i + len(x)); sfx[i:j] += x[: j - i] / (np.abs(x).max() + 1e-9) * 10 ** (-30 / 20)
    sf.write(out / "sfx.wav", sfx.astype(np.float32), sd.SR)
    sh(["ffmpeg", "-y", "-v", "error", "-i", out / "voiceover.mp3", "-af", f"apad=whole_dur={dur}", "-ar", str(sd.SR), "-ac", "2", out / "voice-padded.wav"])
    sd.mix_audio(out / "voice-padded.wav", out / "music.wav", out / "sfx.wav", out / "mix.wav", out, music_lu_under_voice=m["lu_under_voice"])
    sh(["ffmpeg", "-y", "-v", "error", "-i", out / "mix.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", out / "mix_master.wav"])


def make(name, a):
    film = json.loads((FILMS / name / "film.json").read_text(encoding="utf-8"))
    out = ROOT / "output" / "studio" / name; out.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    narrate(name, out, a.force_voice)
    words = [{"cap": w["cap"], "chapter": w["chapter"], "s": w["s"], "e": w["e"]} for w in json.loads((out / "words.json").read_text(encoding="utf-8"))]
    dur = round(words[-1]["e"] + 1.4, 2)
    pub = REM / "public" / "studio" / name; pub.mkdir(parents=True, exist_ok=True)
    if not a.stills:                 # stills are silent
        mix(out, words, dur)
        shutil.copy(out / "mix_master.wav", pub / "mix.wav")
    brand = json.loads((ROOT / "config" / "brand.json").read_text(encoding="utf-8"))
    props = {"style": film["style"], "words": words, "duration": dur, "audio": f"studio/{name}/mix.wav",
             "logo": brand["logo"] if brand["default"] == "on" else None}
    if film.get("hook"):             # the card stays up exactly as long as the hook line is being spoken
        n = len(film["hook"]["line"].split())
        props["hook"] = {"card": film["hook"]["card"], "until": words[n - 1]["e"] + 0.15}
    (out / "props.json").write_text(json.dumps(props), encoding="utf-8")
    q = CFG["quality"]["preview" if a.preview else "final"]
    import engines
    conc = film.get("concurrency") or (CFG["concurrency"]["3d"] if film.get("gpu") else engines.remotion_concurrency(q["scale"]))   # 1 for simulations that step frame by frame
    gl = CFG["gl"].get(sys.platform, CFG["gl"]["other"])
    if a.stills:
        sdir = out / "stills"; shutil.rmtree(sdir, ignore_errors=True); sdir.mkdir()
        times = []
        for i, w in enumerate(words):
            if i == 0 or w["chapter"] != words[i - 1]["chapter"]:
                end = next((x["s"] for x in words[i:] if x["chapter"] != w["chapter"]), dur)
                times += [w["s"] + (end - w["s"]) * k for k in (0.3, 0.85)]
        for t in times:
            sh([plat.tool("npx"), "remotion", "still", "src/index.ts", "Studio", sdir / f"{t:07.2f}.jpg", f"--props={out / 'props.json'}",
                f"--frame={int(t * 30)}", "--scale=0.35", "--image-format=jpeg", f"--gl={gl}", "--log=error"], cwd=REM, capture=True)
        from PIL import Image
        ims = [Image.open(p) for p in sorted(sdir.glob("*.jpg"))]; w, h = ims[0].size; cols = 6
        sheet = Image.new("RGB", (w * cols, h * ((len(ims) + cols - 1) // cols)))
        for i, im in enumerate(ims):
            sheet.paste(im, ((i % cols) * w, (i // cols) * h))
        sheet.save(out / "stills.jpg", quality=85); print("stills:", out / "stills.jpg"); return
    mp4 = out / (f"{name}.preview.mp4" if a.preview else f"{name}.mp4")
    sh([plat.tool("npx"), "remotion", "render", "src/index.ts", "Studio", mp4, f"--props={out / 'props.json'}", "--codec=h264",
        f"--crf={q['crf']}", f"--x264-preset={q['x264_preset']}", f"--scale={q['scale']}", f"--concurrency={conc}", f"--gl={gl}",
        "--audio-codec=aac", "--audio-bitrate=192k", "--log=error"], cwd=REM, capture=True)
    shutil.rmtree(pub, ignore_errors=True)
    check(name, mp4, dur, out, round(time.time() - t0))


def check(name, mp4, dur, out, secs):
    log = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", mp4, "-vf", "blackdetect=d=0.4:pix_th=0.05,freezedetect=n=0.001:d=2", "-af", "ebur128=peak=true", "-f", "null", "-"], capture=True)
    probe = json.loads(sh(["ffprobe", "-v", "error", "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", mp4], capture=True))
    summ = log[log.rfind("Summary:"):]
    val = lambda k: float(summ.split(k)[1].split()[0])
    black = log.count("black_start:"); frozen = log.count("freeze_start:")
    d = float(probe["format"]["duration"]); v = probe["streams"][0]
    rep = {"name": name, "seconds": round(d, 2), "size": f"{v['width']}x{v['height']}", "fps": v["r_frame_rate"], "loudness_lufs": val("I:"),
           "true_peak_dbfs": val("Peak:"), "black_stretches": black, "frozen_stretches": frozen, "render_seconds": secs, "file": str(mp4.relative_to(ROOT))}
    rep["pass"] = black == 0 and frozen == 0 and abs(d - dur) < 0.2 and -16 < rep["loudness_lufs"] < -12 and rep["true_peak_dbfs"] <= -0.5
    (out / f"{name}.report.json").write_text(json.dumps(rep, indent=1), encoding="utf-8")
    sh(["ffmpeg", "-y", "-v", "error", "-i", mp4, "-vf", "fps=1/2,scale=216:-2,tile=8x4", "-frames:v", "1", out / f"{name}.sheet.jpg"])
    print(json.dumps(rep))


ap = argparse.ArgumentParser(prog="video.py studio")
ap.add_argument("name"); ap.add_argument("--preview", action="store_true"); ap.add_argument("--stills", action="store_true"); ap.add_argument("--force-voice", action="store_true")
a = ap.parse_args()
lock = open(ROOT / "output" / ".studio.lock", "w")
if os.name != "nt":                  # one render at a time: two would fight for unified memory
    import fcntl
    fcntl.flock(lock, fcntl.LOCK_EX)
names = sorted(p.parent.name for p in FILMS.glob("*/film.json")) if a.name == "all" else [a.name]
for n in names:
    make(n, a)
