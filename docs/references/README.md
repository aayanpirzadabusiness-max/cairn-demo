# Design references (chosen by Aayan)

Concept designs from social media, not real products. Take the feel, not the layout. Read alongside DESIGN.md.

## A: "The whole fleet, on one big screen" (ref-A-*.jpg)
Take:
- Dark, calm, premium mood; real terrain/satellite imagery behind the UI (for us: 3D Highland terrain).
- Vehicle line drawings (outline side view) with the problem area highlighted in red. For CAIRN: outline drawing of each vehicle type with the affected tyre/axle lit up in risk colour.
- One big expressive number (e.g. "73.3%") with a thin precise gauge beside it. For CAIRN: tread remaining / risk score.
- Large, light, elegant headings ("Accident Overview") over the map; small timestamp under them.
- Floating translucent panels over the map, stacked as cards per vehicle, status word in colour (Accident = red, Breakdown = amber).
- Small 3D vehicle model with flowing lines in the detail panel.
- Thin top nav: Live Map, Fleet, Routes, Analytics, Maintenance.
Avoid: thin grey text on blurred photos (fails contrast), glass so blurry it hides data, decorative numbers with no meaning.

## B: "Smarter deliveries. Real-time" (ref-B-*.jpg)
Take:
- Dark navy UI with one bright blue accent; dark map with a glowing blue route line and clear start/end markers.
- Bottom map strip of 3 big stat chips: next turn, distance remaining, ETA. For CAIRN: next job, miles remaining on run, ETA / fuel saved.
- Job card: ID, distance in big type, vertical from/to timeline, assigned person with a call button.
- Slim icon sidebar with expanding sub-menu.
- Panels animating in and assembling as a scene (good for presenter mode and section transitions).
Avoid: generic avatars and stock photos, US-style data, cramped tiny tables.

## Combined CAIRN direction
Dark premium ops look (A's restraint + B's clarity), 3D Highland terrain map as the stage, translucent but high-contrast panels, vehicle outline drawings with tyre-level highlights, one hero number per panel, bright single accent plus the red/amber/green risk scale, glowing route lines, bottom stat chips on the map, choreographed panel motion. Must still pass WCAG AA contrast and work at 375 px.
