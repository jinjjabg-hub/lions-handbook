#!/bin/bash
# build.sh <outdir> : renders both formats and encodes with sound.wav
O=$1; J=2
for f in "1920 1080 fl" "1080 1920 fp"; do set -- $f; for k in $(seq 0 $((J-1))); do node render.js $1 $2 $3 60 "" $k/$J & done; done; wait
enc(){ ffmpeg -loglevel error -y -framerate 60 -i $1/%04d.jpg -i sound.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:v libx264 -preset medium -crf 17 -maxrate 16M -bufsize 24M -profile:v high -c:a aac -b:a 256k -movflags +faststart -t 7 $O/$2; }
enc fl lions_roar_landscape.mp4 & enc fp lions_roar_portrait.mp4 & wait
