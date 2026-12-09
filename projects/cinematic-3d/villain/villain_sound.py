"""Trailer score + SFX for 'The Iron Regent' (30 s). Fully synthesised: nothing to license.
Cues match villain_scene.py: cuts at 6/12/18/24 s, lightning at 2.4/9.2/19.5/24.2 s, eyes ignite 13.8-15 s, title at 24 s.
Run: <blender-python> -I villain_sound.py   -> audio/stems/*.wav, audio/mix.wav
"""
import numpy as np, wave, os
SR = 48000; DUR = 30.0; N = int(SR * DUR)
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "audio")
os.makedirs(os.path.join(OUT, "stems"), exist_ok=True)
rng = np.random.default_rng(11); t = np.arange(N) / SR

def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 1)
    if hi: X = X / (1 + (f / hi) ** order)
    if lo: X = X / (1 + (lo / f) ** order)
    return np.fft.irfft(X, len(x))
def place(buf, sig, at, pan=0.5):
    if sig.ndim == 1: sig = np.stack([sig * (1 - pan) * 2 ** 0.5, sig * pan * 2 ** 0.5], 1)
    i = int(at * SR); j = min(N, i + len(sig)); buf[i:j] += sig[: j - i]
def reverb(x, secs=4.0, mix=0.4, seed=1):
    r = np.random.default_rng(seed); n = int(secs * SR); tt = np.arange(n) / SR
    x2 = x if x.ndim == 2 else np.stack([x, x], 1); out = []
    for ch in range(2):
        ir = filt(r.standard_normal(n), hi=5000) * np.exp(-tt * 6.9 / secs); ir /= np.sqrt((ir ** 2).sum())
        Lf = 1 << (len(x2) + n - 1).bit_length()
        out.append(np.fft.irfft(np.fft.rfft(x2[:, ch], Lf) * np.fft.rfft(ir, Lf), Lf)[: len(x2)])
    return x2 * (1 - mix) + np.stack(out, 1) * mix
def mtof(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, n):
    k = np.arange(1, int(3000 / f) + 1); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * np.outer(tt, k) + rng.uniform(0, 6, len(k))) / k).sum(1)
def adsr(n, a, r):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na) ** 2; e[-nr:] *= np.linspace(1, 0, nr) ** 2; return e

# ---- drone: low C minor cluster, slowly swelling, ducks before the title
drone = np.zeros((N, 2))
for m, g in ((36, 0.5), (43, 0.35), (48, 0.3), (51, 0.2)):
    for det, pan in ((-0.07, 0.25), (0.07, 0.75)):
        s = saw(mtof(m + det), N) * g * 0.05; place(drone, s, 0, pan)
swell = np.clip(t / 22, 0, 1) ** 1.5 * 0.8 + 0.2
swell[(t > 22.8) & (t < 24)] *= np.linspace(1, 0.05, ((t > 22.8) & (t < 24)).sum())   # pull out before the title
swell[t >= 24] = 0.6 * np.exp(-(t[t >= 24] - 24) * 0.25)
drone = np.stack([filt(drone[:, c], hi=900) for c in range(2)], 1) * swell[:, None]
drone = reverb(drone, 5, 0.35, 2)

# ---- braam: brassy low saw stack with fast filter open, on each cut
def braam(dur=4.0, root=36, g=0.5):
    n = int(dur * SR); tt = np.arange(n) / SR; s = np.zeros(n)
    for m in (root, root + 7, root + 12, root + 15):
        s += saw(mtof(m), n) + saw(mtof(m) * 1.004, n)
    # time-varying brightness: mix of dark + bright filtered versions
    bright = filt(s, hi=2500); dark = filt(s, hi=250); k = np.exp(-tt * 1.4)
    return (bright * k + dark * (1 - k)) * adsr(n, 0.03, 1.5) * g * 0.06
mus = np.zeros((N, 2))
for at, root, g in ((6.0, 36, 0.8), (12.0, 34, 0.9), (18.0, 36, 1.0), (24.0, 31, 1.3)):
    place(mus, reverb(braam(5.0, root, g), 4, 0.4, int(at)), at)

# ---- percussion: synthetic war drums (pitch-dropping sine + noise skin), building pattern
def drum(f0=70, g=0.6, dec=5.0):
    n = int(1.5 * SR); tt = np.arange(n) / SR
    body = np.sin(2 * np.pi * (f0 * tt + 60 * (1 - np.exp(-tt * 30)) / 30)) * np.exp(-tt * dec)
    skin = filt(rng.standard_normal(n), lo=200, hi=2500) * np.exp(-tt * 30) * 0.4
    s = (body + skin) * g; s[:48] *= np.linspace(0, 1, 48); return s
