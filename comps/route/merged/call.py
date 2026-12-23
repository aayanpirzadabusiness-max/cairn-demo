"""Puts the drawing's data together: the app's own answers (full.mjs) and the true roads on the picture (merge.mjs)."""
import json
o=json.load(open('/tmp/w/ref/full.json')); t=json.load(open('/tmp/w/ref/true.json')); T=[]; ix={}
def n(s):
    if s not in ix: ix[s]=len(T); T.append(s)
    return ix[s]
A={k:[n(v['k']),n(v['v']),n(v['why']),n(v['big']),n(v['bigl']),n(v['btn']),n(v['foot']),v['vans'],[n(m) for m in v['more']]] for k,v in o['out'].items()}
json.dump(dict(vans=o['vans'],ways={k:t[k] for k in('V1','V2','V3','BASE') if k in t},places=t['places'],answers=A,text=T,faults=o['pbs'],reg=o['reg'],tyres=o['ty'],base=o['base']),open('/home/claude/cairn-demo/comps/dispatch-try/call.json','w'),separators=(',',':'),ensure_ascii=False)
print(len(A),'answers',len(T),'texts',[(v['id'],v['drive'],v['arrive']) for v in o['vans']],o['base'])
