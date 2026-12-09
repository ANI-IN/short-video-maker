"""Procedural score + sound design for the 18 s shot. 100% synthesised here: no samples, no licences needed.
Run with Blender's bundled Python (has numpy):
  /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 sound.py
Writes audio/stems/*.wav and audio/mix.wav. Cues are timed to the camera (24 fps, 432 frames).
"""
import numpy as np, wave, os
SR = 48000; DUR = 18.0; N = int(SR * DUR)
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "audio")
os.makedirs(os.path.join(OUT, "stems"), exist_ok=True)
rng = np.random.default_rng(7)
t = np.arange(N) / SR

def lp(x, fc):  # one-pole low-pass, fc may be an array
    fc = np.broadcast_to(fc, x.shape); a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):  # fine for 18 s
        s = (1 - a[i]) * x[i] + a[i] * s; y[i] = s
    return y
def lp_fast(x, fc):  # FFT brick-ish low-pass for static cutoffs
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
def bp_fast(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / hi) ** 4) / (1 + (lo / np.maximum(f, 1)) ** 4), len(x))
def env(a, d, length):  # attack/decay envelope in seconds
    n = int(length * SR); e = np.ones(n)
    na = int(a * SR); e[:na] = np.linspace(0, 1, na) ** 2
    nd = int(d * SR); e[-nd:] *= np.linspace(1, 0, nd) ** 2
    return e
def place(buf, sig, at):
    i = int(at * SR); j = min(len(buf), i + len(sig)); buf[i:j] += sig[: j - i]
def reverb(x, secs=3.5, mix=0.35, seed=1):  # convolution with decaying stereo noise IR
    r = np.random.default_rng(seed); n = int(secs * SR); tt = np.arange(n) / SR
    out = []
    for ch in range(2):
        ir = r.standard_normal(n) * np.exp(-tt * 6.9 / secs); ir = lp_fast(ir, 6000); ir /= np.sqrt((ir ** 2).sum())
        L = len(x) + n; F = 1 << (L - 1).bit_length()
        y = np.fft.irfft(np.fft.rfft(x[:, ch] if x.ndim == 2 else x, F) * np.fft.rfft(ir, F), F)[: len(x)]
        out.append(y)
    wet = np.stack(out, 1); dry = x if x.ndim == 2 else np.stack([x, x], 1)
    return dry * (1 - mix) + wet * mix
def mtof(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, n, ph=0.0):  # band-limited-ish saw via additive (up to 4 kHz)
    k = np.arange(1, int(4000 / f) + 1); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * np.outer(tt, k) + ph) / k).sum(1) * 0.6

# ---- 1. Pad: D minor -> Bb maj7 -> F add9 -> C sus, detuned saws through a slow opening filter
chords = [[50, 57, 62, 64, 69], [46, 53, 57, 62, 65], [41, 53, 57, 60, 67], [48, 55, 60, 62, 67]]
pad = np.zeros((N, 2)); seg = DUR / 4
for ci, ch in enumerate(chords):
    n = int((seg + 1.5) * SR); e = env(1.2, 1.8, (seg + 1.5))
    for m in ch:
        for det, pan in ((-0.08, 0.2), (0.08, 0.8)):
            s = saw(mtof(m + det), n, rng.uniform(0, 6)) * e * 0.05
            tmp = np.zeros((n, 2)); tmp[:, 0] = s * (1 - pan); tmp[:, 1] = s * pan
            i = int(ci * seg * SR); j = min(N, i + n); pad[i:j] += tmp[: j - i]
cut = 300 + 2200 * (t / DUR) ** 1.5  # filter opens through the shot
pad = np.stack([lp(pad[:, c], cut) for c in range(2)], 1)
pad = reverb(pad, 4.0, 0.45, 2)

# ---- 2. Sub bass drone following chord roots
sub = np.zeros(N)
for ci, ch in enumerate(chords):
    n = int(seg * SR); s = np.sin(2 * np.pi * mtof(ch[0] - 12) * np.arange(n) / SR) * env(0.6, 0.8, seg) * 0.22
    place(sub, s, ci * seg)
sub = np.stack([sub, sub], 1)

