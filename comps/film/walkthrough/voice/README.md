# The voiceover

No real person's voice was copied, and nothing was paid for.

- The voice starts from Kokoro-82M's British voice `bm_lewis` (Apache 2.0) and is spoken by Qwen3-TTS 1.7B Base (Apache 2.0). Both allow commercial use.
- `lines.json` is the script with each line's window in the film. `takes2.py` records takes, `t3.py` records the Ullapool line (spelt "Uhlapool" so it is said ULL-a-pool).
- `pick.py` listens to every take and checks it word for word. `phon.py` checks how a word is said. `acc.py` checks the accent.
- `mix.py` treats the voice and lowers the music under it.
