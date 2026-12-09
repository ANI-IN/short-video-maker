# Synthesised music bed for the Dexity promo: 100 BPM, Am-F-C-G, built sample by sample (no third-party audio).
import math, random, wave, struct, sys
SR = 48000; DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 59.2; N = int(SR * DUR)
BEAT = 0.6; BAR = 4 * BEAT
DROP = 6.2; LIFT = 44.0; END_CARD = 49.2
def hz(m): return 440 * 2 ** ((m - 69) / 12)
CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]   # Am F C G
L = [0.0] * N; R = [0.0] * N
def add(i, l, r):
    if 0 <= i < N: L[i] += l; R[i] += r
random.seed(7)
# pad: detuned additive saws, slow swell, per bar
for b in range(int(DUR / BAR) + 1):
    t0 = b * BAR; ch = CH[b % 4]
    for n in ch + [ch[0] - 12]:
        f = hz(n)
        for det, pan in ((-0.12, 0.3), (0.12, 0.7)):
            ff = f * 2 ** (det / 12); s0 = int(t0 * SR); s1 = min(N, int((t0 + BAR + 0.3) * SR))
            for i in range(s0, s1):
                t = i / SR - t0; env = min(1, t / 0.6) * min(1, (BAR + 0.3 - t) / 0.5)
                ph = ff * t; v = sum(math.sin(2 * math.pi * k * ph) / k for k in (1, 2, 3, 4)) * 0.010 * env
                add(i, v * (1 - pan), v * pan)
# pluck arpeggio, 8th notes, from the hook on; brighter after the lift
for k in range(int(DUR / (BEAT / 2))):
    t0 = k * BEAT / 2
    if t0 < 1.2 or t0 > DUR - 1.5: continue
    ch = CH[int(t0 / BAR) % 4]; n = (ch + [ch[0] + 12])[k % 4] + 12; f = hz(n)
    amp = 0.045 if t0 < DROP else 0.06; amp *= 1.25 if t0 >= LIFT else 1
    pan = 0.35 if k % 2 else 0.65
    for i in range(int(t0 * SR), min(N, int((t0 + 0.45) * SR))):
        t = i / SR - t0; env = math.exp(-t * 9)
        v = (math.sin(2 * math.pi * f * t) + 0.35 * math.sin(4 * math.pi * f * t) * math.exp(-t * 20)) * amp * env
        add(i, v * (1 - pan), v * pan)
# kick on every beat after the drop, with sidechain-style ducking of everything else
kicks = [DROP + j * BEAT for j in range(int((DUR - DROP - 1.2) / BEAT))]
duck = [1.0] * N
for t0 in kicks:
    for i in range(int(t0 * SR), min(N, int((t0 + 0.3) * SR))):
        t = i / SR - t0; duck[i] = min(duck[i], 0.55 + 0.45 * min(1, t / 0.28))
for i in range(N): L[i] *= duck[i]; R[i] *= duck[i]
for t0 in kicks:
    ph = 0.0
    for i in range(int(t0 * SR), min(N, int((t0 + 0.35) * SR))):
        t = i / SR - t0; f = 48 + 90 * math.exp(-t * 28); ph += f / SR; v = math.sin(2 * math.pi * ph) * math.exp(-t * 9) * 0.22
        add(i, v, v)
# soft hats on off-beats from the lift
for t0 in [LIFT + BEAT / 2 + j * BEAT for j in range(int((DUR - LIFT - 1.5) / BEAT))]:
    prev = 0.0
    for i in range(int(t0 * SR), min(N, int((t0 + 0.06) * SR))):
        t = i / SR - t0; w = random.uniform(-1, 1); hp = w - prev; prev = w; v = hp * math.exp(-t * 70) * 0.03
        add(i, v * 0.6, v * 0.4)
# riser into the drop and into the end card
for t1 in (DROP, END_CARD):
    for i in range(int((t1 - 1.6) * SR), int(t1 * SR)):
        t = (i / SR - (t1 - 1.6)) / 1.6; v = random.uniform(-1, 1) * 0.05 * t * t
        add(i, v, v)
# master fade
for i in range(N):
    t = i / SR; g = min(1, t / 0.8) * min(1, max(0, (DUR - t) / 2.5)); L[i] *= g; R[i] *= g
pk = max(max(abs(x) for x in L), max(abs(x) for x in R)); sc = 0.7 / pk
with wave.open(sys.argv[2] if len(sys.argv) > 2 else 'music.wav', 'w') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(struct.pack('<hh', int(L[i] * sc * 32767), int(R[i] * sc * 32767)) for i in range(N)))
print('music ok')
