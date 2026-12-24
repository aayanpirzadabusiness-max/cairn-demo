cd /tmp/w/v2; mkdir -p raw5 tk5; . /tmp/w/voice/v/bin/activate
D=""
for s in $1; do for g in $2; do k=$(printf g%02d_%02d $g $s); [ -s tk5/$k.wav ] && continue
T=$(python3 -c "
import sys; sys.path.insert(0,'/tmp/w/walk'); from script import GROUPS,BY; print(' '.join(BY[i][3] for i in GROUPS[$g]))")
lb/bin/llama-tts -m vg/q8.gguf -mm vg/mmproj-VoxCPM2-BF16.gguf -t 2 --seed $((700+s*19+g)) --tts-speaker-file smp/desc.wav -p "$D$T" --output raw5/$k.wav > raw5/last.log 2>&1 && dpdfnet enhance raw5/$k.wav raw5/${k}_c.wav --model dpdfnet8_48khz_hr > /dev/null 2>&1 && mv raw5/${k}_c.wav tk5/$k.wav; echo "$k $(date +%T)" >> rec5.log; done; echo "PASS $s $(date +%T)" >> rec5.log; done; echo ALL >> rec5.log
