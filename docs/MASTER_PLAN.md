# ParkSmart Singapore — Master Planning Document

> **Codename:** ParkSmart  
> **Version:** 1.0  
> **Date:** 2026-05-22  
> **Status:** Planning / Pre-MVP  

---

# SECTION 1 — PRODUCT STRATEGY

## 1.1 Target Audience Segments

| Segment | Profile | Frequency | Willingness to Pay |
|---|---|---|---|
| **CBD Commuters** | Office workers driving to CBD daily, park 8+ hours | Daily | High — parking costs $200–$400/month |
| **Weekend Shoppers** | Families/individuals visiting malls on weekends | 2–4x/month | Medium — sensitive to mall vs HDB rate differences |
| **Gig Drivers** | Private-hire (Grab/Gojek/Tada) drivers between rides | 5–10x/day | High — every minute and dollar counts |
| **Event Goers** | People driving to concerts, stadiums, exhibitions | 1–2x/month | Medium — unfamiliar areas, high stress |
| **EV Owners** | Drivers needing parking + charging simultaneously | 2–3x/week | High — underserved, dual constraint |
| **Heartland Drivers** | HDB residents running errands in different estates | 3–5x/week | Low — but very high volume |

### Primary Beachhead: **CBD Commuters + Gig Drivers**
These segments have the highest pain, highest frequency, and clearest ROI from using the app. A CBD commuter parking 8 hours/day at $4/hour vs finding an HDB carpark at $1.50/hour saves **$20/day** — $500/month. That's a compelling value proposition.

## 1.2 Core User Pain Points in Singapore

1. **Price opacity** — No way to quickly compare HDB ($0.60–$1.50/30min), URA ($1.50–$4.00/30min), mall ($2–$6/hr), and private carpark rates without checking each one individually
2. **Availability anxiety** — Peak hours in CBD, Orchard, Jurong East means circling 10–20 minutes; no unified real-time availability across operators
3. **Rate complexity** — HDB charges per 30-min block, malls charge hourly with different grace periods, some have early-bird specials, some have peak/off-peak tiers, some have free parking with minimum spend
4. **Walking distance uncertainty** — A cheaper carpark may be 15 minutes walk; users can't easily evaluate cost-vs-walk tradeoffs
5. **ERP cost blindness** — Route to a cheaper carpark may pass through ERP gantries, negating savings; no tool combines ERP + parking cost
6. **Season/rule changes** — Free parking hours differ by carpark; seasonal promotions come and go; rate revisions happen without notice
7. **Fragmented ecosystem** — Parking.sg covers HDB coupons, OneMotoring covers ERP, mall apps cover mall promos — nothing unifies the picture

## 1.3 Primary Use Cases

| # | Use Case | User Quote |
|---|---|---|
| UC1 | **Pre-trip planning** — Before leaving, check parking options near destination | "I'm going to Raffles Place tomorrow, where's cheapest?" |
| UC2 | **Real-time search en route** — While passenger navigates, find parking nearby | "We're near Vivocity, any cheap spots within 500m?" |
| UC3 | **Cost comparison** — Compare total cost including walking time for a specific duration | "I'm parking for 3 hours, HDB vs URA vs Suntec City?" |
| UC4 | **Availability check** — See if a target carpark has lots before committing | "Is the Marina Square carpark full right now?" |
| UC5 | **Free parking discovery** — Find free or promotional parking nearby | "Any free parking near Tiong Bahru for lunch?" |
| UC6 | **Recurring parking optimization** — Get suggestions for regular routes/destinations | "I park at Tanjong Pagar every day, any cheaper options?" |
| UC7 | **EV parking + charging** — Find spots with both parking and available EV chargers | "Need to charge and park near Bugis for 2 hours" |

## 1.4 Competitive Landscape & Differentiators

### Existing Solutions

| App | Strengths | Weaknesses | Our Opportunity |
|---|---|---|---|
| **Parking.sg** | HDB coupon digitization, trusted brand | Only HDB/URA, no comparison, no real-time availability, no cost optimization | Aggregate ALL parking types + optimize |
| **OneMotoring (LTA)** | Official ERP data, traffic info | Government UX, no parking focus, no comparison | Better UX + parking-first experience |
| **Waze** | Navigation, crowdsourced incidents | No parking rates, no Singapore-specific parking logic | Add parking layer to navigation context |
| **Google Maps** | Maps, navigation, POI data | Parking data sparse/inaccurate for SG, no rate comparison | SG-specific depth that Google won't build |
| **Breeze** | Smart parking sensors in some carparks | Limited coverage (mostly private), proprietary | Aggregate their data + fill gaps |
| **Mall apps (CapitaStar, etc.)** | Mall-specific promos, parking rebates | Single-mall focus, no cross-mall comparison | Cross-mall comparison + HDB alternatives |

### Key Differentiators

1. **Unified comparison** — Only app comparing HDB, URA, mall, office, and private carparks in one view
2. **Total cost calculator** — Factors in parking rate + duration + walking distance + ERP cost for true cost-of-parking
3. **Singapore-specific depth** — Built for SG parking idiosyncrasies (30-min blocks, grace periods, free hours, peak tiers)
4. **Predictive availability** — Historical patterns + time-of-day to predict likely availability even without real-time sensors

## 1.5 Habit Formation & Retention Strategy

### Why Users Return Daily

- **Morning commute** — "Where should I park today?" (CBD workers)
- **Between rides** — "Chearest stop near me for 15 minutes?" (gig drivers)
- **Rate alerts** — "Your usual carpark just raised rates. Here's a cheaper alternative."
- **Parking expiry reminders** — "Your coupon expires in 10 minutes" (HDB coupon users)

### Habit Loop Design

```
CUE: About to drive somewhere (calendar event, manual entry, habitual commute time)
  → ROUTINE: Open app, see optimized parking suggestion
  → REWARD: Save money (shown as "$X saved this month")
  → INVESTMENT: Rate accuracy, report issues → improves data for everyone
```

### The Killer Feature: **"Park Cheaper" One-Tap Comparison**

> Enter destination + duration → instantly see ranked list of parking options sorted by **total cost** (rate + walk time value + ERP), with a map overlay showing each option.

This is the feature no one else does well. It requires aggregating fragmented data and doing the math that users currently do in their heads (badly). The moment a user sees "Save $12 by parking at HDB_blk_45 instead of Suntec City, 4-min walk" — that's the aha moment.

## 1.6 Innovative Hook Features — Feasibility Analysis

### Feature 1: Cheapest Parking Prediction
| Dimension | Assessment |
|---|---|
| **What** | ML model predicting cheapest available parking within radius at given time |
| **Technical feasibility** | HIGH — regression on historical rate data + time features. Can start with rule-based heuristics |
| **Data requirements** | Rate database (static, maintained), availability patterns (can bootstrap with assumptions) |
| **Maintenance complexity** | LOW — rates change infrequently; model retrained monthly |
| **Business value** | VERY HIGH — core value proposition, direct money saved for users |

### Feature 2: EV Charger Availability
| Dimension | Assessment |
|---|---|
| **What** | Real-time EV charger status (available/in-use/faulty) at parking locations |
| **Technical feasibility** | MEDIUM — depends on operator APIs (Shell Recharge, SP Mobility, Charge+, Greenlots). Some have APIs, some don't |
| **Data requirements** | Operator APIs, charger metadata, real-time status feeds |
| **Maintenance complexity** | MEDIUM — multiple operators, different API formats, status can be stale |
| **Business value** | HIGH — growing EV adoption in SG (~80,000 EVs by 2026), underserved niche, strong retention |

### Feature 3: ERP-Aware Parking Suggestions
| Dimension | Assessment |
|---|---|
| **What** | Factor in ERP charges on the route to each parking option for true total trip cost |
| **Technical feasibility** | HIGH — LTA provides ERP rates via DataMall API; route ERP calculation is deterministic |
| **Data requirements** | LTA DataMall (ERP rates), routing API for path calculation |
| **Maintenance complexity** | LOW — ERP rates change ~4x/year during scheduled reviews |
| **Business value** | VERY HIGH — unique differentiator, especially for CBD commuters who pass multiple gantries |

### Feature 4: Free Parking Discovery
| Dimension | Assessment |
|---|---|
| **What** | Surface carparks with free parking hours, promotional free parking, or minimum-spend waivers |
| **Technical feasibility** | HIGH — mostly static data with occasional promo overlays |
| **Data requirements** | Curated database of free parking rules per carpark; mall promo feeds (manual curation initially) |
| **Maintenance complexity** | MEDIUM — mall promos change frequently; requires community reports or periodic scraping |
| **Business value** | HIGH — strong viral/sharing potential ("Free parking at XX mall this weekend!") |

### Feature 5: CBD Parking Optimization
| Dimension | Assessment |
|---|---|
| **What** | Specialized mode for CBD: shows season parking vs casual, early-bird rates, lunch-hour re-entry rules |
| **Technical feasibility** | HIGH — curated database + time-of-day logic |
| **Data requirements** | Detailed rate cards for ~200 CBD carparks, season parking rules |
| **Maintenance complexity** | MEDIUM — rate changes happen quarterly, need update pipeline |
| **Business value** | HIGH — beachhead market, highest willingness to pay |

