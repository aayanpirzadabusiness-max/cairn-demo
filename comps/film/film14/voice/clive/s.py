S={0:"You never know when a tyre's going to go.",1:"But what if you knew which ones were close?",2:"This is Tyre Logic.",3:"Fleet tyre management, for HGVs, vans, tractors and telehandlers.",4:"It tells you what needs changing, and when.",
5:"Give us your registrations,",6:"and we pull up every past test and advisory.",7:"Then we rank them, worst first.",8:"Start with these three.",9:"This one's been close before.",
10:"We come out regularly, and measure every tyre.",11:"Tread.",12:"Pressure.",13:"Age.",14:"Each one gets a date.",15:"Likely mid-January,",16:"this one's down to three mil.",17:"It's all on your portal.",18:"Four due in the next month.",
19:"Planned, that's £460.",20:"On the road, £1,440.",21:"The tyre, the callout, and a day stood still.",
22:"Say yes once, and we do the rest.",23:"All four done on the 31st, in one visit.",24:"No phone calls.",25:"And it fits the system you use now.",
26:"Paying tyre by tyre jumps about.",27:"A monthly contract takes the top off it.",
28:"Your records are done for you, every month.",29:"Change one figure, and it shows.",30:"Put it back, and they match.",
31:"On our side, every fleet in one place.",32:"This is today.",33:"Three vans, out before it's light.",34:"But you can't plan a puncture.",35:"Ring us, day or night.",
36:"This driver's stuck outside Ullapool.",37:"His call comes straight to our control room.",38:"Where is he?",39:"Can the load wait?",40:"What's wrong?",41:"A blown tyre won't wait, so we go now.",
42:"We see what every van's on, and when it's free.",43:"The software times each one by road.",44:"Van 1 gets there first, so Van 1 goes.",45:"One press, and it's on his phone.",
46:"No signal up there.",47:"Doesn't matter.",48:"Big buttons, for cold hands.",49:"He signs, and it sends itself when it can.",50:"And he's back on the road.",
51:"So who pays for that?",52:"Pay as you go?",53:"You do.",54:"Every time.",55:"On a managed contract,",56:"the aim is you never need one.",
57:"We check every tyre,",58:"change them before they wear out,",59:"book the visits,",60:"and send a report every month.",61:"On our full contract, we do the lot.",62:"Callouts included.",63:"One monthly price.",64:"The best callout is the one that never happens.",
65:"And that first tyre?",66:"Changed, with a couple of weeks to spare.",67:"Nothing happened.",68:"Already got someone for your tyres?",69:"Ask them which one goes next.",70:"Tyre Logic. Predict. Plan. Protect.",71:"Send us one registration. We'll show you."}
U={8:None,9:"This one's been close before.",14:"Then a date.",17:"On your portal,",18:"four are due soon.",21:"Tyre, callout, and a day stood still.",23:"All four, one visit, on the 31st.",24:None,25:"It fits the system you use now.",27:"A monthly contract smooths it out.",28:"Your records, done for you every month.",32:None,35:"Ring us, day or night.",41:"A blown tyre can't wait, so we go now.",42:"We see when every van's free.",44:"Van 1 gets there first, so he goes.",46:"No signal?",49:"He signs, and it sends when it can.",58:"change them in time,",60:"and report every month.",61:"Full contract? We do the lot.",66:"Changed, about two weeks early."}
for k,v in U.items():
    if v is None: S.pop(k)
    else: S[k]=v
U2={1:"But what if you did?",5:"Give us your regs,",9:None,10:"We come out and measure every tyre.",22:"Say yes once, and we do the rest.",25:None,28:"Your records, done every month.",30:None,31:"For us, every fleet in one place.",37:"He rings our control room.",44:"Van 1's quickest, so he goes.",49:"The driver signs, and it sends when it can.",51:"So who pays?"}
for k,v in U2.items():
    if v is None: S.pop(k)
    else: S[k]=v
U3={8:"Start with these three.",14:None,23:"All four, in one visit.",25:"And it fits the system you use now.",31:"We see every fleet in one place.",41:"A blown tyre can't wait. We go now.",42:"The software finds the quickest van, by road.",43:None,44:"So Van 1 goes.",45:"One press, it's on his phone."}
for k,v in U3.items():
    if v is None: S.pop(k,0)
    else: S[k]=v
S[5]='Give us your registrations,'
CH=((0,21),(22,50),(51,71)); C=[' '.join(S[i] for i in sorted(S) if a<=i<=b) for a,b in CH]
if __name__=='__main__':
    exec(open('/tmp/w/r5/scr.py').read()); O=dict((i,t) for _,I,L in P for i,t in zip(I,L)); print('old',len(' '.join(O[i] for i in range(72))),'new',len(' '.join(S[i] for i in sorted(S)))); print(sorted(((len(S[i]),i) for i in S),reverse=True)[:26])
