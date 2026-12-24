"""talks to the voice server on this machine: python say.py out.wav seed 'text' key=val…  (keys are control names, or t=, rate=, cfg=, dec=, hold=)"""
import sys,json,base64,urllib.request
EMB=base64.b64encode(open('/tmp/w/v2/zr/assets/default_voices/English/Rupert_en-British_M_1.embedding.npy','rb').read()).decode()
def say(out,seed,text,ctl=None,spans=None,**kw):
    b=dict(text=text,language='en_gb',text_normalization=False,stream=False,format='wav',seed=seed,speaker_mode='embedding',speaker_embedding_base64=EMB); 
    if ctl: b['controls']=ctl
    if spans: b['control_spans']=spans
    if 't' in kw: b['temperature']=kw['t']
    if 'cfg' in kw: b['speaker_cfg_scale']=kw['cfg']
    if 'ccfg' in kw: b['controls_cfg_scale']=kw['ccfg']
    if 'dec' in kw: b['decoder']=kw['dec']
    if 'hold' in kw: b['steer_hold']=kw['hold']
    cv={k:kw[k] for k in('speaking_rate','loudness','fmax') if k in kw}
    if cv: b['condition_values']=cv
    r=urllib.request.Request('http://127.0.0.1:1919/v2/generate',json.dumps(b).encode(),{'Content-Type':'application/json'})
    try: d=urllib.request.urlopen(r,timeout=900).read()
    except urllib.error.HTTPError as e: print('ERR',e.code,e.read()[:600]); raise
    open(out,'wb').write(d)
