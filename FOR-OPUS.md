# For Opus: found during the redesign, not fixed there

Design work only was done on `softr-parity`. These need logic, data or engine changes.

## Not redesigned yet
- **Clients, Performance & Analytics, Inspections** (screens 7 to 9 of the design run) still have the old layout. They only pick up shared token changes.

## Bugs
| Screen | What is wrong | What is needed |
|---|---|---|
| Savings Forecast | The line under the headline says "4% less than pay as you go" whichever plan is chosen. It is always the managed contract's figure, so with Full outsourcing selected (15% dearer) it reads as wrong. | Work the percentage out for the selected plan, or name the managed contract in the sentence. |
| Callout Dispatch, any flat map | `FlatMap(...).destroy()` in `src/locked/js/map-engine.js` leaves its canvas and buttons in the page, so each redraw stacks another. Dispatch now empties the holder itself. | Remove the canvas inside `destroy()`, then take the workaround out of `drawMap()` in `12-dispatch.js`. |
| Callout Dispatch | Road number signs draw on top of the red vehicle marker when they fall in the same place. | Draw the callout marker after the road signs in the map engine. |
| Fleet Assessment | Result rows use `aria-expanded` on a plain table row, which screen readers do not support there. Tests rely on the attribute. | Put a real button in the first cell, or make the table a tree grid, and update the tests. |

## Tests to add
- Light theme: nothing checked that text in form boxes is readable, and it was not (white on white in Fleet Assessment, the Fleet Portal client picker and Callout Dispatch). Fixed; needs a test.
- Callout Dispatch: the guide line should end on the vehicle's marker for any vehicle chosen.
