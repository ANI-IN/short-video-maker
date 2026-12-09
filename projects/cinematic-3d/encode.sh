#!/bin/zsh
# Final encode: 16-bit PNG frames + mixed audio -> polished H.264 MP4.
# - fade from/to black, gentle vignette, fine luma grain (hides 8-bit banding in dark gradients)
# - x264 CRF 14, preset slow, yuv420p, BT.709 tags, faststart (plays everywhere: QuickTime, Slack, web)
# - audio: loudness-normalised to -14 LUFS / -1 dBTP, AAC 256k
cd "${0:A:h}"
ffmpeg -y -framerate 24 -i frames/f_%04d.png -i audio/mix.wav \
  -filter_complex "[0:v]format=rgb48le,vignette=angle=PI/5:mode=forward,fade=t=in:st=0:d=0.8,fade=t=out:st=16.6:d=1.4,noise=c0s=3:c0f=t,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv[v]; \
                   [1:a]loudnorm=I=-14:TP=-1:LRA=11[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset slow -crf 14 -tune film -profile:v high -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart monolith_field.mp4