perc = np.zeros((N, 2))
beats = []
beats += [12 + k * 1.5 for k in range(4)]                      # sparse, shot 3
beats += [18 + k * 0.75 for k in range(6)] + [22.5, 22.875, 23.25, 23.4375, 23.625]   # build, shot 4
for i, b in enumerate(beats):
    place(perc, drum(60 + 15 * (i % 2), 0.45 + 0.03 * i, 5.0), b, 0.4 + 0.2 * (i % 2))
place(perc, drum(45, 1.2, 2.5), 24.0)                         # title impact
perc = reverb(perc, 3, 0.3, 7)

# ---- SFX
sfx = np.zeros((N, 2))
def thunder(at, g):
    n = int(5 * SR); tt = np.arange(n) / SR
    crack = filt(rng.standard_normal(n), lo=600, hi=6000) * np.exp(-tt * 18) * 0.6
    rumble = filt(rng.standard_normal(n), hi=180) * (np.minimum(tt / 0.25, 1)) * np.exp(-tt * 0.9) * 3.0
    s = (crack + rumble) * g; s[:96] *= np.linspace(0, 1, 96)
    place(sfx, reverb(s, 3, 0.3, int(at * 10)), at, rng.uniform(0.3, 0.7))
for at, g in ((2.45, 0.8), (9.25, 0.7), (19.55, 1.0), (24.25, 0.6)): thunder(at, g)
# rain on stone outside: steady filtered noise, wide
rain = np.stack([filt(rng.standard_normal(N), lo=1500, hi=9000) for _ in range(2)], 1) * 0.012
# fire crackle near the throne: random clicks + roar, louder in close shots
fire = filt(rng.standard_normal(N), hi=600) * 0.03
cr = np.zeros(N); idx = rng.integers(0, N - 400, 900)
for i in idx: cr[i:i + 300] += filt(rng.standard_normal(300), lo=1500, hi=7000) * np.exp(-np.arange(300) / 40) * rng.uniform(0.02, 0.1)
fire = (fire + cr) * (0.4 + 0.6 * ((t > 6) & (t < 24)))
amb = rain + np.stack([fire * 0.9, fire * 1.1], 1)
# riser into the eye ignition (13.0-15.0), then a metallic 'shing' at 15
n = int(2.2 * SR); tt = np.arange(n) / SR
riser = filt(rng.standard_normal(n), lo=400, hi=8000) * (tt / tt[-1]) ** 3 * 0.25
riser += np.sin(2 * np.pi * (200 * tt + 400 * tt ** 2)) * (tt / tt[-1]) ** 2 * 0.06
place(sfx, reverb(riser, 2, 0.3, 3), 12.85)
n = int(3 * SR); tt = np.arange(n) / SR; shing = np.zeros(n)
for f in (1870, 2913, 4127, 5260): shing += np.sin(2 * np.pi * f * tt) * np.exp(-tt * rng.uniform(1.5, 3))
shing[:24] *= np.linspace(0, 1, 24); place(sfx, reverb(shing * 0.05, 3, 0.5, 4), 15.0)
# whooshes on cuts
def whoosh(at, length, g, p0, p1):
    n = int(length * SR); x = rng.standard_normal(n); u = np.linspace(0, 1, n)
    y = filt(x, lo=200, hi=3000) * np.sin(np.pi * u) ** 3 * g; p = p0 + (p1 - p0) * u
    place(sfx, np.stack([y * (1 - p), y * p], 1), at)
for at in (5.3, 11.3, 17.3): whoosh(at, 1.2, 0.25, 0.2, 0.8)
# deep reverse swell into the title then silence, then hit (handled by braam + drum)
n = int(1.2 * SR); tt = np.arange(n) / SR
rev = filt(rng.standard_normal(n), hi=1200) * (tt / tt[-1]) ** 4 * 0.4
place(sfx, rev, 22.8)

stems = {"drone": drone, "braams": mus, "drums": perc, "sfx": sfx, "ambience": amb}
gains = {"drone": 1.0, "braams": 1.0, "drums": 1.0, "sfx": 1.0, "ambience": 1.0}
def write(path, x):
    x = np.clip(x, -1, 1); w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR)
    i = (x * 8388607).astype("<i4"); w.writeframes(np.frombuffer(i.tobytes(), np.uint8).reshape(-1, 4)[:, :3].tobytes()); w.close()
mix = np.zeros((N, 2))
for k, s in stems.items():
    s = s[:N] * gains[k]; write(os.path.join(OUT, "stems", k + ".wav"), s); mix += s
fade = np.ones(N); fi, fo = int(0.3 * SR), int(2.5 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
mix *= fade[:, None]
# soft-knee limiter so the hits stay big without clipping
pk = 0.89; mix = np.tanh(mix / np.abs(mix).max() * 1.6) / np.tanh(1.6) * pk
write(os.path.join(OUT, "mix.wav"), mix); print("wrote", OUT)