### Feature 6: Lunch-Hour Parking Hacks
| Dimension | Assessment |
|---|---|
| **What** | "Park free for 2 hours" suggestions during lunch, combining mall promos + HDB free first hour + coupon hacks |
| **Technical feasibility** | HIGH — rule-based on curated data |
| **Data requirements** | Same as free parking + time-window logic |
| **Maintenance complexity** | LOW — relatively stable patterns |
| **Business value** | MEDIUM — good engagement driver, shareable content |

### Feature 7: Predictive Parking Availability
| Dimension | Assessment |
|---|---|
| **What** | "85% chance of finding a lot at Marina Square at 2pm on Thursday" |
| **Technical feasibility** | MEDIUM — requires historical availability data; can approximate with time/day heuristics initially |
| **Data requirements** | Real-time availability feed (LTA DataMall for URA/HDB), historical storage, pattern analysis |
| **Maintenance complexity** | HIGH — needs continuous data collection and model updates |
| **Business value** | VERY HIGH — this is the holy grail; reduces circling time, the #1 frustration |

### Feature 8: Crowdsourced Parking Intelligence
| Dimension | Assessment |
|---|---|
| **What** | Users report availability, rate errors, enforcement presence, blocked lots, informal parking spots |
| **Technical feasibility** | HIGH — standard user reporting system |
| **Data requirements** | Active user base (cold-start problem); can seed with team-collected data |
| **Maintenance complexity** | MEDIUM — moderation, spam prevention, accuracy verification |
| **Business value** | HIGH — creates network effects, improves data quality over time, builds community |

### MVP Feature Selection

For MVP, include:
1. ✅ **Cheapest Parking Comparison** (core value prop)
2. ✅ **ERP-Aware Cost Calculation** (unique differentiator, low maintenance)
3. ✅ **Free Parking Discovery** (viral potential, low complexity)
4. ✅ **CBD Parking Optimization** (beachhead market)
5. ⏳ Predictive Availability — Phase 2 (needs data accumulation)
6. ⏳ EV Charger — Phase 2 (operator API integrations)
7. ⏳ Crowdsourcing — Phase 2 (needs user base)
8. ⏳ Lunch-Hour Hacks — Quick win, add to MVP if time permits

---

# SECTION 2 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

## 2.1 Product Vision

> **ParkSmart is the definitive parking companion for Singapore drivers — helping you find the cheapest, most convenient parking for every trip, saving you money and time.**

### Vision Statement
In 3 years, every driver in Singapore checks ParkSmart before they park — the way they check Google Maps before they drive.

## 2.2 Success Metrics & KPIs

### North Star Metric
**Weekly Active Drivers who save ≥$5** — users who open the app and act on a parking suggestion that saves them meaningful money.

### Supporting KPIs

| Metric | MVP Target (3 months) | Phase 2 Target (6 months) |
|---|---|---|
| DAU | 500 | 5,000 |
| WAU | 1,500 | 15,000 |
| Searches per user per week | 3 | 5 |
| Avg savings reported per trip | $3 | $5 |
| Retention D1 / D7 / D30 | 40% / 20% / 10% | 50% / 30% / 15% |
| Carpark coverage | 800 | 2,000 |
| Rate data accuracy | 85% | 95% |
| App Store rating | 4.2+ | 4.5+ |
| NPS | 30+ | 45+ |

## 2.3 Functional Requirements

### FR1 — Search & Discovery
- FR1.1: User can search by destination address, building name, or POI
- FR1.2: User can search by current location (GPS)
- FR1.3: User can specify parking duration (30min, 1hr, 2hr, 4hr, 8hr, custom)
- FR1.4: User can specify arrival time (now, or future time)
- FR1.5: Results displayed on map + list view, sortable by: total cost, distance, walking time
- FR1.6: Each result shows: carpark name, operator type, rate summary, total cost for duration, walking distance, walking time, estimated availability
- FR1.7: User can filter by: operator type (HDB/URA/mall/private), sheltered, EV charging, motorcycle, disabled parking

### FR2 — Cost Comparison
- FR2.1: Side-by-side comparison of up to 4 carparks
- FR2.2: Total cost includes: parking fee for specified duration + estimated ERP cost on route
- FR2.3: Cost breakdown visible (per 30-min block, per hour, peak/off-peak tiers)
- FR2.4: Walking route shown from carpark to destination with time estimate
- FR2.5: "Savings vs destination parking" shown prominently (e.g., "Save $12 vs parking at your destination")

### FR3 — Carpark Details
- FR3.1: Full rate card display (all tiers, all vehicle types)
- FR3.2: Operating hours
- FR3.3: Total lots / available lots (where data available)
- FR3.4: Amenities (sheltered, EV, motorcycle, bicycle, disabled)
- FR3.5: Payment methods accepted (cashcard, NETS, credit card, Parking.sg coupon)
- FR3.6: User reviews and reports
- FR3.7: Last verified date for rate data

### FR4 — Navigation
- FR4.1: One-tap navigation to selected carpark via Google Maps / Apple Maps / Waze deep link
- FR4.2: Walking directions from carpark to final destination
- FR4.3: ERP gantry indicators on route to carpark

### FR5 — Saved Locations
- FR5.1: Save frequent destinations (home, office, gym, etc.)
- FR5.2: One-tap parking search for saved locations
- FR5.3: "Best parking for [saved location]" widget on home screen

### FR6 — Notifications & Reminders
- FR6.1: Parking expiry reminder (user sets when parking)
- FR6.2: Coupon expiry reminder (Parking.sg integration)
- FR6.3: Rate change alerts for saved locations
- FR6.4: Availability alerts ("Marina Square carpark is 80% full, consider Suntec")

### FR7 — User Reports (Phase 2)
- FR7.1: Report incorrect rates
- FR7.2: Report full/empty carpark status
- FR7.3: Report enforcement/towing presence
- FR7.4: Report new/undocumented carparks
- FR7.5: Upvote/downvote reports for accuracy

## 2.4 Non-Functional Requirements

| Requirement | Target | Rationale |
|---|---|---|
| **App launch time** | < 2 seconds cold start | Users check while driving (as passenger); must be instant |
| **Search response time** | < 1 second | Comparable to Google Maps search |
| **Map rendering** | 60fps scroll/zoom | Core interaction surface, must feel native |
| **Offline support** | Cached results for saved locations | Basement carparks have no signal |
| **Battery usage** | < 5% per hour of active use | Drivers use phone for navigation simultaneously |
| **Data freshness** | Rates updated within 24hrs of change | Stale rates destroy trust immediately |
| **Accessibility** | WCAG 2.1 AA | Inclusive design for elderly drivers |
| **Localization** | English first, Mandarin/Malay/Tamil Phase 2 | Singapore's four official languages |
| **Security** | No payment data stored; HTTPS everywhere | Trust is critical for adoption |
| **Privacy** | Location data not sold; minimal collection | Singapore PDPA compliance |

## 2.5 User Stories

### Epic: Finding Parking

```
US1: As a CBD commuter, I want to see the cheapest parking within 10-min walk of my office
     so that I can save money on daily parking.
     Acceptance: Results show total 8-hr cost, walking time, ranked by cost.

US2: As a weekend shopper going to Orchard Road, I want to compare mall parking vs
     nearby HDB/URA carparks so I can decide if the walk is worth the savings.
     Acceptance: Side-by-side comparison with cost difference highlighted.

US3: As a gig driver, I want to find the cheapest parking within 500m of my current
     location for a 30-min break so I minimize costs between rides.
     Acceptance: One-tap "park near me" with instant results.

US4: As a parent driving to a tuition centre in Toa Payoh, I want to know if there's
     free parking at the nearby HDB carpark during the class hours.
     Acceptance: Free parking hours shown with confidence indicator.

US5: As someone driving to Marina Bay Sands for dinner, I want to know the total cost
     including ERP charges to reach each nearby carpark so I can make an informed choice.
     Acceptance: ERP cost shown as separate line item in cost breakdown.
```

### Epic: Planning & Optimization

```
US6: As a daily CBD driver, I want the app to remember my office location and show me
     my best parking option with one tap each morning.
     Acceptance: Home screen widget with saved location + best option.

US7: As a budget-conscious driver, I want to track how much I've saved using the app
     so I feel the value and keep using it.
     Acceptance: Monthly savings summary in profile.

US8: As someone going to a concert at Singapore Indoor Stadium, I want to check parking
     options before I leave home so I can plan my departure time.
     Acceptance: Future-time search showing expected rates and availability.
```

### Epic: Trust & Accuracy

```
US9: As a user, I want to see when rate data was last verified so I can trust the
     information shown.
     Acceptance: "Last verified: 3 days ago" badge on each carpark.

US10: As a user, I want to quickly report an incorrect rate so the data stays accurate
      for everyone.
      Acceptance: One-tap report with rate correction form.
```

## 2.6 Edge Cases

