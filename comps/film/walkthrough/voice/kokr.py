import sys,soundfile as sf,time; from kokoro_onnx import Kokoro
k=Kokoro('kok.onnx','kokv.bin'); print([v for v in k.get_voices() if v[0]=='b'])
REF="A tyre never fails at a good time. So let's see it coming. Your whole fleet, on one screen. Out here, the signal drops. The job doesn't. Because the best breakdown is the one that never happens."
for v in ('bm_george','bm_fable','bm_lewis','bm_daniel','bf_emma','bf_isabella','bf_lily','bf_alice'):
    t=time.time(); y,sr=k.create(REF,voice=v,speed=.95,lang='en-gb'); sf.write(f'aud/k_{v}.wav',y,sr); print(v,round(len(y)/sr,1),round(time.time()-t,1))
