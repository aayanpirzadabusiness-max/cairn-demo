# HTS public research (13 Dec 2026)

Gathered from highlandtyreservices.com, Companies House and public sources. Use it to make the demo match how HTS actually works. Real staff names stay out of the demo: every person in CAIRN is invented.

## The business
- Highland Tyre Services Limited, SC893657, incorporated 22 Jun 2026; registered office moved to Unit 2b, Inverbreakie Industrial Estate, Invergordon IV18 0QR on 4 Aug 2026. Opened Monday 12 Oct 2026.
- The same unit was home to Invergordon Tyre Services (1993 to 2025, about 10 staff, six-vehicle mobile and breakdown fleet), wound up by its members on 28 Oct 2025. HTS's site does not mention it. Never present that history as HTS's.
- Team listed on the site: 6 people. One operations director, one senior administrator, two senior technicians, two technicians. So **4 fitters**. Van count not published (team photo shows vans).
- Tagline: "Confidence in every journey". Second line: "Environmental improvements. One tyre change at a time."
- Values: old tyres sent for recycling; advice on low rolling resistance tyres to cut fuel and emissions.

## Hours and cover
- Workshop and office: Monday to Friday 07:00 to 16:00. Closed weekends.
- 24/7 emergency callout line, 365 days (HTS does go out at any hour; Callout Dispatch decides whether a call needs a fitter now or can safely wait for the 07:00 start), for cars, vans, HGVs and agricultural machinery (punctures, blowouts, damaged tyres). No response time is promised ("as quickly as we can").
- Callers are asked for location, vehicle, what happened, and tyre size from the sidewall if known, and to get somewhere safe first.
- Areas named: Invergordon, Inverness, Nairn, Dingwall, Alness, Tain, Easter Ross, the Black Isle, "and further afield".

## Services
- Workshop fitting: car, van, HGV.
- Mobile fitting and repair: home, work, roadside, depots and sites; planned visits booked ahead.
- Laser wheel alignment (natural follow-up to CAIRN's irregular-wear alerts).
- Agricultural: tractors, trailers, farm machinery of all sizes, fitted on farm, field or yard; callouts during harvest and silage. Customers: farmers, crofters, contractors. Telehandlers are not on the site, but Steven confirmed by message (12 Dec 2026) the fleet mix is HGVs, vans, tractors and telehandlers: keep them.
- Fleet services: routine checks, replacements, maintenance.
- Brands: Nexen, Falken, Pirelli, Michelin, Kumho, Dunlop, Toyo, Maxxis, Goodyear, Bridgestone, Firestone.

## HTS's own fleet tyre plan (their article, 19 Sep 2026)
CAIRN should deliver exactly this, in their words:
- Inspection intervals: typically monthly for vans; every 4 to 13 weeks for HGVs depending on mileage and conditions; set by mileage bands, not calendar alone.
- Each inspection records tread depth, pressure, sidewall condition and visible wear patterns.
- Four baseline figures a fleet should audit: tyre spend per vehicle, replacement frequency by axle, current inspection intervals, emergency callouts in the past year.
- Three pricing models: pay-as-you-go; managed contract (fixed monthly charge per vehicle covering inspections, fitting, labour, planned replacements); full outsourcing.
- Predictive management from wear-rate and pressure trends; fleet managers should know weeks ahead of a tyre reaching the legal limit.
- Review performance against the baseline every six months; regular lifecycle reporting.

## Market
- Main fleet rival: Halfords Commercial Fleet Services (McConechys, Lodge, Universal), recruiting mobile commercial tyre technicians in Inverness and Thurso.
- ATS Euromaster closed its Inverness branch; its Invergordon listing shows closed.
- Commercial roadside work expects REACT (roadside safety) plus RTRT or LCTT qualifications.

## Data sources for the build
- Signal: Ofcom 4G/5G measured signal strength along roads driven by its vehicles (2025 data, published 6 Mar 2026), open licence. Covers only roads driven: show "not measured" elsewhere.
- DVSA MOT History API (new version; old one deprecated 1 Sep 2025): OAuth client credentials plus API key; key revoked after 90 days unused. The secret cannot live in the page, so live lookups need a small proxy. HTS should register in its own name.
- Bookar: has scheduling, job cards, parts and inventory stock levels, PWA, multi-garage. Site does not mention fleet management, mobile dispatch, stock per van, public API or export.
