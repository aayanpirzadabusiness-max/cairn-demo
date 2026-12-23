# CAIRN: one world (plan of 22 Dec 2026, evening)

Aayan's instruction: hold every screen to the standard of the new Live Operations. No approvals needed overnight. "Good enough" is not the bar.
Rejected before, never return to: grid floors on black, round dials, a model on a plinth, HUD styling, hatch patterns, three equal cards, rows of small statistics.

## The idea
Every screen is a real place in the Highlands, in real light. The land, the sky and the vehicle are the subject; smoked glass carries one question and one answer; red is only ever the one thing to press or the one thing gone wrong.
The time strip from Live Operations is the house instrument: a day (Live Operations), a year (Savings), eleven weeks (Performance).

## Critique of what is there (scored against his references, 10 = as good as them)
| Screen | Now | Why |
|---|---|---|
| Live Operations | 9 | done tonight |
| Fleet Portal | 5 | the lorry is a grey X-ray in a void; side panel holds 14 figures |
| Clients | 5 | same lorry again; not about clients |
| Overview | 5 | grey relief, three separate sets of statistics |
| Callout Dispatch | 4 | flat black and white map with road signs, ten-field form |
| Fleet Assessment | 4 | the pitch's best moment shows line drawings on black |
| Performance | 4 | big number and a bar chart: any template |
| Savings | 3 | grey bars, hatching, three equal cards |
| Inspections | 6 | clear and usable, but plain; keep it bright for outdoors |
| The frame | 2 | white menu and bar round black scenes; 250 px lost to a menu |

## Steps (each one: build, look, critique, fix, test, commit, update the live demo)
1. **Frame**: the floating rail and clear top bar from Live Operations on every screen, dark in both themes. Daylight keeps light working surfaces (tables, forms, Inspections, documents).
2. **World pictures**: Blender (Cycles) with the real elevation and the lit satellite land. First light over the firths; blue hour; the yard: wet tarmac with the real skyline behind Invergordon. Cameras are known, so real clients can be lit at their exact places.
3. **Vehicles**: modelled properly in Blender (cab, glass, lights, chassis, wheels, tread), light baked in, shown in the existing viewer so every tyre stays pressable. Unbranded. HGV family first, then van, tractor, telehandler, pickup, car.
4. **Fleet Portal**: the vehicle in the yard. One tyre, one number, one action. The rest one press away.
5. **Overview**: first light over the Highlands, the promise, one line of proof. Scrolling comes down to the yard.
6. **Callout Dispatch**: the real lit land at the hour of the call, centred on the vehicle. Same decision panel as Live Operations. Three questions, not ten.
7. **Clients**: every client a light on the land. Search, pick, open.
8. **Fleet Assessment**: registrations bring the vehicles out of the dark, one by one, then the check runs along the line.
9. **Performance**: one mark for one real job, eleven weeks, callouts in red.
10. **Savings**: the year as a road for each way to pay: planned visits, breakdowns, the bill at the end.
11. **Inspections**: bright, big, glove-friendly; the tread itself is drawn as it is measured.
12. **Last pass**: phone, tablet, keyboard, contrast, speed, offline, every button, every figure agrees.

## Checks on this plan
- Page stays under 1.5 MB: old styles come out as new ones go in. Pictures and models are separate files, loaded when needed.
- Phones: stills are cheap; the 3D vehicle falls back to a rendered still, never to a line drawing.
- Honest: land, light direction and skyline are real; haze and time of day are for looks; sample-data badge stays; no maker's logos; no invented statistics.
- No sums change: forecasting, risk and the route planner stay exactly as they are.
- Risk: vehicle modelling could eat the night. Limit: HGV family first, ship it, then the others; the frame and pictures lift every screen even if a model waits.
