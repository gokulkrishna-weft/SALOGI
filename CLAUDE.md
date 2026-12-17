# Salogi: customer web app (frontend prototype)

Salogi ("Store Goods Solutions") is a warehouse rental marketplace for Saudi Arabia. Warehouse owners list storage zones; business customers search, request, e-sign and pay for space. Weft Technologies is building it for Salogi (proposal WT-1226-893, v02, 13 Dec 2026).

## Current scope (agreed with the user)

- **Customer flow only.** No warehouse owner app and no Super Admin portal yet.
- **Frontend only, no backend.** All data is dummy data. State is saved in the browser's localStorage.
- **English only for now.** Arabic and RTL are deferred, so keep UI strings simple enough to extract for i18n later.
- **Premium design that must not look AI-generated or templated.** The user asked for this explicitly; see the design rules below.
- Work in plan mode before large new features. The user asked for this before development started.

## Run

```
npm install
npm run dev        # Vite. Port 5173 is often taken on the dev machine, so use: npx vite --port 5199
npm run build      # tsc -b && vite build. Keep it passing.
```

## Stack

Vite 5, React 18, TypeScript (strict), React Router 6, Tailwind CSS 3, Framer Motion, Zustand (persist), lucide-react.
The lucide-react version here has **no brand icons** (Twitter, Instagram, LinkedIn); use generic icons instead.
The proposal's production stack is React + Python FastAPI + PostgreSQL.

## Structure

- `src/data/catalog.ts`: storage types (dry, ambient, chilled, frozen, hazmat, open-yard), cities, facilities, VAT rate
- `src/data/warehouses.ts`: 12 dummy warehouses across Riyadh, Jeddah, Dammam and Khobar, each with zones, services, licences, `minDays`, and owner info
- `src/services/api.ts`: **fake async API** (search, get warehouse, check availability). It is the only layer a real backend should replace.
- `src/lib/pricing.ts`: price calculation, duration helpers, booking status mapping and labels
- `src/lib/format.ts`: SAR and date formatting and date maths
- `src/store/index.ts`: Zustand app store (user, bookings, transactions, notifications) with demo seed data, plus the toast store
- `src/components/`: `ui.tsx` (Button, Modal, Logo, Img with fallback, and so on), `Layout.tsx` (navbar, footer, mobile tab bar, RequireAuth), `booking.tsx` (PriceSummary, JourneySteps, Timeline, SignaturePad, MethodPicker, ExtendModal), `WarehouseCard.tsx`, `Reveal.tsx` (landing scroll reveal), `HeldForYourDates.tsx` (landing robot arm section, "Your space, held for your dates")
- `src/pages/`: Landing, Search, WarehouseDetail, Auth (Login, Register), BookingReview, BookingDetail, Agreement, Payment (with Confirmed), Account (MyBookings, Payments, Notifications, Profile, Support, NotFound)

## Customer workflow (from the proposal)

Search → warehouse details (pick zone, capacity and dates; free space is checked and the price calculated) → log in → review and send request (status `pending`) → **owner approves** (`approved`) → **e-sign the agreement** (`signed`) → **full advance payment** (`paid`) → confirmed → shown as upcoming, then active, then completed by date → extend rental.

- With no backend, the owner's approval is simulated by the **"Demo controls"** panel on a pending booking (Approve or Decline).
- Login accepts any email and password. A Nafath login button is mocked.
- Card payment has a mock 3-D Secure step; any 6 digits works.
- **Profile → Reset demo data** restores the seed bookings.

## Business rules

- **Pricing:** whole calendar months at the monthly rate, plus extra days at monthly rate ÷ 30. Monthly services follow the same rule; one-off services are charged once. VAT is 15%. The full amount is paid in advance. See `calcPrice` and `splitDuration` in `lib/pricing.ts`.
- **Minimum rental** is set per warehouse in days (`minDays`): 7, 14, 30 or 60. The UI shows "Shortest rental: …" and the earliest end date. Multiples of 30 follow calendar months (`minEndDate`).
- **Extensions:** 1 week, 2 weeks, 1 month, 3 months, or a custom end date. Free capacity is checked first, the extra period is paid in advance, and the payment is recorded as an extension transaction.
- **Display statuses:** pending, approved, signed, upcoming, active, completed, rejected, cancelled (`displayStatus`).
- Payment methods: mada, Visa/Mastercard, Apple Pay, STC Pay.

## Design system (keep it; the user rejected the generic look)

