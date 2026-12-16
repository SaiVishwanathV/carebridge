# Design System Specification

> **Google Stitch Integration:** Design system (`assets/14579714529725556137`) and 6 core P0 role screens have been generated in Google Stitch Project `5090749474454084287` (*CareBridge Home Healthcare Nurse Marketplace*):
> - `PAT-01` & `PAT-08` — Marketplace Landing & Discovery (`projects/5090749474454084287/screens/80e09ea1f9324ec995157bd3741bd356`)
> - `PAT-03` & `PAT-04` — Unified Sign In & Auth Provider Selection (`projects/5090749474454084287/screens/ff3c2911558c4e4bb8c3ba5310ac1a72`)
> - `PAT-13` & `PAT-16` — Booking Checkout & Live Tracking (`projects/5090749474454084287/screens/530afca4a8a54e568689ed01380c0fa9`)
> - `NRS-04` & `NRS-06` — Independent Nurse Portal & Credentials (`projects/5090749474454084287/screens/57fb8609b2f94519ae2871d0679d419e`)
> - `AGN-04` & `AGN-12` — Nursing Agency Dashboard & Assignment (`projects/5090749474454084287/screens/3062139dfa914f26b2fda18c0fda87a3`)
> - `ADM-02`, `ADM-04` & `ADM-17` — Platform Admin Governance, Verification & Audit (`projects/5090749474454084287/screens/af2c9c5207bd45d9a48fcd691e97744c`)

---

## 1. Design Principles

1. **Trustworthy & Clinical:** Calm teal (`#0E8492`) and deep navy (`#1E3C66`) establish medical credibility without feeling sterile.
2. **Clear Information Hierarchy:** Patient safety details (nurse verification status, credentials, service pricing, booking state) are scannable at a glance.
3. **Accessible by Default (WCAG 2.1 AA):** Every interactive element supports keyboard navigation, visible focus rings, screen-reader semantics, and compliant contrast ratios.
4. **Consistent Feedback:** Every view implements standardized **Loading**, **Empty**, **Error**, and **Success** states mapped directly to the API contract (RFC 9457 Problem Details).

---

## 2. Color Tokens & Contrast Rules

