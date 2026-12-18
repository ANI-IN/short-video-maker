"""Space carving (visual hull): keep the voxels that fall inside the outline in every photo so far.
usage: python recon_carve.py <viewdir> <out.json>   Uses only the images and the known camera angles."""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image
src, out = Path(sys.argv[1]), Path(sys.argv[2])
G, HALF = 56, 1.45
ax = (np.arange(G) + 0.5) / G * 2 * HALF - HALF
X, Y, Z = np.meshgrid(ax, ax, ax, indexing="ij")
keep = np.ones(X.shape, bool)
views = [(i * 10, 0) for i in range(36)] + [(i * 30, 50) for i in range(12)]
masks = [np.array(Image.open(src / f"view{n:02d}.png"))[..., 3] > 127 for n in range(len(views))]
# order the carving the way the film shows it: front, side, then filling in the angles
first = [0, 9, 4, 13, 36, 39, 42, 45]
order = first + [n for n in range(48) if n not in first]
stages = {}
for count, n in enumerate(order, 1):
    az, el = map(math.radians, views[n])
    right = (math.cos(az), math.sin(az), 0.0)
    up = (-math.sin(az) * math.sin(el), math.cos(az) * math.sin(el), math.cos(el))
    u = X * right[0] + Y * right[1] + Z * right[2]; v = X * up[0] + Y * up[1] + Z * up[2]
    px = np.clip(((u / 3.2 + 0.5) * 480).astype(int), 0, 479); py = np.clip(((0.5 - v / 3.2) * 480).astype(int), 0, 479)
    keep &= masks[n][py, px]
    if count in (1, 2, 4, 8, 16, 48):
        inner = keep.copy()
        for d in range(3):
            inner &= np.roll(keep, 1, d) & np.roll(keep, -1, d)
        surface = np.argwhere(keep & ~inner)
        stages[str(count)] = {"count": int(keep.sum()), "voxels": surface.tolist()}
out.write_text(json.dumps({"grid": G, "half": HALF, "stages": stages}))
print({k: s["count"] for k, s in stages.items()})