# ---- 3. Glass plucks: sparse arpeggio, sine + inharmonic partials, exponential decay
pl = np.zeros(N); notes = [74, 77, 81, 76, 72, 79, 84, 81, 77, 86, 81, 88]
for k, m in enumerate(notes):
    at = 2.0 + k * 1.15
    if at > DUR - 1.5: break
    n = int(3.0 * SR); tt = np.arange(n) / SR; f = mtof(m)
    s = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 6)) * np.exp(-tt * 2.2)
    s[:96] *= np.linspace(0, 1, 96); place(pl, s * 0.10, at)
pl = reverb(np.stack([pl * 0.7, pl * 1.0], 1), 3.0, 0.55, 3)

# ---- 4. SFX
sfx = np.zeros((N, 2))
# opening: deep boom + air
n = int(4 * SR); tt = np.arange(n) / SR
boom = np.sin(2 * np.pi * (38 + 30 * np.exp(-tt * 8)) * tt) * np.exp(-tt * 1.3) * 0.5
sfx[:n] += np.stack([boom, boom], 1)
# whooshes on the big camera moves (band-passed noise, filter sweep, stereo pan)
def whoosh(at, length, gain, pan_from, pan_to):
    n = int(length * SR); x = rng.standard_normal(n); tt = np.linspace(0, 1, n)
    fc = 300 + 2500 * np.sin(np.pi * tt) ** 2; y = lp_fast(lp(lp(x, fc), fc) - lp(x, fc * 0.25), 4500)
    e = np.sin(np.pi * tt) ** 3 * gain; p = pan_from + (pan_to - pan_from) * tt
    place(sfx, np.stack([y * e * (1 - p), y * e * p], 1), at)
whoosh(0.4, 4.5, 0.22, 0.2, 0.7); whoosh(7.0, 4.0, 0.18, 0.8, 0.3); whoosh(12.5, 3.5, 0.15, 0.3, 0.6)
# shimmer as the sphere fills frame: high partial cluster swelling in
n = int(5 * SR); tt = np.arange(n) / SR; sh = np.zeros(n)
for m in (93, 98, 100, 105):
    sh += np.sin(2 * np.pi * mtof(m) * tt + rng.uniform(0, 6)) * (1 + 0.3 * np.sin(2 * np.pi * rng.uniform(3, 6) * tt))
sh *= (np.minimum(tt / 3.5, 1) ** 2) * np.exp(-np.maximum(tt - 3.5, 0) * 2) * 0.03
place(sfx, reverb(sh, 3.0, 0.6, 4), 12.2)
# final low hit with tail
n = int(3 * SR); tt = np.arange(n) / SR
hit = np.sin(2 * np.pi * 45 * tt) * np.exp(-tt * 2.0) * 0.45 + lp_fast(rng.standard_normal(n), 900) * np.exp(-tt * 9) * 0.25
hit[:480] *= np.linspace(0, 1, 480); place(sfx, reverb(hit, 3.5, 0.4, 5), 15.0)
sfx = sfx

# ---- 5. Ambience: soft room tone / air (brown-ish noise)
amb = np.cumsum(rng.standard_normal((N, 2)), 0); amb -= np.stack([lp_fast(amb[:, c], 2) for c in range(2)], 1)
amb = np.stack([bp_fast(amb[:, c], 60, 1200) for c in range(2)], 1); amb /= np.abs(amb).max(); amb *= 0.04

stems = {"pad": pad, "sub": sub, "plucks": pl, "sfx": sfx, "ambience": amb}
gains = {"pad": 1.3, "sub": 0.8, "plucks": 1.6, "sfx": 1.0, "ambience": 1.0}
def write(path, x):
    x = np.clip(x, -1, 1); w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR)
    i = (x * 8388607).astype("<i4"); b = np.frombuffer(i.tobytes(), np.uint8).reshape(-1, 4)[:, :3]
    w.writeframes(b.tobytes()); w.close()
mix = np.zeros((N, 2))
for k, s in stems.items():
    s = s[:N] * gains[k]; write(os.path.join(OUT, "stems", k + ".wav"), s); mix += s
fade = np.ones(N); fi = int(0.5 * SR); fo = int(2.0 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
mix *= fade[:, None]; mix /= np.abs(mix).max() / 0.89
write(os.path.join(OUT, "mix.wav"), mix); print("wrote", OUT)
