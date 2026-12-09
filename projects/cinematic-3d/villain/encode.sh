#!/bin/zsh
# Trailer encode: frames + mix -> H.264 MP4 with letterbox (2.39:1 bars), fades, grain, -14 LUFS audio.
cd "${0:A:h}"
ffmpeg -y -framerate 24 -i frames/f_%04d.png -i audio/mix.wav \
  -filter_complex "[0:v]format=rgb48le,vignette=angle=PI/5,drawbox=x=0:y=0:w=iw:h=138:color=black:t=fill,drawbox=x=0:y=ih-138:w=iw:h=138:color=black:t=fill,fade=t=in:st=0:d=1.0,fade=t=out:st=28.6:d=1.4,noise=c0s=4:c0f=t,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv[v];[1:a]loudnorm=I=-14:TP=-1:LRA=11[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset slow -crf 15 -tune film -profile:v high -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart iron_regent_trailer.mp4
