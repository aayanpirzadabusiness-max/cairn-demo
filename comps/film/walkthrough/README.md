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