- **Brand** (from the Salogi brand PDF): blue `#0022B5`, orange `#FA6400`. The logo is "SALOGI" with the L drawn as stacked boxes on a pallet. The brand typeface Bw Gradual isn't available, so **Archivo** is used: the `.wide` (width 125) and `.semi-wide` classes for headings, normal width for body text.
- Neutrals are cool concrete greys (`ink-*` in `tailwind.config.js`). The page background is `#ECEEF1`, not cream.
- Blue is used as flat blocks of colour, never gradients. Orange is reserved for primary actions and the `.tape` safety stripe.
- **The one bold element:** the hero pallet rack on the landing page fills slots as the user types a capacity. A stacker crane (flat white line work) moves other tenants' pallets between free slots every few seconds; the user's white pallets never move. Above the rack there are no numbers: only the warehouse name and a live status ("Crane at work" / "Space held for you"). The first time the rack is seen, the crane assembles in order (top guide rail draws across, drive unit sets down, mast rises, trolley and forks lock in; timings in `INTRO`) before its first job. The crane pauses off screen or in a hidden tab and is off for reduced motion. The confirmation page repeats the motif once. Keep motion to user-triggered feedback, that one moment, the hero load-in, the robot arm build and loop in "Your space, held for your dates" and the landing scroll reveal below.
- **"Your space, held for your dates" (user request, 16–17 Dec 2026), `components/HeldForYourDates.tsx`:** the section between Featured and Cities, kept compact (own padding `py-12 … lg:py-16`, 30–36px heading, 440px card). White section and white card. Text on the left: heading, one-line paragraph, three short steps and a "Find space" link. On the right, a flat drawing of a **one-armed robotic arm** (the user's meaning of "crane"): an ink pedestal, two ink links with orange joints, and a gripper with orange fingertips, beside a dock conveyor and floor bays with orange floor marks. It is based on the proposal: space is reserved by date, stocked in on the start date, can be extended while free, and is released after the end date. A status label steps through four phases. First your bays are held (orange dashed outlines). On the start date the arm picks your cartons off the conveyor, turns round (drawn as a yaw that foreshortens the arm) and sets them into your bays, two high. Then "Rental extended". After the end date it puts them back on the conveyor, top carton first, and they ride out. Then it loops. Other tenants' cartons never move. The first time it is seen the scene builds itself: the floor draws across, the conveyor slides in, the stacks set down, the pedestal lands and its column rises, the links draw on joint by joint, the gripper drops in, and the arm unfolds from a parked pose. It pauses off screen and in hidden tabs; reduced motion shows the cartons in place with no build. **No timeline bar** (the user removed the Start/End bar). Earlier versions were rejected: a pricing example, a cutaway drawing, a 3D warehouse, a big pinned day-to-night scroll scene, a small day-to-night loop, a rack, a stacker crane and an overhead gantry crane. The user does not want amounts or a bill in this section, or a blue panel.
- **Saved designs the user can ask for by name** (local branches, never pushed): "video animation" is the big pinned day-to-night scroll scene, on branch `saved/video-animation` (`src/components/DayNight.tsx` and the `dn-*` keyframes in `index.css`). "3D warehouse" is the isometric warehouse with a lifting roof, on branch `saved/iso-warehouse`. "Cutaway" is the cutaway drawing with a feature strip, in commit 63a7b0c (`Inside()` in `Landing.tsx`). "Small day and night" is the text-left, day-to-night-loop-right version, in commit 336763c (`components/Watched.tsx`). "Rack and timeline" is this section without a crane (cartons just drop in), in commit 38f2029. "Stacker crane rack" is the version with a three-level rack and a hero-style stacker crane on a grey card, in commit 4df88ee. "Gantry crane" is the overhead gantry crane with hook, slings and a timeline bar, on branch `saved/gantry-crane` (commit eb9491f).
- **Busy seasons band** (`Seasons()` in `Landing.tsx`, blue, between Cities and FAQ): replaced a made-up customer quote the user asked about (17 Dec 2026). Heading "Extra space for your busy season…", a line of text, and three use cases (Ramadan and Eid, White Friday and year-end, imports waiting for customs). Don't add invented testimonials or named customers.
- **Hero load-in (user request, 16 Dec 2026):** on first load the headline words rise out of a mask one after another, then the paragraph and search form fade up 16px, then the rack header. Soft ease-out only, no springs. It waits for the Archivo font (up to 0.8s) so the headline never jumps, and is off for reduced motion.
- Small radii (`rounded-md` for controls, `rounded-lg` for cards), borders rather than soft shadows, left-aligned layouts, sentence-case labels.
- **Scroll reveal (user request, 16 Dec 2026):** landing-page sections below the hero fade in and rise 16px once as they scroll into view, with a light stagger in lists and grids (`components/Reveal.tsx`). Keep it subtle, once only, and off for reduced motion. Don't add it to other pages unless asked.
- **Avoid:** all-caps tracked eyebrow labels, gradient text, blurred colour blobs, sparkle badges, bouncy or showy entrance effects, middle-dot "A · B" meta strings, identical icon-card grids, colouring a single word in a headline.
- Copy: plain, active voice, written from the customer's point of view. Errors say what to do next.
- Must stay responsive at 375, 768 and 1024 px wide. There is a global `.grid > * { min-width: 0 }` rule. On phones the warehouse page has a sticky "Choose space" bar.

## Competitor research (Dec 2026)

- **Cargoz** (UAE, also Saudi): the closest model. A marketplace with public rate cards, a 1-month minimum, a storage calculator, compare up to 3 warehouses, a 60-point warehouse verification, and monthly payouts to owners on the 8th.
- **Sirdab** (Saudi): a full logistics operator (storage, transport, fulfilment), integrated with Salla, Zid and Shopify, with no self-booking.
- **Logexa** (Saudi): a matching network of partner warehouses, quote-based, and bank transfer only.

Gaps in the proposal worth raising later:
- No instant booking; every request needs owner approval.
- Full advance payment for every rental, where competitors bill monthly.
- Owner payouts happen outside the platform.
- No quote or "get matched" option for large or custom needs.
- No storage calculator or compare feature.
- Not yet covered: ZATCA e-invoicing, Wathq commercial registration checks, Nafath login.
- No Arabic typeface in the brand guide.

## Next steps (not started)

- Warehouse owner/manager PWA and Super Admin web portal (feature lists are in the proposal)
- Real backend (FastAPI + PostgreSQL) replacing `services/api.ts` and the persisted store
- Arabic language and RTL
- A real Saudi payment gateway (Moyasar, HyperPay or Tap) and a real e-signature audit trail
