#!/bin/sh
# Rebuilds the silent ContextCue demo excerpt from the official Blender source:
# https://download.blender.org/demo/movies/BBB/bbb_sunflower_1080p_30fps_normal.mp4.zip
# Usage: scripts/cut-demo.sh path/to/bbb_sunflower_1080p_30fps_normal.mp4 [out.mp4]
# Segments are source-film seconds cut on shot boundaries. Changing them means
# re-timing src/media/demoPackage.json and running `npm run media:vtt`.
set -e
src=$1
out=${2:-assets/contextcue-demo.mp4}
segments="44.00:60.50 60.50:73.83 79.97:94.17 117.10:125.30 131.30:147.00 182.17:184.93 184.93:190.40 193.77:196.60"

filters=""; inputs=""; n=0
for seg in $segments; do
  filters="$filters[0:v]trim=start=${seg%%:*}:end=${seg##*:},setpts=PTS-STARTPTS[v$n];"
  inputs="$inputs[v$n]"; n=$((n+1))
done

ffmpeg -v error -y -i "$src" \
  -filter_complex "${filters}${inputs}concat=n=$n:v=1:a=0,scale=1280:720,format=yuv420p[out]" \
  -map "[out]" -an -c:v libx264 -profile:v high -level 4.0 -preset slow -crf 22 \
  -r 30 -g 60 -movflags +faststart "$out"
ffprobe -v error -show_entries format=duration,size -of compact "$out"
