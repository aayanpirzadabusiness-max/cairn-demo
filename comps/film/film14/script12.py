"""every line of the film, recorded again: he is asked to take his time, so nothing has to be slowed down afterwards"""
HOW="(speaking slowly and clearly, calm)"
P={
'open':["You never know when a tyre's going to go.","But what if you knew which ones were close?"],
'name':["This is Tyre Logic. Fleet tyre management, for lorries, vans, tractors and telehandlers.","It tells you which tyres need changing, and when."],
'check':["Give us your registrations, and we pull up every past test, and every advisory.","Then we rank them, worst first. You'd start with these three.","This one's been close to the limit before."],
'tyre':["Then we come out regularly, and measure every tyre.","Tread. Pressure. Age.","And each one's got a date.","About twenty four days, till this one's down to three mil."],
'port':["It's all on your portal.","Four are due in the next month."],
'price':["Planned, that's four hundred and sixty.","On the road, it's fourteen hundred and forty.","That's the tyre, the callout, and a day stood still."],
'book':["So say yes once, and we do the rest.","All four get done on the thirty first, in one visit.","No phone calls. And it fits the system you already use."],
'save':["Paying tyre by tyre jumps about.","A monthly contract takes the top off it."],
'proof':["Your tyre records are done for you, every month.","Change one figure, and it shows.","Put it back, and they all match."],
'side':["And on our side, it's every fleet, in one place.","And this is today. Three vans, out before it's light."],
'call':["There's a driver stuck outside Uhlapool. Who can get there first?","It asks what you'd ask. Then it tells you, go now, or leave it till morning."],
'vans':["Then it times every van, by road.","Van One's there first, so Van One goes."],
'phone':["No signal up there. Doesn't matter.","Big buttons, for cold hands.","The driver signs, and it sends itself when it can.","And he's back on the road."],
'end':["And you see what was planned, and what wasn't.","And that first tyre? Changed, with fifteen days to spare.","Nothing happened."],
'loyal':["Already got someone for your tyres?","Ask them which one goes next."],
'last':["That's Tyre Logic. Know before it goes.","Send us one registration. We'll show you."],
'free':["Send us one registration. We'll show you.","The first check's free."],
}

from script10 import P as P10
for k in('open','price','vans','phone','today'): P[k]=P10[k]
P['end']=P10['end']; P['all']=P10['all']; P['last']=P10['last']; P['name0']=P10['name']; P['call0']=P10['call']
P['noth']=["Changed, with fifteen days to spare.","Nothing... happened."]
