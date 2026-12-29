# UP's Fine Dinning

Digital restaurant platform for UP's Fine Dinning, Narayi High Cost, Kaduna, Nigeria.

## Product scope

- Mobile-first QR digital menu with food and drink photography
- Table-aware ordering and order status tracking
- Staff order management / kitchen workflow
- Customer accounts and points-based loyalty rewards
- Reservation requests with staff approval
- Restaurant gallery and events
- Secure administration dashboard

## Confirmed business settings

- Currency: NGN (₦)
- Ordering: Full online ordering
- Reservations: Staff approval required
- Loyalty: Points-based rewards

## Planned technology

- Next.js + TypeScript
- Tailwind CSS
- Supabase (PostgreSQL, Auth, Storage, Realtime)
- Vercel hosting
- Payment gateway integration after provider and settlement details are confirmed

## Development principles

- Keep menu prices and product details editable by authorised staff.
- Store money as integer kobo in the database; display formatted NGN.
- Never trust prices, discounts, table IDs, or loyalty balances sent by the browser.
- Record points as an auditable transaction ledger; do not directly edit balances.
- Verify payment status server-side before marking an order paid or awarding points.
- Protect admin routes and enforce permissions with database Row Level Security.
- Keep secrets in environment variables; never commit credentials.

## Menu source

The initial catalogue will be transcribed from the supplied eight-page UP's menu PDF. Item names and prices will be preserved as printed and flagged for restaurant confirmation where the source is ambiguous.

## Local development

The application scaffold and setup instructions will be added in the next implementation phase.


## Current implementation

The Next.js customer-facing experience in `app/` uses a luxury editorial visual direction: Afro-modern luxury: warm cream, terracotta, ochre and espresso tones, geometric pattern accents, expressive serif typography and welcoming food photography. It includes responsive navigation, searchable/category-filtered menu browsing, a cart preview, reservation request layout, events and experiences, and a loyalty/rewards section.

The initial menu catalogue is in `data/menu.ts`, transcribed from the supplied UP's printed menu. Prices are stored as whole NGN amounts in this static seed file for the prototype; the production database will store money as integer kobo. Pizza entries currently show the printed small-size starting price; medium and large size selection must be added before live ordering.

Food photography in the first pass is illustrative stock imagery, not verified photographs of UP's actual dishes. Replace it with restaurant-owned images before launch.

## Run locally

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` when Supabase is ready.
4. Run `npm run dev`.
5. Open `http://localhost:3000`.

A starter Supabase data model is provided in `supabase/migrations/202612290001_initial_restaurant_schema.sql` for menu management, reservations, events, orders, order items and loyalty. Review and apply it in the Supabase SQL Editor. The customer-facing cart, checkout, reservation and rewards flows remain frontend previews until server-side APIs, Supabase credentials, staff workflows and a payment provider are configured. No live payments or reservations are being accepted yet.
