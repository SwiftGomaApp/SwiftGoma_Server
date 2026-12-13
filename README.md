# SwiftGoma — Server

Backend API for **SwiftGoma**, an online marketplace with local delivery. It connects **sellers**, **buyers** and **delivery riders**, starting in Goma (DRC) and designed to expand to other cities.

> Status: **v0.1 — documentation phase.** The codebase is being rewritten from scratch. The functional spec ("SwiftGoma – Documentation du projet") is the shared reference for the team.

---

## Table of contents

- [Overview](#overview)
- [Local context](#local-context)
- [Roles](#roles)
- [Order lifecycle](#order-lifecycle)
- [Features (server scope)](#features-server-scope)
  - [Account creation](#account-creation)
  - [Authentication & sessions](#authentication--sessions)
  - [Account self-management](#account-self-management)
  - [Account recovery](#account-recovery)
  - [Seller onboarding (KYC + shop)](#seller-onboarding-kyc--shop)
  - [Rider onboarding & contracts](#rider-onboarding--contracts)
  - [Category catalogue](#category-catalogue)
  - [Exchange rate](#exchange-rate)
  - [Products](#products)
  - [Shop advertising & follows](#shop-advertising--follows)
  - [Payments, wallets & withdrawals](#payments-wallets--withdrawals)
- [Data model overview](#data-model-overview)
- [Security & privacy rules](#security--privacy-rules)
- [Getting started](#getting-started)
- [Open questions](#open-questions)

---

## Overview

| | |
|---|---|
| **Project** | SwiftGoma |
| **Type** | Marketplace with delivery |
| **Sell** | Sellers open a shop, publish products (photos, price, stock), receive and prepare orders, get paid |
| **Buy** | Buyers browse the catalogue, add to cart, choose a delivery address, pay, and track the order until it arrives |
| **Deliver** | Riders take delivery jobs, pick up the parcel at the shop, hand it to the buyer and confirm delivery with a confirmation code. A shop can instead offer **in-store pickup** |

## Local context

- Payments via **mobile money** (M-Pesa / Vodacom, Airtel Money, Orange Money, Africell) through the **MbiyoPay** provider.
- Interface is **French only**.
- Internet connection is often unstable, so multi-step flows must save progress as each step is validated.
- Mostly **Android** phones.
- Informal addresses: a **map pin + landmark description** is required.
- Supported currencies: **USD** and **CDF**.

## Roles

Each account has **exactly one role**, which never changes. One phone number = one account.

| Role | Who | Main goals |
|---|---|---|
| **Buyer** | Anyone who orders products | Find items, pay safely, be delivered on time, get help |
| **Seller** | Shop owner / individual trader | Publish products, manage stock & orders, get paid |
| **Rider** | Person doing deliveries | Accept jobs, earn per delivery, navigate pickup & drop-off |
| **Administrator** | Platform operations team | Approve sellers & riders, manage categories, fees, payments, stats, moderation |
| **Support** | Customer service team | Tickets, disputes, refunds (up to a limit), user assistance. **No** access to platform config |

- Only buyers can buy. A seller or rider who wants to buy must use another phone number.
- Admin and Support accounts are created **internally only**.
- A rider belongs to **one** seller; a seller can have many riders. If a seller is suspended, their riders are suspended too.

## Order lifecycle

**Delivery:**
1. Order placed & paid
2. Accepted by seller (15 min to accept, otherwise automatic refund)
3. Ready for pickup
4. Rider assigned, parcel picked up
5. Out for delivery
6. Delivered (confirmed by code / QR scan), then completed

**In-store pickup:** placed & paid → accepted → ready for pickup → collected (seller enters the buyer's code) → completed.

- Funds are held in **escrow** by the platform and released to the seller only after delivery is confirmed.
- Every status change is logged with **timestamp and author**.

---

## Features (server scope)

### Account creation

| Role | Created by | Data | After creation |
|---|---|---|---|
| Buyer | Self | Full name, phone, date of birth | Logged in directly |
| Seller | Self (same sign-up as buyer) | Same + KYC afterwards | Logged in; must pass KYC before creating a shop |
| Rider | Self, via a seller's **invite link** | Name, phone, DOB, photo | Inactive until validation completes |
| Support | An administrator | Name, phone, employee ID | SMS invite (valid 7 days); passkey or TOTP required at first login |
| Administrator | **Server-side script only** (no public API) | Name, phone | Passkey or TOTP required; every script run is logged |

**Sign-up rules**
- **18+ only.** No account is created below 18.
- Phone must be unique and is verified by an SMS code.
- Accepted ToS and privacy-policy **version + date** are stored.
- SMS sending is rate-limited; after the limit, sending is blocked for 1 hour.

### Authentication & sessions

**Login methods**

| Method | Identifier | Available to | 2FA |
|---|---|---|---|
| One-time code (SMS/email) | Phone, or verified email | All except Admin/Support | No |
| Password | Phone or email | If set; not Admin/Support | Yes, if enabled |
| Passkey (WebAuthn) | None (discoverable) | All | No |
| Google / Apple | Linked account | If linked; not Admin/Support | Yes, if enabled |
| Phone + TOTP | Phone | **Admin/Support only** | TOTP is the 2nd factor |

- Passkeys are bound to `https://swiftgoma.com`; the Android and iOS apps are associated with that domain.
- Google/Apple **cannot create accounts**; they are linked from the profile and stored by the provider's unique ID (never by email).
- Responses never reveal whether an account exists.

**2FA:** optional for users, mandatory for Admin/Support. Methods are tried in this order: device notification (2-digit number match, 60 s expiry) → TOTP → SMS → recovery code. Users get 10 single-use recovery codes, stored **hashed** only.

**Tokens & cookies**

| Item | Value |
|---|---|
| Web | HttpOnly, Secure, SameSite cookies + CSRF protection |
| Mobile | Bearer token in `Authorization` header, kept in secure device storage |
| Access token | `swg-access-token`, **15 minutes** |
| Refresh token | `swg-refresh-token`, **30 days**; on the web the cookie is only sent to the refresh endpoint |

- The client sends its type (web / mobile) in a header; the server answers with cookies or tokens.
- **Refresh token rotation:** reusing an old refresh token revokes the whole session.
- Max **5 devices**: the 6th login signs out the least recently used device.
- All sessions are revoked on password change, account suspension or 2FA reset.
- New-device login triggers an alert (email, or SMS if no email).

**Brute-force protection:** after 5 failures (per account and per device) → 15 min lockout, doubling each time up to 24 h.

**Account state at login:** the server returns the state (and what is pending, or the reason) so the UI can adapt: *active* → normal app; *pending* → "En attente" screen; *suspended/banned* → "Bloqué" screen. Deleted < 30 days → the client offers recovery.

### Account self-management

- **Recent authentication** (< 10 min) is required for sensitive actions: phone, email, password, 2FA, passkeys, Google/Apple, recovery codes, data export, deletion.
- Name/photo can be changed **once every 6 months**. The name is locked once seller/rider KYC is approved. Date of birth cannot be changed.
- Password: 8–64 chars, no composition rules; reject common, breached, or equal-to-phone passwords.
- Up to **10 addresses**. Addresses used by an ongoing order can't be edited or deleted; each order keeps a **snapshot** of the address.
- You can never remove your **last login method**.
- **Deletion:** soft delete with a 30-day grace period (phone stays reserved, recovery possible by code). After that, PII is erased; order and payment records are kept anonymised. Deletion is blocked if there is an ongoing order, an unpaid balance, or (for a seller) active riders.
- **Data export:** one request at a time, at most once every 30 days; the download link is valid for 7 days.

### Account recovery

| Situation | Solution |
|---|---|
| Forgot password | Code via SMS/email, then new password; all sessions revoked |
| One method lost | Use another method or a recovery code |
| Everything lost | Recovery request with ID + selfie check by Support, admin approval, **48 h delay** with a "Ce n'était pas moi" cancel link |
| Hacked account | "Ce n'était pas moi" link (valid 7 days) locks the account immediately and reverts changes from the last 7 days |
| Admin/Support | Reset by another admin (in person / video), or by the server script with 2 people present |

Limits: one open request per account; expires after 7 days; 2 requests/day per number, 3 per device. Seller/rider payouts are frozen during the 48 h delay.

### Seller onboarding (KYC + shop)

**Phase 1 — KYC:** business type, ID document (front/back), liveness selfie, home address + recent utility bill, mobile-money payout account (SMS-verified), optional company docs (RCCM, Id. Nat., NIF), seller terms, call slot.

- Accepted IDs: voter card (CENI), passport, driver's licence, national ID (ONIP), refugee card, loss certificate (valid 6 months). **Documents issued by the AFC/M23 administration are rejected.**
- Flow: submit (locked during review) → Support reviews each item separately → **verification call** (3 attempts over 48 h) → admin approves → name locked.
- An ID and a mobile-money number can belong to only one seller account.

**Phase 2 — Shop:** name (unique, 3–60 chars), slug (3–40, `[a-z0-9-]`), opening hours, shop address/pin, "delivery available" yes/no. The shop becomes active once required fields are filled; no further approval is needed.

**Onboarding states:** `KYC envoyé` → `À corriger` → `Appel de vérification` → `En approbation` → `KYC approuvé` → `Active` / `Refusé ou suspendu`.

Changing the payout account blocks payouts for 48 h. Changing ID or business docs triggers a new review while the shop stays active.

### Rider onboarding & contracts

1. A seller with an active, delivery-enabled shop creates an **invite link** (one rider per link, valid 7 days, max 10 open links).
2. The rider signs up (name, phone, DOB, photo, SMS verification).
3. The seller confirms the rider (if they refuse, the account is closed).
4. Rider KYC (same checks as sellers + vehicle type: motorbike / bicycle / car / on foot; plate, registration card, insurance, licence as applicable) → Support call → admin approval.
5. **Seller–rider contract:** admin-managed versioned template, signed on paper, scanned and uploaded; amount per delivery and payout frequency entered in a form → Support review → admin approval.
6. The rider becomes **active**.

An ID, mobile-money number and plate are unique per rider. Changing vehicle requires re-review, and the rider can't deliver meanwhile.

### Category catalogue

- **Two levels max** (category → subcategory). Products go in a leaf category.
- Names 2–60 chars, unique among siblings (case- and accent-insensitive). The slug is stable across renames.
- Admin: create / rename / move / reorder / disable / enable / delete (delete only if empty). Disabling hides its products without deleting them.
- Sellers can **propose** categories (max 5 pending); Support/Admin accept (optionally editing) or reject with a reason.

### Exchange rate

- Rate = CDF per 1 USD, range 100–100 000, max 2 decimals.
- **Append-only history** (date, author, note). The current rate is the most recent entry.
- Support can change it by **≤ 10 %** at a time; admins have no limit. Setting the same value is rejected.
- Prices are stored in the base currency; converted prices are computed at display time. The rate is stored with each order.

### Products

- Name 3–120, description ≤ 2 000, one valid leaf category.
- Photos: up to 8, JPG/PNG/WebP, ≤ 5 MB each; the first photo is the cover.
- Options: ≤ 3, ≤ 30 values each. **Variants: ≤ 100**, each with price, stock, optional SKU (unique per product) and optional photo.
- Price: integer 1–100 000 000 CDF. Stock: 0–1 000 000, **never negative even under concurrent updates**. Buyers see stock capped at 20.
- States: `draft` → `published` → `archived`. Publishing requires ≥ 1 photo, ≥ 1 variant and a valid category. A product that has been ordered can only be archived, not deleted.
- **Search:** case- and accent-insensitive, French stemming, prefix match, light typo tolerance, AND across words, name ranked above description. Filters: price range, in stock, category, shop. Sorts: relevance, newest, price ↑/↓. Pagination: 24 per page by default, max 48.
- **Moderation:** Support/Admin can hide a product with a reason (3–500 chars); the seller is notified.

### Shop advertising & follows

| Option | Effect | Pricing | Duration |
|---|---|---|---|
| Sponsored product | Top of search/category, "Sponsorisé" label | Fixed, per day per product | 1–30 days |
| Featured shop | Home page carousel | Fixed, per week | 1–4 weeks |
| Highlighted promo | Shown in "Promos du jour" | Fixed, per day | Promo length |
| Notification campaign | Push/SMS to followers & past buyers | Per message | One-off |
| Boutique Pro | Detailed stats, more products, discounts | Monthly | Renewable |

- Paid upfront (mobile money or sales balance); an invoice appears in the seller dashboard.
- At most 2 sponsored items in the top 10 results (rotated). Marketing messages respect opt-in and frequency caps (1 per shop/week, 3 total/week). SMS ≤ 160 chars, reviewed by Support.
- Buyers can **follow** shops. Sellers see follower counts, never the list.
- The "Vérifié" badge comes only from KYC and is never sold.

### Payments, wallets & withdrawals

- Provider: **MbiyoPay** (mobile money). No blockchain in v1.
- Each shop prices in **one currency** (USD or CDF); the buyer pays in that currency, with no payment conversion.
- **Wallets** for each seller, rider and SwiftGoma, with one balance per currency, split into *pending* and *available*.
- Escrow until the QR scan at delivery, then **24 h pending** before funds become available (held longer during a dispute). Buyers can report a problem for 7 days.
- **Ledger:** every movement is recorded against its order. Entries are **immutable** (errors are fixed with a reversal entry). **Daily reconciliation** against the provider.
- **Commission** (on the product total after discount, excluding delivery): < $20 → **12 %**, $20–$100 → **8 %**, > $100 → **6 %**. Per-shop override is admin-only. Changes require 30 days' notice. Riders keep 100 % of delivery fees.
- **Delivery fee:** base + per km (road distance) with a cap. Default values: base $0.50, $0.30/km, cap $4, max 10 km, minimum order $3, free above $40 (the seller then pays the rider).
- **Withdrawals** go to the verified payout number with a code per manual withdrawal. Statuses: `requested` / `sent` / `succeeded` / `failed`. Never automatically retried; uncertain results are checked with the provider. Blocked for 72 h after recovery or a number change, and when the balance is negative.
- **Automatic payouts:** a daily job; idempotent (a payout never goes out twice); suspended after 3 consecutive failures.
- Default limits (configurable):

| | Seller | Rider | SwiftGoma |
|---|---|---|---|
| Min per withdrawal | $2 | $1 | $5 |
| Max per withdrawal | $500 | $100 | $2 500 |
| Max per day | $1 000 | $200 | $5 000 |
| Withdrawals/day | 3 | 3 | 5 |
| New account (< 30 days) daily cap | $200 | $50 | — |

- SwiftGoma withdrawals: admin only, with a second admin's approval above a threshold.
- **The server computes all amounts itself and never trusts the client.** Payments are confirmed only after verification with the provider. Provider keys stay on the server.

---

## Data model overview

Main entities described in the spec:

- **Accounts:** `users` (UUID, phone, email, DOB, avatar, status, soft-delete timestamps), `roles` (status, approver, reason)
- **Auth:** `passkeys`, `totp_secrets` (encrypted), `recovery_codes` (hashed), `sms_codes` (hashed, temporary), `passkey_challenges` (temporary), `sessions` (hashed refresh token), `security_events`
- **Profiles:** buyer, seller (shop, KYC docs, payout account, commission override), rider (KYC, vehicle, emergency contact, linked seller, availability), admin/support (employee ID, permission level, refund cap)
- **Location:** `addresses` (label, pin, landmark, neighbourhood, commune, city, contact), `rider_locations` (only while on duty, **30-day retention**)
- **Other:** `payment_accounts`, `devices`, `notification_preferences`, `consents`, `verification_documents`, `verification_calls`, `data_requests`, `recovery_requests`, `rider_invite_links`, `seller_rider_contracts`, `shop_follows`, `audit_log`
- **Catalogue:** `categories`, `category_proposals`, `products`, `product_options`, `product_variants`, `product_photos`, `exchange_rates`
- **Money:** `wallets`, `ledger_entries`, `withdrawals`, `payout_settings`, `ad_campaigns`, `platform_config` (with history)

## Security & privacy rules

- **Encrypted + restricted access (every access logged):** ID documents, selfies, driver's licences, TOTP secrets.
- **Never stored:** card numbers, mobile-money PINs, SMS codes or recovery codes in clear text (hashes only).
- **Short retention:** rider locations, SMS codes, passkey challenges, expired sessions.
- Phone numbers are masked between riders and sellers where possible.
- Every Admin/Support action goes to the **audit log** (actor, action, target, before/after, IP, date).
- Users can request **export** or **deletion** of their data.

---

## Getting started

> The spec does not define the tech stack yet. Fill in once decided.

```bash
# Clone
git clone <repo-url>
cd SwiftGoma_Server

# Install dependencies
# TBD

# Configure environment
cp .env.example .env   # TBD

# Run migrations / seed starter categories
# TBD

# Start the server
# TBD
```

### Creating the first administrator

Admin accounts can only be created by the server-side script (there is no public API):

```bash
# TBD: e.g. <run-script> create-admin --name "..." --phone "+243..."
```

### Environment variables (to define)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Database connection |
| `MBIYOPAY_*` | Payment provider credentials (server-only) |
| `SMS_PROVIDER_*` | SMS gateway |
| `WEBAUTHN_RP_ID` | `swiftgoma.com` |
| `GOOGLE_CLIENT_ID` / `APPLE_*` | Social login linking |
| `FILE_STORAGE_*` | Encrypted document & photo storage |

---

## Open questions

Tracked in the spec under "Points à confirmer":

- Compliance with Congolese personal-data law (to validate with a local adviser); DRC regulation on holding user funds.
- Utility bill rules (third-party name? accepted types? max age?).
- Recording of verification calls (consent and retention period); Support calling hours.
- Can a delivery shop also offer in-store pickup? Pickup deadline (proposed: 3 days, then cancel and refund).
- Per-order messaging (separate feature).
- Rider pay: distance formula or fixed contract amount? Default payout frequency?
- Are bicycles and on-foot riders accepted for the MVP?
- Exact MbiyoPay fees (3.5 % announced), limits, refund method, recurring debits.
- Ad option prices, slot counts, Boutique Pro content, SMS cost.
- Stock reservation during payment; product weight/dimensions; out-of-stock visibility; product videos; reviews and ratings.
- **Inconsistencies in the spec:**
  - Currency: "prices are entered in CDF" (Exchange rate section) vs "each shop chooses USD or CDF" (Payments section).
  - Delivery confirmation: "confirmation code" vs "QR scan".
  - Mobile-money operators: M-Pesa / Airtel / Orange in early sections vs Vodacom / Airtel / Orange / Africell in Payments.
  - Provider name: "MbiyoPay" vs "MbioPay".