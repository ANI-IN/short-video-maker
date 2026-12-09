#!/bin/zsh
# Full trailer render (resumable). Builds scene incl. cloth settle, renders 720 frames on Metal GPU.
cd "${0:A:h}"; mkdir -p frames logs
start=$(date +%s)
caffeinate -ims blender -b --factory-startup --python villain_scene.py -- --render > logs/render.log 2>&1
echo "TOTAL_SECONDS $(( $(date +%s) - start ))" | tee -a logs/render.log
