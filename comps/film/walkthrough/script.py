"""The final script: what is said, when it may be said, and how it is set on the picture.
In a caption '/' starts a new row, '|' ends a phrase (the next one stays hidden until it is due), '//' starts a new page.
A word followed by {n} stands for n spoken words."""
S = [
 # id, may start, must be done, spoken, caption, place, on, off, shade, note
 (1, 1.00, 4.15, "A tyre never picks a good time to fail.", "A tyre never picks / a good time to fail.", 'BL', .85, 4.40, 'soft1', None),
 (2, 4.70, 6.95, "So what if you could see it coming?", "So what if you could see it coming?", 'BL', 4.50, 7.15, 'soft', None),
 (3, 7.15, 10.60, "This is H T S. Your whole fleet, on one screen.", "This is HTS{3}. | / Your whole fleet, / on one screen.", 'TL', 7.50, 10.80, None, "All data shown is sample data."),
 (4, 11.45, 13.35, "Give us one registration,", "Give us one registration...", 'BL', 11.25, 13.85, 'soft', "Sample fleet."),
 (5, 14.10, 17.42, "and we'll read its test history before we even meet.", "...and we'll read / its test history / before we / even meet.", 'TR', 14.28, 17.68, None, "Sample fleet. DVSA link not yet live."),
 (6, 18.45, 20.95, "Nine checked. Three to look at first.", "Nine checked. | Three to look at first.", 'BL', 18.30, 21.16, None, "Sample fleet."),
 (7, 21.95, 24.10, "And here's why, vehicle by vehicle.", "And here's why, vehicle by vehicle.", 'BL', 21.80, 24.50, 'soft', "Sample fleet."),
 (8, 25.10, 28.10, "Measure a tyre once, and its countdown starts.", "Measure a tyre / once, and its / countdown starts.", 'TL', 24.95, 28.35, None, None),
 (9, 29.05, 31.00, "Pick a wheel. Any wheel.", "Pick a wheel. | / Any wheel.", ('at', 1180, 930, 56), 28.90, 31.25, None, None),
 (10, 31.70, 34.25, "This one? About twenty-four days left.", "This one? | / About 24{2} / days left.", ('at', 1470, 250, 72), 31.70, 34.50, None, None),
 (11, 34.12, 39.20, "Seventeen hundred pounds, planned. Four thousand seven hundred and twenty, at the roadside.", "£1,700{3}, planned. | / £4,720{6}, / at the roadside.", ('at', 96, 475, 56), 34.55, 39.60, None, "Four tyres, estimated. Sample fleet."),
 (12, 40.00, 42.65, "And every month, you get the proof.", "And every month, / you get the proof.", 'TR', 39.90, 42.90, None, "Aligned with DVSA guidance."),
 (13, 43.45, 48.90, "Tread. Pressure. Age. If anyone changes a record, it shows. All nineteen match.", "Tread. | Pressure. | / Age. // If anyone changes / a record, it shows. // All 19 match.", ("at", 1268, 964, 56), 43.35, 49.10, 'page', None),
 (14, 49.75, 53.00, "And you'll see the sums, before you sign a thing.", "And you'll see / the sums, before / you sign a thing.", 'TL', 49.60, 53.30, None, "Sample fleet of 22. Estimated costs."),
 (15, 54.05, 57.70, "Pay as you go jumps. A contract holds steadier.", "Pay as you go jumps. | A contract holds steadier.", 'LOW', 53.90, 57.95, 'low', None),
 (16, 59.45, 64.70, "Change the miles, and see what you could save.", "Change the miles... // and see what / you could save.", 'BL', 59.35, 64.95, 'soft', "Sample fleet of 22. Estimated costs."),
 (17, 65.85, 68.55, "Now, take a look at our side.", "Now, take / a look at / our side.", 'TR', 65.60, 68.80, None, None),
 (18, 69.55, 73.55, "From first light, our vans are planned on real Highland roads.", "From first light, / our vans are planned / on real Highland roads.", 'TOP', 69.40, 73.75, None, None),
 (19, 74.50, 76.90, "Then the phone goes.", "Then the / phone goes.", 'BL', 74.30, 77.15, 'soft', None),
 (20, 78.45, 81.45, "Lorry down. Uhlapool. Who gets there first?", "Lorry down. | / Ullapool. | / Who gets / there first?", 'TL', 78.25, 81.70, None, None),
 (21, 82.20, 87.00, "A few quick questions, and every van's timed, road by road.", "A few quick / questions, // and every van's timed, / road by road.", 'BL', 82.10, 87.20, 'soft', "Estimated arrival, not a promised response time."),
 (22, 88.00, 91.30, "Done. Van One's got the job.", "Done. | Van 1's got the job.", 'BL', 87.90, 91.65, 'deep', "Estimated arrival, not a promised response time."),
 (23, 92.45, 96.60, "No signal out there? Our technician just carries on.", "No signal out there? | / Our technician / just carries on.", 'TL', 92.25, 96.90, None, None),
 (24, 97.45, 100.35, "Big buttons, because hands get cold.", "Big buttons, / because hands / get cold.", 'TL', 97.25, 100.55, None, None),
 (25, 101.00, 103.40, "Signed on the spot.", "Signed / on the spot.", 'TL', 100.85, 103.60, None, None),
 (26, 104.65, 107.45, "Signal's back. All ten checks are in.", "Signal's back. | / All 10 checks / are in.", 'TL', 104.45, 107.70, None, None),
 (27, 108.35, 112.95, "Where are you based? Just type the town.", "Where are / you based? // Just type the town.", ('TR', 'BL'), 108.15, 113.20, (None, 'soft'), "Sample clients and figures."),
 (28, 113.70, 116.90, "The best breakdown? The one you never have.", "The best / breakdown? | / The one you / never have.", 'TL', 113.70, 117.10, None, "Sample clients and figures."),
 (29, 117.95, 121.00, "Planned visits share the miles. Callouts don't.", "Planned visits share the miles. | Callouts don't.", 'LOW', 117.80, 121.25, None, None),
 (30, 121.95, 125.60, "And that's how you keep the Highlands moving.", "And that's how you keep / the Highlands moving.", 'TOP', 121.75, 125.95, None, "Sample clients and figures."),
 (31, 127.05, 130.60, "Send us your registrations, and we'll start there.", "Send us your registrations, and we'll start there.", 'BC', 126.90, 130.80, None, None),
 (32, 131.95, 135.40, "H T S. Confidence in every journey.", "Confidence in every journey", 'END', 131.75, 136.5, None, None),
]
GROUPS = [[1, 2, 3], [4, 5], [6, 7], [8, 9, 10], [11], [12, 13], [14, 15, 16], [17, 18], [19, 20], [21, 22], [23, 24, 25], [26, 27], [28, 29, 30], [31, 32]]
BY = {s[0]: s for s in S}
