# Kickoff prompt (paste into a new Claude Code session on this repo)

You are building the CAIRN demo: a fleet tyre system for Highland Tyre Services (HTS) in Invergordon. It must make a fleet manager want to sign with HTS within five minutes.

1. Read CLAUDE.md in full. It is the source of truth. Skim `docs/HTS fleet tyre AI plan v4.pdf` for background; CLAUDE.md wins where they differ. `docs/HTS fleet tyre system summary.pdf` is what HTS has been promised: every section must do what it says, under the same names.
2. Before any code, give me a short plan: file structure, how the seeded made-up data generator works (73 clients, ~400-600 assets, real Highland postcodes), build order per CLAUDE.md, and anything unclear or contradictory. Then wait for "go".
3. After "go", build one section at a time: data generator first, then the live postcode map. After each section: screenshot at 375 px and desktop with no console errors, tell me in 2-3 lines what you built, commit and push, then wait for "next".
4. Follow the "Effort level" section of CLAUDE.md exactly: tell me to switch to extra-high before the forecasting maths, route planner and final quality check, and back to high after.
5. Always: made-up data only; every number agrees across screens and is tappable to show the working; British spelling and units; nothing template-looking; genuinely works offline (test with network off); ask rather than guess.
