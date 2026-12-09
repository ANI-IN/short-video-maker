#!/bin/zsh
# Full render: builds the scene from scene.py and renders all frames on the Metal GPU.
# Resumable: existing frames are skipped (render.use_overwrite = False is set via --render).
cd "${0:A:h}"
mkdir -p frames logs
start=$(date +%s)
caffeinate -ims blender -b --factory-startup --python scene.py -- --render > logs/render.log 2>&1
echo "TOTAL_SECONDS $(( $(date +%s) - start ))" | tee -a logs/render.log
