"""Measure one command: wall time, CPU use and peak memory of its whole process tree, GPU utilisation (macOS), and the
pipeline's own per-step timings when the command is a video render.

  python3 pipeline/bench.py --label baseline --out output/bench/baseline.json -- python3 video.py make ...

Samples every 0.5 s with `ps` (no root needed). GPU utilisation comes from the IOAccelerator "Device Utilization %"
counter (macOS only; reported as null elsewhere). Peak memory is the highest summed RSS of the tree, which slightly
over-counts pages shared between processes (Chrome tabs share a lot) - treat it as an upper bound.
"""
from __future__ import annotations

import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import plat; plat.ensure_utf8()  # noqa: E401,E702
import argparse
import json
import re
import subprocess
import threading
import time
from pathlib import Path


def _tree(root: int) -> list[tuple[int, float, int]]:
    """(pid, %cpu, rss KB) for root and all its descendants."""
    out = subprocess.run(["ps", "-A", "-o", "pid=,ppid=,pcpu=,rss="], capture_output=True, text=True).stdout
    rows, kids = {}, {}
    for line in out.splitlines():
        p = line.split()
        if len(p) < 4:
            continue
        pid, ppid = int(p[0]), int(p[1])
        rows[pid] = (pid, float(p[2]), int(p[3]))
        kids.setdefault(ppid, []).append(pid)
    seen, stack = [], [root]
    while stack:
        pid = stack.pop()
        if pid in rows:
            seen.append(rows[pid])
        stack += kids.get(pid, [])
    return seen


def gpu_util() -> float | None:
    if sys.platform != "darwin":
        return None
    out = subprocess.run(["ioreg", "-r", "-d", "1", "-c", "IOAccelerator"], capture_output=True, text=True).stdout
    m = re.search(r'"Device Utilization %"=(\d+)', out)
    return float(m.group(1)) if m else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--label", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--report", help="pipeline report.json to copy per-step timings from")
    ap.add_argument("cmd", nargs=argparse.REMAINDER)
    a = ap.parse_args()
    cmd = a.cmd[1:] if a.cmd and a.cmd[0] == "--" else a.cmd
    gpu_idle = [g for g in (gpu_util() for _ in range(4)) if g is not None]
    t0 = time.time()
    p = subprocess.Popen(cmd)
    samples, stop = [], threading.Event()

    def sample():
        while not stop.is_set():
            tr = _tree(p.pid)
            samples.append({"t": round(time.time() - t0, 2), "cpu": sum(r[1] for r in tr), "rss_mb": sum(r[2] for r in tr) / 1024,
                            "gpu": gpu_util(), "procs": len(tr)})
            stop.wait(0.5)
    th = threading.Thread(target=sample, daemon=True)
    th.start()
    code = p.wait()
    stop.set(); th.join()
    wall = time.time() - t0
    ncpu = os.cpu_count() or 1
    cpu = [s["cpu"] for s in samples] or [0]
    gpu = [s["gpu"] for s in samples if s["gpu"] is not None]
    res = {
        "label": a.label, "cmd": cmd, "exit": code, "wall_s": round(wall, 1),
        "cpu_avg_pct_of_machine": round(sum(cpu) / len(cpu) / ncpu, 1), "cpu_peak_pct_of_machine": round(max(cpu) / ncpu, 1),
        "cores": ncpu, "peak_rss_mb": round(max(s["rss_mb"] for s in samples) if samples else 0),
        "gpu_idle_pct": round(sum(gpu_idle) / len(gpu_idle), 1) if gpu_idle else None,
        "gpu_avg_pct": round(sum(gpu) / len(gpu), 1) if gpu else None, "gpu_peak_pct": max(gpu) if gpu else None,
        "samples": samples,
    }
    if a.report and Path(a.report).exists():
        r = json.loads(Path(a.report).read_text(encoding="utf-8"))
        res["steps"] = r.get("steps")
        res["qc_pass"] = r.get("qc_pass")
        mp4 = Path(a.report).with_suffix("").with_suffix(".mp4")
        if mp4.exists():
            res["output_mb"] = round(mp4.stat().st_size / 1e6, 2)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(res, indent=1), encoding="utf-8")
    brief = {k: v for k, v in res.items() if k not in ("samples", "cmd")}
    print(json.dumps(brief))
    return code


if __name__ == "__main__":
    sys.exit(main())
