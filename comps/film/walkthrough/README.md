# The full walkthrough film

136.5 seconds, 16:9. Every screen of the dashboard, filmed from the real app with made-up data.

1. `rec.mjs <scene> 1 3` films one screen a frame at a time at three times normal sharpness (scenes are in `scenes.mjs`).
2. `plates.mjs` sets the titles and captions (`caps.json` holds the captions and their times).
3. `walk.py still 9 30 97` draws single frames to check; `walk.py part name first last` renders one piece.
4. `laptop.py` is the opening shot, on the pictures made by `../blender`.
5. `sound.py` makes the soundtrack from scratch, so nobody else owns any of it.
6. Join the pieces with ffmpeg's concat, `-c copy`, then add the sound.

It uses the first film's camera and instruments from `../camera`. Paths point at `/tmp/w/walk` and `/tmp/w/vid`.
No makers' names, no staff names; every figure is sample data and the end card says so.


## Second version (24 Dec 2026): new voice, new captions

- **Script:** `script.py` holds every spoken line, when it may be said, its caption, where it sits and its small sample-data note.
- **Picture:** `clean.sh` draws the film with no words (`CLEAN=1`), then `cap.py` lays the captions over it (`fin.sh`). Changing a caption needs only `plates2.mjs` and `fin.sh`, about seven minutes.
- **Captions:** each word lights as it is spoken. Times come from `words.json`, written by `voice/mix3.py` from the finished voice. `chk.py` fails if a spoken word is missing or fades early.
- **Voice:** ZONOS3-Mini by Zyphra, stock voice "Rupert" (Apache 2.0, commercial use allowed), run on this machine with its own server. `voice/rec3.py` records takes with the delivery settings for each scene, `voice/cut3.py` marks every take line by line, `voice/choose3.py` ranks them, `voice/mix3.py` places and mixes them.
- **Footage:** `patch.py` takes the internal project name off the foot of the filmed report.
- HTS must approve the film, and confirm the 73 fleets in 11 weeks, the 24/7 line and the £200 callout, before anyone outside sees it.