| Edge Case | Handling |
|---|---|
| No parking data for searched area | Show message + suggest manual search + prompt user to report new carpark |
| All nearby carparks are full | Show "All full" status + suggest next nearest + estimated time to free up |
| Rate data is stale (>7 days) | Show amber warning badge + note last verified date |
| User searches at midnight | Handle next-day rates (some carparks have overnight rates) |
| Cross-midnight parking | Calculate cost across rate periods (e.g., peak to off-peak transition) |
| Public holiday rates | Flag holiday-specific rates where known; otherwise show standard rates with note |
| Carpark temporarily closed | Show closed status if reported; gray out on map |
| GPS inaccuracy (basement/tunnel) | Use last known good location + manual search fallback |
| No internet in basement carpark | Show cached data for saved locations + offline map tiles |
| Multiple destinations in one trip | Support multi-stop in Phase 2; MVP shows single destination only |

## 2.7 UX Considerations

### Design Principles
1. **One-tap to value** — Minimize taps from app-open to parking suggestion
2. **Map-first** — Map is the primary interface; list is secondary
3. **Cost-forward** — Total cost is always the most prominent element
4. **Singapore-native** — Use familiar terms (HDB, URA, ERP, cashcard), local map style
5. **Trust signals everywhere** — Data freshness, source attribution, user reports

### Key Screens

**Home Screen:**
- Search bar (destination)
- "Park near me" quick action
- Saved locations (horizontal scroll)
- Recent searches

**Results Screen:**
- Map with price pins (green = cheapest, yellow = moderate, red = expensive)
- Bottom sheet with ranked list
- Sort toggle: Cheapest / Nearest / Best Value (weighted score)
- Filter chips: HDB, URA, Mall, Private, EV, Sheltered

**Carpark Detail:**
- Rate card
- Availability (real-time or predicted)
- Walking route to destination
- Navigation CTA
- Report issue button

**Comparison View:**
- 2–4 carparks side by side
- Highlight cheapest option
- Show cost difference prominently

### Onboarding Flow (3 screens max)
1. **Permission request** — Location access + notification permission (with clear value explanation)
2. **Set up** — "Where do you park most often?" → Save home + work
3. **Demo** — Show a real comparison for their work location → Aha moment

## 2.8 Failure Scenarios

| Failure | Impact | Mitigation |
|---|---|---|
| Rate data is wrong, user overpays | High — trust destroyed | "Last verified" badges, easy reporting, savings disclaimer |
| Real-time availability API down | Medium — show cached + warning | Fallback to "typical for this time" prediction |
| Map API quota exceeded | High — app unusable | Monitor usage, cache map tiles, implement request throttling |
| Backend down | High — app unusable | Offline cache for saved locations + recent searches |
| GPS fails in basement | Medium — can't show "near me" | Manual search fallback, last known location |
| New carpark not in database | Low — missed opportunity | User submission form, periodic data refresh |

## 2.9 Prioritization Matrix

### Must Have (MVP)
- Search by destination + current location
- Parking duration input
- Cost comparison across carpark types (HDB, URA, mall, private)
- Map view with price pins
- Walking distance/time to destination
- ERP cost on route to carpark
- Carpark detail page with full rate card
- Data freshness indicators
- Saved locations
- Deep-link to Google Maps / Waze for navigation
- Onboarding flow
- Basic offline cache for saved locations

### Should Have (MVP if time permits, else Phase 2)
- Future-time search ("park here at 2pm")
- Notification: parking timer / expiry reminder
- Monthly savings tracker
- Sort by "Best Value" (cost + walk time weighted)
- Free parking filter
- Rate change alerts for saved locations

### Nice to Have (Phase 2)
- Crowdsourced reports (rate errors, availability)
- EV charger availability overlay
- Predictive availability
- Multi-stop trip planning
- Widget (iOS/Android) for quick parking check
- Apple Watch / WearOS companion
- Season parking comparison (monthly vs casual)
- Malay / Mandarin / Tamil localization

### Long-Term Vision (Phase 3+)
- Parking reservation / booking
- Integration with Parking.sg for in-app coupon purchase
- Fleet dashboard for companies
- API for navigation apps (B2B)
- Autonomous vehicle parking coordination
- Dynamic pricing alerts (private carparks with surge)

## 2.10 Example User Journeys

### Journey 1: CBD Commuter Morning Routine
```
07:15 — Tan Wei opens ParkSmart on her phone
07:15 — Taps "Office" (saved location: 8 Marina View)
07:16 — App shows: "Best option today: HDB Blk 12 — $9.60 for 8hrs (8-min walk)"
         Alternative: "Marina Square — $32 for 8hrs (2-min walk)"
         ERP noted: "$3 on route to Marina Square, $0 on route to HDB Blk 12"
07:16 — Taps HDB Blk 12 → sees rate card, walking route
07:17 — Taps "Navigate" → opens Waze to HDB Blk 12
07:35 — Parks at HDB Blk 12, sets 8-hr timer in app
07:35 — Walks to office
15:30 — Gets reminder "Parking expires in 30 minutes"
```
**Outcome:** Wei saves $25.40/day = $558/month compared to Marina Square.

### Journey 2: Weekend Orchard Shopper
```
13:00 — Amir and family drive towards Orchard Road
13:05 — Wife opens ParkSmart, searches "ION Orchard"
13:05 — Results:
         • ION Orchard: $18 for 3hrs ($6/hr)
         • HDB Blk 56 (Tanglin Halt): $3.60 for 3hrs (12-min walk)
         • URA Carpark at Cairnhill: $9.00 for 3hrs (5-min walk)
13:06 — Wife says "URA Cairnhill, $9 savings, 5-min walk not bad"
13:06 — Taps Cairnhill → navigates
13:15 — Parks, walks to ION
```
**Outcome:** Family saves $9 and gets a short walk. Uses ParkSmart every Orchard trip.

### Journey 3: Gig Driver Quick Stop
```
15:30 — Driver Raj has a 20-min wait before next Grab booking near Bugis
15:30 — Opens ParkSmart → "Park near me" → 30-min duration
15:31 — Sees: "HDB Blk 271 — $0.60 for 30min (1-min walk from current)"
         vs "Bugis Junction — $3.00 for 30min (covered)"
15:31 — Picks HDB Blk 271, navigates
```
**Outcome:** Raj saves $2.40 per break. Over 10 breaks/day = $24/day = $600/month.

---

# SECTION 3 — TECHNICAL ARCHITECTURE

## 3.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                              │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │  React Native │  │  Mapbox GL   │  │  AsyncStorage /       │  │
│  │  (Expo)      │  │  Maps SDK    │  │  MMKV (offline cache) │  │
│  └──────┬───────┘  └──────┬───────┘  └───────────┬───────────┘  │
│         └─────────────────┼───────────────────────┘              │
│                           │                                      │
└───────────────────────────┼──────────────────────────────────────┘
                            │ HTTPS / REST
                            │
┌───────────────────────────┼──────────────────────────────────────┐
│                     API GATEWAY LAYER                             │
│                                                                   │
│  ┌────────────────────────┴────────────────────────────────────┐  │
│  │                   AWS API Gateway / Cloudflare               │  │
│  │              (rate limiting, auth, request routing)          │  │
│  └────────────────────────┬────────────────────────────────────┘  │
│                           │                                       │
└───────────────────────────┼───────────────────────────────────────┘
                            │
┌───────────────────────────┼───────────────────────────────────────┐
│                    APPLICATION LAYER                               │
│                                                                   │
│  ┌─────────────┐ ┌────────┴──────┐ ┌──────────────────────────┐  │
│  │ Search API  │ │ Comparison    │ │ Data Ingestion Pipeline  │  │
│  │ Service     │ │ Service       │ │ (scheduled + real-time)  │  │
│  └──────┬──────┘ └───────┬───────┘ └────────────┬─────────────┘  │
│         │                │                       │                │
│  ┌──────┴──────┐ ┌───────┴───────┐ ┌────────────┴─────────────┐  │
│  │ Geospatial  │ │ ERP Calc      │ │ Rate Normalizer          │  │
│  │ Query Engine│ │ Service       │ │ & Validator              │  │
│  └──────┬──────┘ └───────┬───────┘ └────────────┬─────────────┘  │
│         │                │                       │                │
└─────────┼────────────────┼───────────────────────┼────────────────┘
          │                │                       │
┌─────────┼────────────────┼───────────────────────┼────────────────┐
│         │           DATA LAYER                   │                │
│         │                │                       │                │
│  ┌──────┴──────┐ ┌───────┴───────┐ ┌────────────┴─────────────┐  │
│  │ PostgreSQL  │ │ Redis         │ │ S3 / Cloudflare R2       │  │
│  │ + PostGIS   │ │ (cache +      │ │ (static assets,          │  │
│  │ (primary DB)│ │ rate limiting)│ │  map tiles, exports)     │  │
│  └─────────────┘ └───────────────┘ └──────────────────────────┘  │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
                            │
┌───────────────────────────┼───────────────────────────────────────┐
│                 EXTERNAL DATA SOURCES                              │
│                                                                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────────────────┐  │
│  │ LTA      │ │ HDB      │ │ URA      │ │ Operator APIs       │  │
│  │ DataMall │ │ API      │ │ API      │ │ (Breeze, Charge+,   │  │
│  │          │ │          │ │          │ │  CapitaStar, etc.)  │  │
│  └──────────┘ └──────────┘ └──────────┘ └─────────────────────┘  │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

