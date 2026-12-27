# The voice (26 December 2026)

Built-in voice "UK_George" from Ming-3.0-tts-0.5B (Ant Group), MIT licence: https://huggingface.co/inclusionAI/Ming-3.0-tts-0.5B
Runs on this computer's processor; no account, no credits.

1. `gen.py` reads `scr.py`, one take of every part per seed. "Ullapool" is written "Ulla-pool" so it is said correctly.
2. `pick.py` scores each take; `pick.json` holds the ones used.
3. `layN.py` places every phrase against the picture and writes `wordsE.json` for the captions.
4. `sndE.py` mixes. `capG.py` draws the captions over the clean pictures made by `cF.py` and `cT.py`.

To run it on a processor: `cuda` becomes `cpu` in modeling_bailingmm.py, and the last step in audio_tokenizer/istft.py is done in ordinary (32-bit) numbers.
Its makers ask that AI speech is labelled as AI where it could be taken for a real person.

## Second pass (27 December 2026)
`gen3.py` recorded many more takes. `ear.py` scores them with VoiceJudge (Apache 2.0, trained on people's ratings of Chinese speech, so a guide only) and UTMOS.
`best.py` and `mini.py` choose the read of every sentence (`pickline.json`); `layB.py` places them. The model's breath tag drops words: do not use it.

## Third pass (27 December 2026): the voice in the film now
"Clive" on ElevenLabs v4, free plan: private preview only, with credit to elevenlabs.io. Not for clients. No recordings are kept here.
`clive/s.py` is the shorter script (1,764 characters), `clive/layC.py` places it. The Ming voice above stays as the one that can be used with clients (`wordsE.george.json`).
