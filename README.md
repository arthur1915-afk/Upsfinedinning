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