## 3.2 Frontend — Mobile Application

### React Native vs Flutter Comparison

| Dimension | React Native (Expo) | Flutter |
|---|---|---|
| **Map SDK support** | Mapbox GL (mature), react-native-maps (Google/Apple) | Mapbox GL (good), google_maps_flutter (good) |
| **Hiring pool in SG** | Large — JS/TS developers abundant | Growing but smaller |
| **Code sharing (web)** | Expo for Web — decent | Flutter Web — improving but heavier |
| **Performance** | Near-native for most use cases | Excellent, slightly better for animation-heavy UIs |
| **Ecosystem** | Massive npm ecosystem | Strong but smaller |
| **OTA updates** | Expo Updates — push JS updates without app store | Not available (native compilation) |
| **Geolocation** | expo-location — mature | geolocator — mature |
| **Bundle size** | ~25–30MB | ~15–20MB |

### Recommendation: **React Native with Expo**

**Rationale:**
- Larger hiring pool in Singapore (critical for lean startup)
- OTA updates via Expo allow rapid iteration without app store review cycles (critical for fixing rate data bugs fast)
- Mapbox GL RN SDK is mature and well-maintained
- Team likely already knows TypeScript/JavaScript
- Expo managed workflow simplifies build pipeline for small teams

### Map Rendering Strategy

**Primary: Mapbox GL Native** (via `@rnmapbox/maps`)
- Custom map style optimized for parking visualization (muted base, prominent price pins)
- Clustering for dense areas (CBD, Orchard) — cluster pins show "from $X"
- Custom annotations with price + availability color coding
- Offline tile caching for saved areas

**Why not Google Maps SDK:**
- Google Maps SDK for RN is less feature-rich (limited custom styling)
- Mapbox provides better control over map aesthetics
- Mapbox is significantly cheaper at scale (see Section 3.6)

### State Management
- **Zustand** for global state (lightweight, no boilerplate)
- **React Query (TanStack Query)** for server state + caching + offline
- **MMKV** (via `react-native-mmkv`) for persistent local storage (faster than AsyncStorage)

### Offline Caching Strategy
```
ONLINE:
  → Fetch fresh data → cache in MMKV → display
  → Cache map tiles for saved areas (home, work corridors)

OFFLINE:
  → Read from MMKV cache
  → Show "Cached data from [timestamp]" banner
  → Allow navigation to cached carparks
  → Queue user reports for sync when online
```

## 3.3 Backend — API Architecture

### Technology Stack

| Component | Choice | Rationale |
|---|---|---|
| **Runtime** | Node.js 20 LTS (or Bun) | Team familiarity, async I/O fits geospatial queries |
| **Framework** | Fastify | Fastest Node.js framework, schema validation built-in |
| **Language** | TypeScript | Type safety for complex parking rate logic |
| **ORM** | Drizzle ORM | Type-safe, lightweight, great PostGIS support |
| **Validation** | Zod + Fastify schema | Runtime + compile-time validation |
| **Auth** | Clerk or Supabase Auth | Quick setup, social login, minimal boilerplate |
| **Job Queue** | BullMQ (Redis-backed) | Rate data ingestion jobs, scheduled tasks |
| **API Style** | REST (JSON) | Simple, well-understood, easy to debug; GraphQL later if needed |

### Core API Endpoints

```
# Search & Discovery
GET  /api/v1/parking/search
     ?lat=1.2838&lng=103.8591       # coordinates
     &radius=500                    # meters
     &duration=180                  # minutes
     &arrive_at=2026-05-22T09:00    # optional future time
     &filters=hdb,ura,mall          # optional type filter
     &sort=cost                     # cost | distance | availability

GET  /api/v1/parking/carparks/:id
     # Full carpark detail

GET  /api/v1/parking/compare
     ?ids=cp1,cp2,cp3,cp4
     &duration=180
     &destination_lat=1.2838
     &destination_lng=103.8591

# ERP
GET  /api/v1/erp/calculate
     ?from_lat=1.2838&from_lng=103.8591
     &to_lat=1.2789&to_lng=103.8534
     &time=2026-05-22T08:30

# User
POST /api/v1/user/saved-locations
GET  /api/v1/user/saved-locations
DELETE /api/v1/user/saved-locations/:id

# Reports (Phase 2)
POST /api/v1/reports
GET  /api/v1/reports?carpark_id=xxx

# Notifications
POST /api/v1/timer
     # Set parking expiry reminder
```

### Data Ingestion Pipeline

```
┌─────────────────────────────────────────────────────────┐
│                SCHEDULED INGESTION (BullMQ)              │
│                                                          │
│  ┌────────────┐  ┌────────────┐  ┌───────────────────┐  │
│  │ LTA DataMall│  │ HDB API    │  │ Operator Scrapers │  │
│  │ Poller     │  │ Sync       │  │ (scheduled)       │  │
│  │ (5-min)    │  │ (daily)    │  │                   │  │
│  └─────┬──────┘  └─────┬──────┘  └─────────┬─────────┘  │
│        │               │                    │            │
│  ┌─────┴───────────────┴────────────────────┴─────────┐  │
│  │              NORMALIZATION LAYER                    │  │
│  │  • Standardize rate formats                        │  │
│  │  • Validate data (sanity check rates)              │  │
│  │  • Detect anomalies (rate spikes > 50%)            │  │
│  │  • Geocode addresses → lat/lng                     │  │
│  │  • Deduplicate (same carpark, different sources)   │  │
│  └──────────────────────┬─────────────────────────────┘  │
│                         │                                 │
│  ┌──────────────────────┴─────────────────────────────┐  │
│  │              WRITE TO DATABASE                      │  │
│  │  • Upsert carpark metadata                         │  │
│  │  • Update rates (keep history)                     │  │
│  │  • Update real-time availability                   │  │
│  │  • Trigger cache invalidation                      │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

**Ingestion Schedule:**

| Source | Frequency | Method | Notes |
|---|---|---|---|
| LTA DataMall — Carpark Availability | Every 5 min | API poll | Real-time lot counts for HDB/URA |
| LTA DataMall — ERP Rates | Daily | API poll | Changes ~quarterly |
| HDB Carpark Master List | Weekly | API / CSV download | New carparks rarely added |
| HDB Rate Table | Weekly | Manual curation + API | Rates change infrequently |
| URA Rate Table | Weekly | API / manual | Rates change periodically |
| Mall parking rates | Bi-weekly | Scraper + manual | Each mall website differs |
| Private operator rates | Monthly | Manual + scraper | Wilson, Breeze, etc. |
| EV charger status | Every 10 min | Operator APIs | Phase 2 |

### Caching Strategy

```
Layer 1: Client Cache (MMKV)
  → Saved locations + their last search results
  → TTL: 1 hour for rates, 5 min for availability
  → Used for offline access

Layer 2: API Response Cache (Redis)
  → Search results keyed by (lat_bucket, lng_bucket, duration, filters)
  → Lat/lng bucketed to 100m grid for cache hits
  → TTL: 5 min for availability, 1 hour for rates
  → Estimated hit rate: 60–70% for popular areas

Layer 3: Database Query Cache (Redis)
  → Raw carpark data + rate cards
  → TTL: 15 min
  → Invalidated on data ingestion

Layer 4: CDN Cache (Cloudflare)
  → Static assets, carpark metadata that rarely changes
  → TTL: 24 hours
```

### Rate Limiting

| Endpoint | Limit | Rationale |
|---|---|---|
| Search | 60 req/min per user | Generous for active use, prevents abuse |
| Carpark detail | 120 req/min per user | Low-cost reads |
| Compare | 30 req/min per user | Heavier computation |
| Reports | 10 req/min per user | Prevent spam |
| Anonymous (no auth) | 20 req/min | Encourage sign-up |

### Observability

| Concern | Tool | Notes |
|---|---|---|
| Logging | Pino → BetterStack (or Loki) | Structured JSON logging |
| Metrics | Prometheus + Grafana (self-hosted or Grafana Cloud free tier) | Request latency, error rates, cache hit rates |
| Error tracking | Sentry | Frontend + backend error capture |
| Uptime | BetterStack Uptime (free tier) | API health checks |
| APM | Sentry Performance or OpenTelemetry | Trace slow queries |
| Data quality | Custom dashboard: rate freshness, coverage gaps, anomaly alerts | Critical for trust |

## 3.4 Database Design

### PostgreSQL + PostGIS (Recommended)

**Why PostgreSQL + PostGIS over SQLite:**
- PostGIS provides native geospatial indexing (GiST), distance queries, and spatial functions
- Concurrent access from multiple backend instances
- JSON columns for flexible rate card storage (each operator formats rates differently)
- Full-text search for carpark name / address lookup
- Mature ecosystem, excellent tooling

### Schema Design

```sql
-- Core carpark table
CREATE TABLE carparks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_id     TEXT UNIQUE,          -- ID from source (e.g., HDB carpark code)
    name            TEXT NOT NULL,
    operator        TEXT NOT NULL,         -- 'HDB', 'URA', 'CapitaLand', 'Wilson', etc.
    operator_type   TEXT NOT NULL,         -- 'hdb', 'ura', 'mall', 'office', 'private'
    address         TEXT,
    postal_code     TEXT,
    location        GEOGRAPHY(POINT, 4326) NOT NULL,  -- PostGIS point
    total_lots      INTEGER,
    sheltered       BOOLEAN DEFAULT FALSE,
    
    -- Amenities
    has_ev_charger  BOOLEAN DEFAULT FALSE,
    has_motorcycle  BOOLEAN DEFAULT TRUE,
    has_disabled    BOOLEAN DEFAULT FALSE,
    has_bicycle     BOOLEAN DEFAULT FALSE,
    
    -- Payment
    payment_methods TEXT[],                -- {'cashcard', 'nets', 'credit_card', 'coupon'}
    
    -- Metadata
    source          TEXT,                  -- Where this data came from
    confidence      FLOAT DEFAULT 0.8,     -- Data confidence score 0-1
    last_verified   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    is_active       BOOLEAN DEFAULT TRUE
);

