# The voice (26 December 2026)

Built-in voice "UK_George" from Ming-3.0-tts-0.5B (Ant Group), MIT licence: https://huggingface.co/inclusionAI/Ming-3.0-tts-0.5B
Runs on this computer's processor; no account, no credits.

1. `gen.py` reads `scr.py`, one take of every part per seed. "Ullapool" is written "Ulla-pool" so it is said correctly.
2. `pick.py` scores each take; `pick.json` holds the ones used.
3. `layN.py` places every phrase against the picture and writes `wordsE.json` for the captions.
4. `sndE.py` mixes. `capG.py` draws the captions over the clean pictures made by `cF.py` and `cT.py`.

To run it on a processor: `cuda` becomes `cpu` in modeling_bailingmm.py, and the last step in audio_tokenizer/istft.py is done in ordinary (32-bit) numbers.
Its makers ask that AI speech is labelled as AI where it could be taken for a real person.
