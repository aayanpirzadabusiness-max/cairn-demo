"""The third script: a person talking to a customer, not an advert. What is said, when it may be said, and how it is set on the picture.
In a caption '/' starts a new row, '|' ends a phrase (the next one stays hidden until it is due), '//' starts a new page.
A word followed by {n} stands for n spoken words."""
AR="Estimated arrival, not a promised response time."
S = [
 # id, may start, must be done, spoken, caption, place, on, off, shade, note
 (1, .95, 4.25, "You never know when a tyre's going to go.", "You never know when / a tyre's going to go.", 'BL', .80, 4.40, 'soft1', None),
 (2, 4.75, 6.95, "But what if you did?", "But what if you did?", 'BL', 4.50, 7.15, 'soft', None),
 (3, 6.95, 10.62, "This is H T S. Your whole fleet, on one screen.", "This is HTS{3}. | / Your whole fleet, / on one screen.", 'TL', 7.50, 10.80, None, "All data shown is sample data."),
 (4, 11.45, 13.50, "You give us a registration,", "You give us a registration...", 'BL', 11.25, 13.85, 'soft', "Sample fleet."),
 (5, 14.10, 17.42, "and we'll read its test history before we meet.", "...and we'll read / its test history / before we meet.", 'TR', 14.28, 17.68, None, "Sample fleet. DVSA link not yet live."),
 (6, 18.40, 20.92, "Three of the nine need looking at.", "Three of the nine need looking at.", 'BL', 18.25, 21.16, None, "Sample fleet."),
 (7, 21.90, 24.15, "And it tells you why.", "And it tells you why.", 'BL', 21.75, 24.50, 'soft', "Sample fleet."),
 (8, 25.05, 28.15, "Every tyre we measure gets a countdown.", "Every tyre / we measure / gets a countdown.", 'TL', 24.90, 28.35, None, None),
 (9, 28.95, 31.05, "So pick any wheel you like,", "So pick any / wheel you like...", ('at', 1180, 930, 56), 28.85, 31.25, None, None),
 (10, 31.65, 34.15, "and this one's got about twenty-four days.", "...and this one's / got about / 24{2} days.", ('at', 1458, 250, 56), 31.60, 34.45, None, None),
 (11, 34.25, 39.20, "Planned, it's seventeen hundred. At the roadside, four thousand seven hundred.", "Planned, / it's £1,700{2}. | / At the roadside, / £4,700{4}.", ('at', 96, 442, 56), 34.60, 39.60, None, "Four tyres, estimated. Sample fleet."),
 (12, 39.95, 42.65, "And every month, you get the proof.", "And every month, / you get the proof.", 'TR', 39.85, 42.90, None, "Aligned with DVSA guidance."),
 (13, 43.40, 49.00, "It's all in there. If anyone changes a record, it shows. All nineteen match.", "It's all in there. // If anyone changes / a record, it shows. // All 19 match.", ("at", 1238, 964, 56), 43.30, 49.15, 'page', None),
 (14, 49.70, 53.10, "You'll see the sums before you sign anything.", "You'll see the / sums before you / sign anything.", 'TL', 49.55, 53.30, None, "Sample fleet of 22. Estimated costs."),
 (15, 54.05, 57.70, "Pay as you go jumps about. A contract is steadier.", "Pay as you go jumps about. | A contract is steadier.", 'LOW', 53.90, 57.95, 'low', None),
 (16, 59.40, 64.85, "Change your miles a bit, and the saving changes too.", "Change your miles a bit... // and the saving / changes too.", 'BL', 59.30, 65.05, 'soft', "Sample fleet of 22. Estimated costs."),
 (17, 65.85, 68.55, "And this is our side of it.", "And this is / our side of it.", 'TR', 65.60, 68.80, None, None),
 (18, 69.55, 73.55, "These are our vans for the day, on real Highland roads.", "These are our vans / for the day, on real / Highland roads.", 'TOP', 69.40, 73.75, None, None),
 (19, 74.50, 76.90, "And then the phone goes.", "And then / the phone goes.", 'BL', 74.30, 77.15, 'soft', None),
 (20, 78.40, 81.45, "There's a lorry down in Ullapool. Who's nearest?", "There's a lorry / down in Ullapool. | / Who's nearest?", 'TL', 78.20, 81.70, None, None),
 (21, 82.20, 87.00, "We ask a few questions, and it times every van, by road.", "We ask a few / questions, // and it times every van, / by road.", 'BL', 82.10, 87.20, 'soft', AR),
 (22, 88.00, 91.40, "Van One's nearest, so Van One goes.", "Van 1's nearest, so Van 1 goes.", 'BL', 87.85, 91.65, 'deep', AR),
 (23, 92.40, 96.60, "If there's no signal, it saves on the phone.", "If there's no signal, / it saves on / the phone.", 'TL', 92.20, 96.90, None, None),
 (24, 97.45, 100.35, "The buttons are big, for cold hands.", "The buttons are big, / for cold hands.", 'TL', 97.25, 100.55, None, None),
 (25, 101.00, 103.45, "It's signed for on the spot,", "It's signed for / on the spot...", 'TL', 100.85, 103.65, None, None),
 (26, 104.60, 107.45, "and when there's signal, it all comes through.", "...and when / there's signal, it all / comes through.", 'TL', 104.45, 107.70, None, None),
 (27, 108.35, 112.95, "All our fleets are on here, you just type the town.", "All our fleets / are on here... // you just type the town.", ('TR', 'BL'), 108.15, 113.20, (None, 'soft'), "Sample clients and figures."),
 (28, 113.72, 116.92, "The best breakdown is the one you never have.", "The best / breakdown is / the one you / never have.", 'TL', 113.70, 117.10, None, "Sample clients and figures."),
 (29, 117.95, 121.00, "Planned visits share the drive. A callout doesn't.", "Planned visits share the drive. | A callout doesn't.", 'LOW', 117.80, 121.25, None, None),
 (30, 121.95, 125.60, "And that's what keeps the Highlands moving.", "And that's what keeps / the Highlands moving.", 'TOP', 121.75, 125.95, None, "Sample clients and figures."),
 (31, 127.05, 130.60, "So send us your registrations, and we'll start from there.", "So send us your registrations, and we'll start from there.", 'BC', 126.90, 130.80, None, None),
 (32, 131.95, 135.40, "H T S. Confidence in every journey.", "Confidence in every journey", 'END', 131.75, 136.5, None, None),
]
GROUPS = [[1, 2, 3], [4, 5], [6, 7], [8, 9, 10], [11], [12, 13], [14, 15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26, 27], [28, 29, 30], [31, 32]]
BY = {s[0]: s for s in S}