-- Spatial index for fast radius queries
CREATE INDEX idx_carparks_location ON carparks USING GIST (location);

-- Rate card table (flexible JSON storage for varying rate structures)
CREATE TABLE rate_cards (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carpark_id      UUID REFERENCES carparks(id) ON DELETE CASCADE,
    
    -- Rate structure (flexible JSON to handle diverse formats)
    rates           JSONB NOT NULL,
    -- Example:
    -- {
    --   "weekday": [
    --     {"start": "07:00", "end": "19:00", "per_30min": 1.50, "vehicle": "car"},
    --     {"start": "19:00", "end": "07:00", "per_30min": 0.80, "vehicle": "car"}
    --   ],
    --   "weekend": [
    --     {"start": "00:00", "end": "24:00", "per_hour": 3.00, "vehicle": "car"}
    --   ],
    --   "free_parking": {
    --     "sunday": true,
    --     "public_holiday": true,
    --     "first_30min": true
    --   },
    --   "early_bird": {
    --     "enter_before": "08:00",
    --     "flat_rate": 10.00,
    --     "until": "19:00"
    --   }
    -- }
    
    effective_from  DATE NOT NULL,
    effective_to    DATE,                  -- NULL = currently active
    source          TEXT,
    verified_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_rate_cards_carpark ON rate_cards(carpark_id, effective_to);

-- Real-time availability (separate table, high write frequency)
CREATE TABLE carpark_availability (
    carpark_id      UUID REFERENCES carparks(id) ON DELETE CASCADE,
    vehicle_type    TEXT DEFAULT 'car',
    available_lots  INTEGER,
    total_lots      INTEGER,
    occupancy_pct   FLOAT,                 -- Computed: (total - available) / total
    source          TEXT,
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (carpark_id, vehicle_type)
);

-- ERP gantry rates
CREATE TABLE erp_gantries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            TEXT NOT NULL,
    location        GEOGRAPHY(POINT, 4326) NOT NULL,
    direction       TEXT,                  -- e.g., 'AYE towards city'
    rates           JSONB NOT NULL,        -- Time-based rate table
    effective_from  DATE NOT NULL,
    effective_to    DATE,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_erp_gantries_location ON erp_gantries USING GIST (location);

-- User saved locations
CREATE TABLE user_locations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL,
    label           TEXT NOT NULL,         -- 'Home', 'Office', etc.
    address         TEXT,
    location        GEOGRAPHY(POINT, 4326) NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_user_locations_user ON user_locations(user_id);

-- User reports (Phase 2)
CREATE TABLE user_reports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL,
    carpark_id      UUID REFERENCES carparks(id),
    report_type     TEXT NOT NULL,         -- 'rate_error', 'full', 'closed', 'new_carpark'
    details         JSONB,
    status          TEXT DEFAULT 'pending', -- 'pending', 'verified', 'rejected'
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Rate change history (audit trail)
CREATE TABLE rate_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carpark_id      UUID REFERENCES carparks(id),
    old_rates       JSONB,
    new_rates       JSONB,
    changed_at      TIMESTAMPTZ DEFAULT NOW(),
    source          TEXT
);
```

### Geospatial Indexing Strategy

- **Primary index:** PostGIS GiST index on `GEOGRAPHY(POINT, 4326)` for accurate distance calculations on Earth's surface
- **Radius queries:** `ST_DWithin(location, ST_MakePoint(lng, lat)::geography, radius_meters)` — leverages spatial index
- **KNN queries:** `ORDER BY location <-> ST_MakePoint(lng, lat)::geography LIMIT N` — nearest-N queries using index
- **Grid bucketing for caching:** Round lat/lng to 3 decimal places (~100m grid) for cache key generation
- **Pre-computed walking distances:** For top 50 destinations, pre-compute walking distances to nearby carparks (updated nightly)

## 3.5 Infrastructure

### Recommended Stack: **AWS** (with Cloudflare CDN)

| Component | Service | Estimated Monthly Cost (MVP) |
|---|---|---|
| **Compute** | 2x ECS Fargate tasks (0.5 vCPU, 1GB) | $50 |
| **Database** | RDS PostgreSQL (db.t4g.medium, 100GB) | $90 |
| **Cache** | ElastiCache Redis (cache.t4g.micro) | $25 |
| **CDN / DNS** | Cloudflare (free tier) | $0 |
| **Object Storage** | Cloudflare R2 (or S3) | $5 |
| **Queue** | ElastiCache Redis (shared with cache) | $0 |
| **Monitoring** | Grafana Cloud (free tier) + Sentry (free tier) | $0 |
| **CI/CD** | GitHub Actions (free for public repos) | $0 |
| **Secrets** | AWS Secrets Manager | $5 |
| **Logging** | BetterStack (free tier) or CloudWatch | $0 |
| **Domain** | Cloudflare Registrar | $10/yr |
| **Push Notifications** | Firebase Cloud Messaging (free) | $0 |
| **Auth** | Clerk (free tier: 10K MAU) or Supabase Auth | $0 |
| **Map API** | Mapbox (see Section 3.6) | $0–$100 |
| **ERP/Data APIs** | LTA DataMall (free for approved applicants) | $0 |
| **Total estimated** | | **$175–$275/month** |

### Cost Optimization Strategies
- Use **Spot instances** for ingestion workers (fault-tolerant batch jobs)
- Use **Cloudflare Workers** for lightweight API endpoints (generous free tier)
- Start with a single RDS instance; add read replicas only when needed
- Use **Redis micro** instance — parking data is small and cacheable
- Aggressive API response caching to reduce compute

### Scalability Considerations
- Database: PostGIS handles millions of spatial queries/sec with proper indexing
- Compute: Fargate auto-scales horizontally; add tasks based on request latency
- The system is read-heavy (searches) with infrequent writes (rate updates) — optimize for reads
- At MVP scale (5K DAU), a single backend instance is sufficient; scale at 20K+ DAU

## 3.6 Maps & Navigation

### Google Maps vs Mapbox

| Dimension | Google Maps Platform | Mapbox |
|---|---|---|
| **Pricing model** | $7 per 1K map loads (mobile) | 25K free loads/month, then $5 per 1K |
| **Geocoding** | $5 per 1K requests | 100K free/month, then $0.75 per 1K |
| **Directions** | $5 per 1K requests | 100K free/month, then $0.50 per 1K |
| **Custom styling** | Limited (cloud-based styles) | Full Studio control, JSON style specs |
| **Offline tiles** | Not supported natively | Supported (tile caching) |
| **React Native SDK** | Via `react-native-maps` (community) | `@rnmapbox/maps` (official) |
| **SG coverage** | Excellent | Excellent |
| **Cost at 10K DAU** | ~$1,500–$2,500/month | ~$200–$500/month |
| **Cost at 50K DAU** | ~$8,000–$15,000/month | ~$1,000–$2,500/month |

### Recommendation: **Mapbox**

**Rationale:**
- **5–10x cheaper** than Google Maps at all scales
- **Superior custom styling** — critical for parking-focused map visualization
- **Offline tile caching** — essential for basement carparks with no signal
- **Official React Native SDK** — better maintained than community Google Maps wrapper
- **Generous free tier** — 25K map loads/month covers MVP entirely

**Cost estimate at MVP (500 DAU, ~5 searches/day):**
- Map loads: ~75K/month → within free tier (25K) + ~$250
- Geocoding: ~75K/month → within free tier (100K)
- Directions: ~25K/month → within free tier (100K)
- **Total: $0–$250/month**

**Fallback:** Google Maps for deep-link navigation (free — just opens Google Maps app)

### Route Optimization Approach
- **Driving route to carpark:** Mapbox Directions API (fastest route)
- **Walking route from carpark to destination:** Mapbox Directions API (walking profile)
- **ERP calculation:** Overlay ERP gantry points on driving route; sum gantry charges based on time-of-day
- **Total cost formula:**
  ```
  total_cost = parking_fee(duration, arrival_time)
             + erp_cost(route, time)
             + walk_time_value(walk_minutes, user_preference)
  ```
  Where `walk_time_value` is optional and configurable ($0 for cost-only, or user sets their hourly value)

---

# SECTION 4 — SINGAPORE DATA SOURCES & CHALLENGES

## 4.1 Data Source Analysis

### HDB Carparks (~2,100 carparks, ~1.2M lots)

| Aspect | Detail |
|---|---|
| **Official API** | HDB provides carpark data via [data.gov.sg](https://data.gov.sg) — includes location, rates, lot counts |
| **Real-time availability** | Available via LTA DataMall API (`/carpark-availability`) — covers most HDB multi-storey carparks |
| **Rate data** | Published rate tables available; generally uniform across HDB (e.g., $0.60/30min for season, $1.00–$1.50 for non-season) |
| **Data quality** | GOOD — government-maintained, regularly updated |
| **Gaps** | Some smaller surface carparks may lack real-time sensors; rate exceptions not always documented |
| **Update frequency** | Rate changes rare (last major change was years ago); availability is real-time |

### URA Carparks (~700 carparks, ~200K lots)

| Aspect | Detail |
|---|---|
| **Official API** | URA provides data via DataMall and data.gov.sg |
| **Real-time availability** | Available via LTA DataMall — covers most URA carparks |
| **Rate data** | Published on URA website; more complex than HDB (peak/off-peak, area-based pricing) |
| **Data quality** | GOOD — government-maintained |
| **Gaps** | Rate tiers can be complex (CBD Area 1 vs Area 2 vs outside CBD); need to normalize carefully |
| **Update frequency** | Rates revised periodically (URA reviews quarterly); availability is real-time |

### Commercial Mall Parking (~150 major malls)

| Aspect | Detail |
|---|---|
| **Official API** | NO unified API. Each mall operator manages independently |
| **Major operators** | CapitaLand (CapitaStar), Frasers (Frasers Experience), Far East, Lendlease, Mapletree |
| **Rate data** | Published on individual mall websites; varies wildly in format |
| **Real-time availability** | Some malls display on websites (CapitaLand has an API for their malls); most don't |
| **Data quality** | POOR to FAIR — inconsistent formats, promotional rates hard to track |
| **Gaps** | Promotional rates (e.g., "Free parking with $50 spend"), weekday vs weekend differences, event-based pricing |
| **Update frequency** | Rates change with promotions; need periodic scraping + manual verification |

### Office Building Parking (~500+ buildings in CBD)

| Aspect | Detail |
|---|---|
| **Official API** | NONE |
| **Operators** | Building management companies, Wilson Parking, Breeze, Secure Parking |
| **Rate data** | Usually on signage at entrance or building website; not centrally available |
| **Real-time availability** | Some newer buildings have digital displays; no public API |
| **Data quality** | POOR — very little structured data available |
| **Gaps** | Season parking vs casual rates, early-bird specials, re-entry policies, tenant-only restrictions |
| **Update frequency** | Rates change with lease terms; very hard to track |

### Private Operators (Wilson, Breeze, Secure, etc.)

| Aspect | Detail |
|---|---|
| **Official API** | Limited — Breeze has some API access; Wilson has an app with data |
| **Rate data** | Via operator apps/websites; inconsistent |
| **Real-time availability** | Breeze sensors in some carparks; Wilson app shows availability for some |
| **Data quality** | FAIR for larger operators, POOR for smaller ones |

### EV Charging Providers

| Provider | API Availability | Data Quality |
|---|---|---|
| **Charge+** | Limited public API | FAIR |
| **Shell Recharge** | Via Shell app; no public API | FAIR |
| **SP Mobility** | Some API access | FAIR |
| **Greenlots (Volta)** | Limited | POOR |
| **CDG Engie** | Limited | POOR |

## 4.2 Legal & Practical Constraints

### What You CAN Do
- ✅ Use LTA DataMall API (free for approved applications; apply with clear use case description)
- ✅ Use data.gov.sg datasets (open data license)
- ✅ Scrape publicly available rate information from mall/operator websites (rates are factual data, not copyrightable in SG)
- ✅ Crowdsourcing — users report rates and availability (standard practice)
- ✅ Use OneMap (SMA) geocoding API (free, Singapore-specific, more accurate than Google for SG addresses)

### What You CANNOT Do
- ❌ Scrape behind authentication (e.g., logging into Parking.sg to get data)
- ❌ Reproduce copyrighted content (e.g., copying website designs or editorial content)
- ❌ Misrepresent data source (must attribute LTA/HDB/URA data per license terms)
- ❌ Store user location data beyond what's needed (PDPA compliance)
- ⚠️ Commercial use of government data requires checking specific license terms (data.gov.sg generally permits commercial use with attribution)

### Scraping Feasibility

| Target | Feasibility | Approach | Risk |
|---|---|---|---|
| Mall parking rate pages | HIGH | Playwright/Puppeteer scraper, weekly | Low — factual data |
| Operator websites | MEDIUM | Custom scrapers per site | Low — public pages |
| Google Maps Places API | LOW | Terms prohibit scraping; use for reference only | High — ToS violation |
| Parking.sg app | NONE | No web interface, encrypted | Very High |

## 4.3 Sustainable Data Acquisition Strategy

### Phase 1: Bootstrapping (Month 1–2)
1. **LTA DataMall** — Apply immediately; provides HDB + URA real-time availability
2. **data.gov.sg** — Download HDB carpark master data, URA parking rates, ERP rates
3. **Manual curation** — Team of 2–3 visits top 50 CBD carparks + top 30 malls; photographs rate boards, enters into database
4. **OneMap API** — Geocoding for address search (Singapore-specific, free)

### Phase 2: Automation (Month 3–4)
1. **Web scrapers** — Automated weekly scrapers for top 30 mall websites (rate pages)
2. **User submissions** — In-app "Report a carpark" + "Rate this rate" features
3. **Community partnerships** — Engage driving communities (SGCarMart forums, Telegram groups) for data validation

### Phase 3: Enrichment (Month 5+)
1. **Operator partnerships** — Approach Breeze, Wilson for data sharing (mutual benefit: they get visibility, you get data)
2. **Government liaison** — Apply for LTA's Open Data grants or Smart Nation initiatives
3. **ML-based rate prediction** — For carparks without data, predict rates based on location, type, and similar carparks

### Confidence Scoring System

Each carpark + rate card gets a confidence score (0.0–1.0):

```
confidence = base_score × freshness_factor × verification_factor

