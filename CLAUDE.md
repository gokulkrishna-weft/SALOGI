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
- `src/components/`: `ui.tsx` (Button, Modal, Logo, Img with fallback, and so on), `Layout.tsx` (navbar, footer, mobile tab bar, RequireAuth), `booking.tsx` (PriceSummary, JourneySteps, Timeline, SignaturePad, MethodPicker, ExtendModal), `WarehouseCard.tsx`, `Reveal.tsx` (landing scroll reveal), `DayNight.tsx` (landing day-to-night scene)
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
- **The one bold element:** the hero pallet rack on the landing page fills slots as the user types a capacity. A stacker crane (flat white line work) moves other tenants' pallets between free slots every few seconds; the user's white pallets never move. Above the rack there are no numbers: only the warehouse name and a live status ("Crane at work" / "Space held for you"). The first time the rack is seen, the crane assembles in order (top guide rail draws across, drive unit sets down, mast rises, trolley and forks lock in; timings in `INTRO`) before its first job. The crane pauses off screen or in a hidden tab and is off for reduced motion. The confirmation page repeats the motif once. Keep motion to user-triggered feedback, that one moment, the hero load-in, the day-to-night scene and the landing scroll reveal below.
- **"Watched day and night" (user request, 16 Dec 2026), `components/DayNight.tsx`:** the section between Featured and Cities. It replaced a pricing example, then a cutaway drawing, then an isometric 3D warehouse, all rejected. The user wants no amounts or bill there, no blue panel, and "beautiful and creative", not necessarily 3D. It is a full-width flat illustration that pins under the navbar for 170vh of scrolling while the time of day runs from morning to night. The sky, walls and ground recolour through flat palette stops (`PAL`, no gradients). A truck reverses in through the gate (the barrier lifts as it passes), a dock door opens at midday, the sun sets behind the right-hand palm, windows and lamps switch on (lamps flicker once), stars and the moon come out, cameras sweep and a guard walks the fence. The heading sits in the sky and turns white at night. A white card at the bottom shows the four times of day (all four on desktop, the current one on phones); clicking one scrolls to it. The drawing is scaled so the fence sits just above the card, and on narrow screens the camera pans with the story (`focusX`). Loops pause off screen and in hidden tabs. With reduced motion it does not pin: it shows night and the four times are buttons. The rejected 3D version is on local branch `saved/iso-warehouse`; the cutaway is in commit 63a7b0c.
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
