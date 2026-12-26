#!/bin/bash
# join5.sh out.mp4 [n]  : every scene end to end, with the sound (n = no captions)
cd /tmp/w/tl/cam; l=parts5/j${2}.txt; : > $l
for n in $(python3 -c "import json;print(' '.join(s['n'] for s in json.load(open('clock.json'))['seg']))"); do f=parts5/$n${2:+.n}.mp4; [ -f $f ] || { echo "missing $n"; exit 1; }; echo "file '$PWD/$f'" >> $l; done
ffmpeg -v error -y -f concat -safe 0 -i $l -i mix13.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart "$1"; ffprobe -v error -show_entries stream=codec_type,duration,nb_frames -of csv "$1"