base_score:
  - Official API data:       0.95
  - Verified scraper data:   0.85
  - User-submitted data:     0.60 (increases with multiple corroborating reports)
  - Predicted/estimated:     0.40

freshness_factor:
  - Updated < 7 days ago:    1.0
  - Updated 7–30 days ago:   0.9
  - Updated 30–90 days ago:  0.7
  - Updated > 90 days ago:   0.5

verification_factor:
  - Verified by team visit:  1.0
  - Corroborated by 3+ users: 0.95
  - Single source only:      0.8
```

Display confidence in UI:
- 🟢 > 0.85 — "Verified and up to date"
- 🟡 0.60–0.85 — "Rate data may need verification"
- 🔴 < 0.60 — "Estimated rates — please verify before parking"

---

# SECTION 5 — MONETIZATION & BUSINESS MODEL

## 5.1 Monetization Model Analysis

### Model 1: Advertising

| Dimension | Assessment |
|---|---|
| **How** | Display ads in search results, banner ads on carpark detail pages |
| **Revenue potential** | LOW at MVP scale (~$500–$2,000/month with 5K DAU). SG CPM rates ~$5–$15 |
| **Feasibility** | HIGH — easy to implement (Google AdMob, Meta Audience Network) |
| **Trust implications** | HIGH RISK — ads in a "save money" app feel hypocritical; degrades UX |
| **Implementation** | LOW effort |
| **Verdict** | ❌ Avoid for MVP. Revisit only at 100K+ DAU with native/sponsored content, not banner ads |

### Model 2: Premium Subscription

| Dimension | Assessment |
|---|---|
| **How** | Free tier: basic search + comparison. Premium ($2.99/month or $24.99/year): predictions, alerts, unlimited saved locations, detailed analytics, EV features |
| **Revenue potential** | MEDIUM — 5% conversion of 10K WAU = 500 × $2.99 = ~$1,500/month. At 50K WAU = ~$7,500/month |
| **Feasibility** | HIGH — standard model, well-understood |
| **Trust implications** | LOW RISK — users understand freemium; free tier must be genuinely useful |
| **Implementation** | MEDIUM effort — payment integration, feature gating |
| **Verdict** | ✅ Best model for MVP. Free tier drives adoption; premium captures power users. Price at $2.99/month |

### Model 3: Affiliate Partnerships

| Dimension | Assessment |
|---|---|
| **How** | Earn commission for referrals to: Parking.sg coupons, EV charging sign-ups, car insurance, car loans |
| **Revenue potential** | LOW–MEDIUM — depends on partnership deals; could be $5–$50 per conversion |
| **Feasibility** | MEDIUM — requires business development effort |
| **Trust implications** | MEDIUM RISK — must be transparent about affiliate relationships |
| **Implementation** | LOW effort (affiliate links) |
| **Verdict** | ⏳ Phase 2. Only partner with genuinely useful services |

### Model 4: Parking Reservations

| Dimension | Assessment |
|---|---|
| **How** | Users reserve parking spots in advance; platform takes booking fee ($0.50–$1.00 per booking) |
| **Revenue potential** | HIGH — if achievable. 1,000 bookings/day × $0.50 = $15,000/month |
| **Feasibility** | LOW — requires operator partnerships, real-time lot-level availability, liability for failed reservations |
| **Trust implications** | HIGH RISK — failed reservations destroy trust catastrophically |
| **Implementation** | VERY HIGH effort — operator integration, real-time sync, dispute resolution |
| **Verdict** | ❌ Not for MVP. Long-term vision (Phase 3+). Requires critical mass of users to attract operators |

### Model 5: Enterprise API / B2B

| Dimension | Assessment |
|---|---|
| **How** | Sell parking data API to: navigation apps, fleet management companies, property developers, government agencies |
| **Revenue potential** | HIGH — enterprise contracts $2K–$20K/month per client |
| **Feasibility** | MEDIUM — requires data quality and reliability that takes time to build |
| **Trust implications** | LOW RISK |
| **Implementation** | MEDIUM effort — API productization, SLAs, documentation |
| **Verdict** | ⏳ Phase 3. Best long-term moat but requires data quality + scale first |

### Model 6: Fleet Solutions

| Dimension | Assessment |
|---|---|
| **How** | Dashboard for fleet managers (Grab rental companies, logistics) to optimize driver parking |
| **Revenue potential** | HIGH — $50–$200/vehicle/month for fleet accounts |
| **Feasibility** | LOW for MVP — requires B2B sales, custom integrations |
| **Trust implications** | LOW RISK |
| **Implementation** | HIGH effort |
| **Verdict** | ⏳ Phase 3. Excellent long-term opportunity given SG's large gig economy |

## 5.2 Recommended Monetization Strategy

### MVP: Freemium + Premium Subscription

```
FREE TIER:
  ✅ Parking search + comparison (up to 5 searches/day)
  ✅ Map view with price pins
  ✅ Basic cost calculator (parking rate only)
  ✅ 2 saved locations
  ✅ Data freshness indicators

