import sys; sys.path[:0]=['/tmp/w/tl']; from landr import *
for v in ('V1','V2','V3'): print(v,[(m,[round(float(x),3) for x in van(v,m)]) for m in (421,430,440,450,460,475,490,510,530,560,600,654)], 'path',len(VAN[v]))
print('ULL',ULL,'OUR',OUR); print({k:(v[0].tolist(),v[-1].tolist(),len(v)) for k,v in SUG.items()}); print(ARR if 'ARR' in globals() else '')
