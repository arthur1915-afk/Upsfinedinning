# Architecture

## Application areas

### Customer experience
- Home / restaurant information
- Menu browsing by category
- Item details, options and cart
- Table QR entry and table-aware checkout
- Customer registration and sign-in
- Order history and live order status
- Loyalty points and reward redemption
- Reservation request and status
- Gallery and events

### Staff and administration
- Role-based dashboard
- Menu/category/item and image management
- Availability and sold-out controls
- Order queue and preparation status
- Reservation review: pending, confirmed, declined, completed
- Loyalty rules, adjustments and reward catalogue
- Gallery and event publishing
- Customer and operational reporting

## Suggested database domains

- profiles, staff_roles
- dining_tables, qr_sessions
- menu_categories, menu_items, menu_item_options
- orders, order_items, order_status_events
- payment_attempts, payment_webhooks
- loyalty_accounts, loyalty_transactions, rewards, reward_redemptions
- reservations
- gallery_assets, events, event_registrations
- promotions, audit_logs

## Critical business rules

1. Prices are read from the database at order submission; browser-submitted totals are never authoritative.
2. Store NGN amounts as integer kobo to avoid floating-point currency errors.
3. An order has a server-generated order number and immutable item/price snapshots.
4. Order states are controlled transitions (for example: pending, accepted, preparing, ready, served, cancelled).
5. Payment webhooks must be signature-verified and idempotent.
6. Award loyalty points only after a qualifying order is verified as paid or completed, according to the restaurant's chosen policy.
7. Loyalty changes are append-only ledger entries with a reason and related order.
8. Reward redemption must be atomic to prevent double spending.
9. Reservation requests remain pending until an authorised staff member approves them.
10. Every admin mutation is authenticated, authorised and logged.

## QR approach

Each table receives a QR code containing a signed, non-guessable table token. The server resolves the token to a table. Never expose sequential database IDs as the only security control. Staff can revoke and regenerate a table token.

## Integrations to decide

- Payment provider and supported payment methods
- WhatsApp/SMS/email notification provider
- Optional receipt printer or kitchen display integration

## Deployment environments

- Local development
- Preview deployment
- Production

Use separate Supabase projects or isolated environments for preview and production. Store credentials only in environment variables.