PREMIUM ($2.99/month or $24.99/year):
  ✅ Unlimited searches
  ✅ ERP-aware total cost calculation
  ✅ Predictive availability
  ✅ Unlimited saved locations
  ✅ Rate change alerts
  ✅ Monthly savings report
  ✅ Priority access to new features
  ✅ No ads (if ads introduced later)
```

### Long-Term Moat: **Data + B2B API**

The ultimate moat is having the most accurate, comprehensive, and real-time parking dataset in Singapore. This becomes valuable to:
- Navigation apps wanting parking data
- Property developers analyzing parking demand
- Government agencies planning parking supply
- Fleet operators optimizing costs
- EV charging companies choosing locations

**The consumer app builds the data asset; the B2B API monetizes it.**

---

# SECTION 6 — DEVELOPMENT ROADMAP

## 6.1 Phase 1: MVP (Month 0–3)

### Engineering Milestones

**Month 1: Foundation**
- [ ] Set up monorepo (Turborepo or Nx) with Expo app + Fastify backend
- [ ] Implement database schema (PostgreSQL + PostGIS)
- [ ] Set up CI/CD pipeline (GitHub Actions → AWS ECS)
- [ ] Integrate LTA DataMall API (availability data)
- [ ] Integrate data.gov.sg (HDB/URA master data)
- [ ] Build initial data ingestion pipeline (BullMQ scheduled jobs)
- [ ] Manual data collection: Top 50 CBD + Top 30 Orchard carparks
- [ ] Set up Mapbox integration + basic map rendering

**Month 2: Core Features**
- [ ] Build search API (geospatial radius search with cost calculation)
- [ ] Build comparison API (multi-carpark cost calculation)
- [ ] Build ERP calculation service
- [ ] Implement cost calculation engine (handles 30-min blocks, hourly, peak/off-peak, free periods)
- [ ] Build mobile app: Home screen + Search + Map view + Results list
- [ ] Build mobile app: Carpark detail page + Rate card display
- [ ] Implement user auth (Clerk or Supabase)
- [ ] Implement saved locations
- [ ] Set up Sentry + basic monitoring

**Month 3: Polish & Launch**
- [ ] Build mobile app: Comparison view
- [ ] Build mobile app: Onboarding flow
- [ ] Deep-link to Google Maps / Waze for navigation
- [ ] Implement offline cache for saved locations
- [ ] Web scraper: Top 20 mall parking rate pages
- [ ] Data quality audit — verify top 100 carparks in person
- [ ] Implement basic analytics (Mixpanel or PostHog)
- [ ] App Store + Play Store submission
- [ ] Beta testing with 50–100 users (friends, family, SG car communities)
- [ ] Bug fixes + UX polish based on beta feedback
- [ ] **🚀 Launch: Singapore CBD focus**

### Staffing: MVP Phase

| Role | Count | Responsibility |
|---|---|---|
| **Full-stack engineer** (lead) | 1 | Architecture, backend, API, data pipeline |
| **Mobile engineer** | 1 | React Native app, Mapbox, UX |
| **Data engineer / Backend** | 1 | Data ingestion, scrapers, rate normalization |
| **Part-time designer** | 0.5 | UI/UX design, map style, branding |
| **Founder / PM** | 1 | Product, manual data collection, user research, partnerships |

**Total: 3.5 people**

### What NOT to Build in MVP
- ❌ Crowdsourced reports
- ❌ EV charger integration
- ❌ Predictive availability ML model
- ❌ Multi-language support
- ❌ Apple Watch app
- ❌ Parking reservation
- ❌ Premium subscription payment flow (launch free first, gate later)
- ❌ Widget
- ❌ Social features

### What Can Be Mocked/Manual During MVP
- 📌 Rate data for non-CBD carparks — use HDB/URA standard rates as defaults, manually correct as reported
- 📌 Walking distances — use straight-line distance × 1.4 (Manhattan distance approximation) instead of actual walking route
- 📌 Availability predictions — show "typical for this time" based on simple day/hour heuristics
- 📌 Mall promotional rates — manual curation of top 20 malls, updated bi-weekly
- 📌 Rate verification — team physically visits 10–20 carparks per week to verify

## 6.2 Phase 2: Growth (Month 3–6)

### Milestones
- [ ] Launch premium subscription (Stripe integration)
- [ ] Build crowdsourced reporting system
- [ ] Add EV charger data (Charge+, Shell Recharge)
- [ ] Expand carpark coverage to 2,000+ (all of SG)
- [ ] Build notification system (parking timer, rate alerts, availability alerts)
- [ ] Implement predictive availability (simple ML model on historical DataMall data)
- [ ] Build "Best parking for [saved location]" home screen widget
- [ ] Automate mall rate scraping (expand to 80+ malls)
- [ ] Add Malay + Mandarin localization
- [ ] Integrate with Parking.sg for coupon status (if API available)
- [ ] Community features: user profiles, contribution badges

### Staffing: Phase 2
- Add 1 mobile engineer (total: 2 mobile, 1 full-stack, 1 data)
- Add 1 part-time growth/marketing person

## 6.3 Phase 3: Scale & Monetize (Month 6–12)

### Milestones
- [ ] Explore operator data partnerships (Breeze, Wilson)
- [ ] Build B2B API product (parking data feed)
- [ ] Pilot fleet dashboard with 1–2 small fleet operators
- [ ] Explore parking reservation pilot with 1–2 cooperative mall operators
- [ ] Implement Tamil localization
- [ ] Build web version (Expo for Web or separate React app)
- [ ] Advanced ML: demand prediction, dynamic pricing alerts, seasonal patterns
- [ ] Apple Watch companion app
- [ ] Evaluate expansion to Malaysia (JB parking for SG drivers)

### Staffing: Phase 3
- Add 1 backend engineer (B2B API)
- Add 1 business development person
- Total: ~7–8 people

## 6.4 Risk Assessment

### Biggest Technical Risks

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| LTA DataMall API application rejected or delayed | MEDIUM | HIGH — no real-time data | Start with static data + manual updates; re-apply with refined proposal |
| Mapbox cost overruns at scale | LOW | MEDIUM | Monitor usage closely; implement aggressive caching; switch to self-hosted tiles if needed |
| Rate calculation bugs (wrong cost shown) | HIGH | HIGH — destroys trust | Extensive test suite for rate engine; "last verified" badges; user reporting |
| Database performance under spatial queries | LOW | MEDIUM | PostGIS is proven at scale; benchmark early with realistic data volumes |
| App Store rejection | LOW | HIGH | Follow Apple HIG strictly; no payment circumvention; prepare for review delays |

### Biggest Product Risks

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| Users don't find enough savings to retain | MEDIUM | FATAL | Focus on CBD where savings are guaranteed ($10–$25/day); validate with user interviews pre-launch |
| Stale/incorrect data erodes trust | HIGH | HIGH | Confidence scoring, "last verified" badges, easy reporting, rapid response to corrections |
| Incumbent (Parking.sg) adds comparison features | LOW | HIGH | Speed to market + depth of SG-specific features; they're focused on coupon digitization |
| Google Maps adds SG parking data | LOW | FATAL | Unlikely in near term (Google has not invested in SG parking depth); our SG-specific depth is moat |
| Low initial adoption (chicken-and-egg) | HIGH | HIGH | Manual curation of CBD data first; launch in specific geography; seed with driving community influencers |
| User doesn't open app frequently enough | MEDIUM | HIGH | Notification hooks (parking timer, rate alerts); saved location widget; daily commuter use case |

## 6.5 Fastest Path to Product-Market Fit

```
Week 1–2:  Validate demand
           → Post in SGCarMart, Reddit r/singapore, Telegram driving groups:
             "Would you use an app that finds you the cheapest parking near your destination?"
           → Landing page with email signup
           → Target: 500 email signups = validated demand

