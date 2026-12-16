# Reusable Component Inventory

All components live under `frontend/src/components/` (`ui/` for primitives, `domain/` for healthcare marketplace components) and use TypeScript, Tailwind CSS, and Lucide React icons.

---

## 1. UI Primitives (`frontend/src/components/ui/`)

| Component | Props / Capabilities | Variants & States | Accessibility |
| :--- | :--- | :--- | :--- |
| `Button` | `variant`, `size`, `isLoading`, `leftIcon`, `rightIcon`, `fullWidth` | `primary`, `secondary`, `outline`, `ghost`, `danger`; `sm`/`md`/`lg` | `aria-busy`, native `<button>` semantics, `focus-visible` ring |
| `Input` | `label`, `error`, `helperText`, `leftAddon`, `rightAddon` | `default`, `error`, `disabled`, `readonly` | `<label htmlFor>`, `aria-invalid`, `aria-describedby` |
| `PasswordInput` | Extends `Input` with visibility toggle | `masked`, `visible` | Toggle button `aria-label="Show password"` |
| `Select` / `Combobox` | `options`, `value`, `onChange`, `searchable`, `isMulti`, `error` | `default`, `open`, `error`, `disabled` | `role="combobox"`, `aria-expanded`, arrow-key navigation |
| `Checkbox` / `RadioGroup` / `Switch` | `label`, `description`, `checked`, `error` | `checked`, `unchecked`, `indeterminate`, `disabled` | Native inputs or ARIA switch role |
| `Badge` / `StatusPill` | `status`, `label`, `icon`, `size` | `success`, `warning`, `danger`, `info`, `neutral` | Icon + text (never color-only) |
| `Avatar` | `src`, `name`, `size`, `verifiedBadge` | `xs`..`xl`, initials fallback | `alt` text with user name |
| `Card` | `header`, `footer`, `interactive`, `padding` | `default`, `interactive`, `selected` | Semantic `<section>` or `<article>` |
| `Modal` / `Drawer` | `isOpen`, `onClose`, `title`, `size`, `footer` | `sm`/`md`/`lg`, `right-drawer` | Focus trap, `Escape` close, `role="dialog"`, `aria-modal="true"` |
| `Tabs` | `items`, `activeKey`, `onChange` | `underline`, `pill` | `role="tablist"`, `role="tab"`, `aria-selected` |
| `Breadcrumbs` | `items: { label, href }[]` | Responsive truncation on mobile | `<nav aria-label="Breadcrumb">` |
| `DataTable` | `columns`, `data`, `sort`, `pagination`, `isLoading`, `emptyState`, `onRowClick` | `loading` (skeleton rows), `empty`, `error` | `<th scope="col">`, `aria-sort` |
| `Pagination` | `cursor` / `page`, `hasNext`, `hasPrev`, `onNext`, `onPrev` | `cursor-based` (default) & `page-based` | `aria-label="Pagination"` |
| `Skeleton` | `variant` (`text`, `card`, `table`, `avatar`), `count` | Animated pulse (`motion-reduce:animate-none`) | `aria-hidden="true"` |
| `EmptyState` | `icon`, `title`, `description`, `actionLabel`, `onAction` | Default, filtered-empty | Semantic heading + action button |
| `ErrorBanner` | `problem` (RFC 9457), `onRetry`, `onDismiss` | `inline`, `page-level` | `role="alert"` |
| `ToastContainer` | `toasts[]`, `onDismiss` | `success`, `info`, `warning`, `error` | `aria-live="polite"` |
| `FileUploader` | `accept`, `maxSizeMb`, `onUpload`, `progress`, `existingFile` | `idle`, `dragging`, `uploading`, `uploaded`, `error` | Keyboard-accessible file trigger |
| `DatePicker` / `TimeSlotPicker` | `selectedDate`, `availableSlots[]`, `onSelect` | `available`, `booked`, `selected`, `disabled` | Grid arrow navigation, `aria-pressed` |
| `StatCard` | `label`, `value`, `delta`, `trend`, `icon`, `isLoading` | `positive`, `negative`, `neutral` | Clear label-value pairing |
| `ChartContainer` | `title`, `type` (`line`/`bar`/`donut`), `data`, `isLoading` | `loading`, `empty`, `populated` | Accessible summary / table fallback |

---

## 2. Domain Components (`frontend/src/components/domain/`)

| Component | Used By | Purpose |
| :--- | :--- | :--- |
| `AppShell` | All Authenticated Roles | Role-aware sidebar/navbar, user menu, notification bell, skip-to-content link. |
| `AuthProviderButtons` | Patient, Nurse, Agency | Renders Username/Password, Google OIDC, and Apple OIDC sign-in options based on `/api/v1/auth/providers`. |
| `ProviderCard` | Patient Marketplace, Search, Saved | Displays nurse/agency photo, verified badge, specializations, rating, starting price (INR), and quick Book/Compare actions. |
| `NurseCredentialBadge` | Patient, Nurse, Agency, Admin | Displays INC/State Nursing Council registration status (`VERIFIED`, `PENDING`, `REJECTED`). |
| `ServicePackageCard` | Patient, Nurse, Agency | Displays home-care service name, category, duration, base price, and inclusions. |
| `BookingStatusTimeline` | Patient, Nurse, Agency, Admin | Visualizes the booking state machine (`REQUESTED` -> `ACCEPTED` -> `IN_PROGRESS` -> `COMPLETED` / `CANCELLED` / `REJECTED`). |
| `BookingSummaryCard` | Patient, Nurse, Agency | Compact summary of patient/care-recipient, service, date/time slot, address, and fee breakdown. |
| `AvailabilityCalendarGrid` | Nurse, Patient Booking | Weekly/daily slot grid for configuring or selecting nurse availability. |
| `CareRecipientCard` | Patient Family Members, Booking | Displays family member relationship, age, mobility/care notes, and edit/select actions. |
| `PaymentCheckoutPanel` | Patient Payment | Razorpay test-mode checkout summary, clearly labeled as `TEST MODE` (or simulated fallback if keys absent), with idempotency protection. |
| `ReviewCard` | Patient, Nurse, Admin | Star rating, review text, verified booking tag, and moderation controls (Admin). |
| `VerificationDocumentRow` | Nurse, Agency, Admin | Document type, filename, signed-URL preview trigger (no public RustFS URLs), verification status, and approve/reject actions. |
| `AuditEventDiffViewer` | Admin Audit Detail | Side-by-side or JSON diff of `beforeState` and `afterState`, actor metadata, and hash-chain verification badge. |
| `LogStreamRow` | Admin Operational Logging | Expandable structured log entry with severity badge, timestamp, `correlationId`, service, and masked metadata. |
| `SystemHealthTile` | Admin System Health | Live health status for API, MongoDB, Redis, and RustFS containers. |