Canonical values live in [design-tokens.json](file:///d:/New%20folder/docs/design/design-tokens.json).

| Token Group | Primary Value | Usage | Contrast Target |
| :--- | :--- | :--- | :--- |
| `brand.primary.600` | `#0E8492` | Primary CTAs, active nav, links | >= 4.5:1 with `#FFFFFF` |
| `brand.primary.700` | `#0F6976` | Hover state for primary CTAs | >= 5.9:1 with `#FFFFFF` |
| `brand.secondary.800` | `#1E3C66` | Headers, trust badges, verified nurse highlights | >= 10.7:1 with `#FFFFFF` |
| `brand.accent.600` | `#C5482B` | Urgent care tags, high-priority badges | >= 4.9:1 with `#FFFFFF` |
| `surface.background` | `#F8FAFC` | App shell canvas | — |
| `surface.card` | `#FFFFFF` | Cards, modals, tables, drawers | — |
| `text.primary` | `#0F172A` | Headings, body copy, table cells | >= 17.4:1 on `#FFFFFF` |
| `text.secondary` | `#475569` | Captions, metadata, helper labels | >= 7.0:1 on `#FFFFFF` |
| `semantic.success.700` | `#047857` | Verified badge, booking confirmed, payout settled | >= 5.4:1 on `#ECFDF5` |
| `semantic.warning.700` | `#B45309` | Pending verification, awaiting nurse response | >= 5.0:1 on `#FFFBEB` |
| `semantic.danger.700` | `#B91C1C` | Rejected, cancelled, failed payment, form errors | >= 6.4:1 on `#FEF2F2` |
| `semantic.info.700` | `#1D4ED8` | In-progress service, informational alerts | >= 6.7:1 on `#EFF6FF` |

---

## 3. Typography Scale

- **Display Font:** `Plus Jakarta Sans` (headings `xl`–`4xl`, hero titles, KPI numbers).
- **Body / UI Font:** `Inter` (forms, tables, paragraphs, buttons).
- **Monospace Font:** `JetBrains Mono` (Booking IDs, Razorpay transaction IDs, correlation IDs, audit hashes, log timestamps).

| Scale | Size | Line Height | Usage |
| :--- | :--- | :--- | :--- |
| `xs` | `12px` | `16px` | Badges, timestamps, table metadata |
| `sm` | `14px` | `20px` | Secondary text, form labels, table cells |
| `base` | `16px` | `24px` | Primary body copy, input values |
| `lg` | `18px` | `28px` | Card titles, section subheadings |
| `xl` | `20px` | `28px` | Modal titles, panel headers |
| `2xl` | `24px` | `32px` | Page titles (mobile/tablet) |
| `3xl` | `30px` | `36px` | Page titles (desktop), KPI metrics |
| `4xl` | `36px` | `40px` | Landing hero headline |

---

## 4. Spacing, Grid & Breakpoints

- **Base Unit:** `4px` (`spacing.1`). Standard card padding: `24px` (`spacing.6`) on desktop, `16px` (`spacing.4`) on mobile.
- **Breakpoints:** `xs` (`375px`), `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), `2xl` (`1536px`).
- **Grid System:**
  - **Mobile (`< 768px`):** 4 columns, `16px` gutter, bottom or drawer navigation.
  - **Tablet (`768px – 1023px`):** 8 columns, `24px` gutter, collapsible sidebar (`72px` icon rail).
  - **Desktop (`>= 1024px`):** 12 columns, `24px` gutter, `1280px` max container width for marketplace, full-width fluid grid with `260px` sidebar for Nurse/Agency/Admin portals.

---

## 5. Border Radius & Elevation

- **Border Radius:** Inputs/Buttons `8px` (`md`), Cards/Tables `12px` (`lg`), Modals/Drawers `16px` (`xl`), Status Pills/Avatars `9999px` (`full`).
- **Elevation:** Flat-first with `1px solid #E2E8F0` borders; `sm` shadow for interactive cards, `lg` for dropdowns/popovers, `xl` for modals. Focus ring: `0 0 0 3px rgba(14, 132, 146, 0.28)`.

---

## 6. Accessibility Rules (WCAG 2.1 AA)

1. **Contrast:** Minimum `4.5:1` for normal text, `3:1` for large text (`>= 18px` bold or `>= 24px`) and UI boundaries.
2. **Keyboard Navigation:** Full `Tab` / `Shift+Tab` order, `Escape` closes modals/drawers, arrow keys navigate tabs, dropdowns, and calendar slots.
3. **Focus Management:** Never remove `outline` without applying `focusRing`. Trap focus inside open modals and restore focus to the trigger on close.
4. **Semantics & ARIA:**
   - Use `<main>`, `<nav>`, `<header>`, `<aside>` landmarks.
   - Associate every `<input>`/`<select>` with a visible `<label>` and `aria-describedby` for validation errors (`aria-invalid="true"`).
   - Status badges must not rely on color alone — pair color with an icon and explicit text label.
   - Dynamic toast notifications and booking status updates use `aria-live="polite"` (or `assertive` for critical errors).
5. **Reduced Motion:** Respect `prefers-reduced-motion: reduce` by disabling non-essential transitions and skeleton shimmer animations.

---

## 7. Core Component Specifications & States

Every interactive component implements: `default`, `hover`, `active`, `focus-visible`, `disabled`, `loading`, and `error` (where applicable).

| Component | Variants | Key States & Rules |
| :--- | :--- | :--- |
| **Buttons** | `primary`, `secondary`, `outline`, `ghost`, `danger` (`sm`, `md`, `lg`) | `loading` replaces or prefixes label with spinner + `aria-busy="true"` and disables click; `disabled` uses `opacity-50` + `cursor-not-allowed`. |
| **Inputs** | `text`, `email`, `password` (with reveal toggle), `tel`, `number`, `textarea` | Top label, optional helper text, inline error message in `danger.700` below field, `44px` min touch target height on mobile. |
| **Selects** | `single`, `multi-select`, `searchable combobox` | Keyboard-navigable listbox, clear button for filters, empty-search fallback text. |
| **Tables & Data Tables** | `standard`, `sortable`, `selectable`, `paginated` | Sticky header on scroll, horizontal scroll wrapper on mobile or card-stack fallback (`< 768px`), server-driven sort/pagination indicators. |
| **Cards** | `default`, `interactive` (hover elevation), `stat` (KPI) | Consistent `24px` padding, header/body/footer slots. |
| **Modals & Drawers** | `sm (400px)`, `md (560px)`, `lg (760px)`, `side-drawer` | Backdrop `surface.overlay`, focus trap, sticky footer for primary/cancel actions. |
| **Navigation & Sidebar** | `top-navbar` (Patient/Public), `role-sidebar` (Nurse/Agency/Admin) | Permission-aware links; active route highlighted with `primary.50` background and `primary.700` text + left accent bar. |
| **Breadcrumbs** | `path-trail` | Shown on nested detail/admin pages (`Dashboard / Nurses / Verification`). |
| **Notifications** | `toast` (transient), `banner` (persistent), `notification-bell` (inbox) | Auto-dismiss non-error toasts after 5s; error banners persist until dismissed or resolved. |
| **Status Indicators** | `Verified`, `Pending`, `Rejected`, `Requested`, `Accepted`, `In Progress`, `Completed`, `Cancelled` | Pill shape (`full`), dot or Lucide icon + text, semantic color pairing. |
| **Charts** | `line` (bookings/revenue), `bar` (utilization), `donut` (status breakdown) | Responsive SVG container, accessible data table toggle or tooltip values, colorblind-safe palette. |

---

## 8. Global State Patterns (Loading, Empty, Error, Success)

- **Loading State:**
  - Initial page/list load: Structural **Skeleton** placeholders matching card/table geometry (no layout shift).
  - Form submit / action mutation: Button `loading` spinner + disabled form inputs to prevent duplicate submissions.
- **Empty State:**
  - Centered illustration/Lucide icon, clear headline ("No bookings found"), contextual explanation, and a single primary CTA (e.g., "Browse Verified Nurses" or "Clear Filters").
- **Error State:**
  - Parses RFC 9457 Problem Details (`title`, `detail`, `status`, `correlationId`).
  - Field-level validation errors map `errors[]` directly to form inputs.
  - Page/network errors show an `ErrorBanner` with a **Retry** button and support reference (`correlationId`) without exposing stack traces.
- **Success State:**
  - Inline confirmation banners or toast notifications + immediate TanStack Query cache invalidation so updated state renders cleanly.