Week 3–4:  Build data foundation
           → Get LTA DataMall access
           → Manually collect CBD carpark rates
           → Build rate calculation engine

Week 5–8:  Build MVP
           → Search + comparison + map + ERP
           → Internal testing

Week 9–10: Closed beta
           → 50 CBD commuters from signup list
           → Daily feedback loop
           → Iterate rapidly

Week 11–12: Public launch
            → App Store + Play Store
            → Product Hunt launch
            → SGCarMart / Reddit / Telegram announcement
            → Target: 500 DAU in first month
```

---

# SECTION 7 — FINAL RECOMMENDATION

## 7.1 Is This Startup Viable?

### **YES — with focused execution.**

**Reasons for confidence:**
1. **Real, validated pain** — Every Singapore driver has experienced parking cost frustration; CBD parking alone costs $200–$400/month
2. **Fragmented market** — No single app solves the "where should I park?" question comprehensively
3. **Government data available** — LTA DataMall + data.gov.sg provide high-quality HDB/URA data for free
4. **Small addressable market = defensible** — Singapore is too small for Google/Waze to invest in parking depth; big enough for a startup to build a profitable business
5. **Clear ROI for users** — "Save $500/month" is the easiest value proposition to communicate
6. **Growing tailwinds** — EV adoption increasing, parking rates trending up, COE costs pushing drivers to optimize every expense

**Reasons for caution:**
1. **Data acquisition is the #1 challenge** — Non-government carparks (malls, offices, private) have no unified API; data quality will be an ongoing battle
2. **Small TAM** — Singapore has ~650,000 cars; realistic addressable is ~200,000 drivers; limits revenue ceiling for pure SG play
3. **Retention risk** — Users may check the app for a week, learn their best parking option, and stop opening it (the "learned the answer" problem)
4. **Revenue ceiling** — At $2.99/month premium, even 10,000 paying users = ~$360K ARR; need B2B revenue for significant scale

## 7.2 Biggest Competitive Advantage Opportunities

1. **SG-specific depth** — Know every carpark's quirks (free first 30 min, re-entry rules, peak tier transitions, early-bird specials) better than any generalist app ever will
2. **Total cost calculation (parking + ERP + walk)** — No one does this today; it's the single most valuable calculation for SG drivers
3. **Community + crowdsourcing** — Build a community of drivers who report and verify parking data; creates network effects and data moat
4. **Speed of iteration** — Small team, local focus, OTA updates — can respond to rate changes and user feedback faster than any large competitor

## 7.3 Biggest Execution Risks

1. **Data quality death spiral** — Bad data → users lose trust → users stop using → less crowdsourced data → worse data → spiral
2. **Scope creep** — Temptation to add EV, reservations, social features before nailing the core "find cheapest parking" experience
3. **Founder burnout** — Manual data collection + app development + user support on a 3-person team is grueling
4. **Monetization timing** — Charging too early limits growth; waiting too long burns runway

## 7.4 Recommended MVP Strategy

### Focus: **CBD + Orchard Road, HDB + URA + Top 30 Malls**

- Cover ~200 carparks exceptionally well rather than 2,000 carparks poorly
- Target CBD commuters who park 8 hours/day — they save the most and use the app daily
- Nail the cost comparison + ERP calculation before adding any other features
- Launch with a "CBD Parking Saver" positioning — own a specific use case before expanding
- Beta test with 50 real CBD commuters for 2 weeks before public launch

### Launch Checklist
- [ ] 200+ carparks with verified rate data
- [ ] HDB + URA real-time availability working
- [ ] ERP calculation accurate for top 20 CBD routes
- [ ] Cost comparison working for 30min, 1hr, 2hr, 4hr, 8hr durations
- [ ] Map renders smoothly with price pins
- [ ] Navigation deep-links to Google Maps / Waze
- [ ] 50+ beta testers have validated accuracy
- [ ] Error reporting (Sentry) + monitoring in place
- [ ] App Store review guidelines compliance

## 7.5 Recommended Technical Stack

| Layer | Technology |
|---|---|
| **Mobile App** | React Native (Expo managed workflow) |
| **Maps** | Mapbox GL Native (@rnmapbox/maps) |
| **State Management** | Zustand + TanStack Query |
| **Local Storage** | react-native-mmkv |
| **Backend Framework** | Fastify (Node.js 20 LTS) |
| **Language** | TypeScript (full stack) |
| **ORM** | Drizzle ORM |
| **Database** | PostgreSQL 16 + PostGIS 3 |
| **Cache** | Redis 7 (BullMQ for jobs) |
| **Auth** | Clerk or Supabase Auth |
| **Hosting** | AWS ECS Fargate |
| **Database Hosting** | AWS RDS PostgreSQL |
| **CDN** | Cloudflare |
| **CI/CD** | GitHub Actions |
| **Monitoring** | Sentry + Grafana Cloud |
| **Analytics** | PostHog (self-hosted) or Mixpanel |
| **Push Notifications** | Firebase Cloud Messaging + Expo Notifications |
| **Monorepo** | Turborepo |

## 7.6 Recommended First Launch District

### **CBD (Central Business District)**

Specifically: Raffles Place, Tanjong Pagar, Marina Bay, Shenton Way, Robinson Road

**Why CBD:**
- Highest parking costs in Singapore ($3–$6/hour at office/mall carparks)
- Largest price differential between premium and budget options (HDB alternatives exist within 10-min walk)
- Concentrated user base (thousands of daily commuters to the same area)
- High frequency (daily use, not occasional)
- Easy to validate — you can physically walk and verify 50 carparks in a week
- Strong word-of-mouth potential (coworkers share parking tips)
- LTA DataMall coverage is excellent for CBD carparks

**Target metric for CBD launch:** Show users savings of $10–$25/day compared to their current parking choice.

---

## Appendix A: Estimated Cost Breakdown (First 6 Months)

| Category | Monthly Cost | 6-Month Total |
|---|---|---|
| Infrastructure (AWS + Cloudflare) | $250 | $1,500 |
| Mapbox API | $100 | $600 |
| Developer tools (GitHub, Sentry, etc.) | $50 | $300 |
| Apple Developer Program | $99/year | $99 |
| Google Play Developer | $25 one-time | $25 |
| Domain + email | $15 | $90 |
| Manual data collection (transport, time) | $200 | $1,200 |
| Design (part-time contractor) | $1,500 | $9,000 |
| **Total (excluding salaries)** | **~$2,200** | **~$12,800** |

Salaries (if funded):
- 3 engineers × $6,000/month = $18,000/month = $108,000 for 6 months

**Total runway needed for MVP + 3 months growth: ~$120,000–$150,000**

## Appendix B: Key Singapore Parking Rate Reference

| Carpark Type | Typical Rate (Car) | Notes |
|---|---|---|
| HDB Season Parking | $0.60–$0.80 per 30min | Varies by area; $80–$110/month season |
| HDB Non-Season | $1.00–$1.50 per 30min | Higher rate for non-season parking |
| URA (CBD Area 1) | $3.50–$4.00 per 30min | Most expensive; peak hours |
| URA (CBD Area 2) | $2.50–$3.50 per 30min | Slightly cheaper fringe CBD |
| URA (Outside CBD) | $1.50–$2.50 per 30min | Varies by area |
| Mall (Orchard) | $4.00–$6.00 per hour | Often with minimum spend rebate |
| Mall (Suburban) | $2.00–$3.50 per hour | More generous free parking promos |
| Office (CBD) | $4.00–$8.00 per hour | Season parking available but limited |
| Private (Breeze/Wilson) | $2.00–$5.00 per hour | Varies widely by location |
| Free parking | First 30min (some HDB) | Sunday free parking at some HDB/URA |

## Appendix C: LTA DataMall API Endpoints (Relevant)

| Endpoint | Data | Update Frequency |
|---|---|---|
| `/v2/carpark-availability` | Real-time parking lot availability for HDB/URA | Every 1–5 min |
| `/v2/erp-rates` | ERP gantry charges by time of day | Quarterly |
| `/v2/taxi-availability` | Taxi locations (not directly relevant but useful for density) | Real-time |
| `/v2/traffic-images` | Traffic camera images | Real-time |

**How to apply:** Visit [LTA DataMall](https://datamall.lta.gov.sg/), register, submit application describing your use case. Approval typically takes 1–2 weeks for legitimate applications.

---

*End of Master Planning Document*
