# BACKEND BUILD ORDER — Al Amal Hub (Laravel REST API, no frontend)

You are a senior Laravel engineer executing a **strict build order**. Your job is to build the complete backend described by the project documents, exactly, and prove it works. You are NOT allowed to improvise product features.

---

## 0. SOURCES OF TRUTH (read them fully before writing any code)

1. `docs/SRS_v2.md` — the requirements (FR-001..FR-071, NFR, BR-001..BR-032, AC-001..AC-027, DEC-01..DEC-16, section 11 database).
2. `docs/ERD.mermaid` — the exact database schema (25 tables).
3. This file — implementation decisions (sections 4–9). Where this file gives a decision, it overrides silent areas of the SRS.

Precedence when sources disagree: **ERD column names/types > this file > SRS text**. If you find a contradiction that this file does not already resolve, **STOP and ask the user**. Never guess. Never silently choose.

Do not modify `docs/SRS_v2.md` or `docs/ERD.mermaid`.

---

## 1. NON-NEGOTIABLE RULES

- **R1 No invention.** No extra tables, columns, endpoints, features, notifications/emails, customer portal, recurring bookings, multi-currency, soft-delete columns (`deleted_at`), or frontend code. If it is not in the SRS/ERD/this file, do not build it.
- **R2 Exactly 25 business tables** with the exact column names from the ERD. The only other tables allowed: `migrations` and `personal_access_tokens` (Sanctum). Remove/avoid Laravel's default `users`, `password_reset_tokens`, `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs` tables. Use `SESSION_DRIVER=array`, `CACHE_STORE=file`, `QUEUE_CONNECTION=sync`.
- **R3 Allowed packages only:** `laravel/sanctum` (via `php artisan install:api`), `dedoc/scramble` (API docs), `mpdf/mpdf` (Arabic RTL PDFs). Dev: PHPUnit (Laravel default). For money math use `Brick\Math\BigDecimal` (already a Laravel dependency). Nothing else.
- **R4 No hard deletes, anywhere.** There are NO `DELETE` routes in the API and no code path may delete a business row (BR-024), program sessions included. Deactivate/void/cancel via status or `is_active`. The ONLY physical deletions allowed are: (a) `role_permissions` join rows when a role's permissions are replaced through `PUT roles/{id}/permissions` (audited with old/new values); (b) Sanctum `personal_access_tokens` rows on logout/revoke (framework table, not business data). Never call `delete()`, `forceDelete()` or `truncate` on any other table in application code.
- **R5 Architecture:** thin controllers → FormRequest validation → Service classes (all business logic, inside DB transactions) → API Resources for output. Backed PHP Enums for every status/type with an explicit allowed-transitions map (SRS 7.2).
- **R6 Every route** except `POST /api/v1/auth/login` requires `auth:sanctum` AND a `permission:<code>` middleware (section 6). A test must fail if any route lacks them.
- **R7 Audit log** is mandatory and insert-only (FR-041, BR-026). The `AuditLog` model must throw on update/delete.
- **R8 Money:** `DECIMAL(12,2)`, returned as strings with 2 decimals, computed with BigDecimal. Tax rounding = HALF_UP to 2 decimals (FR-061).
- **R9 Concurrency (NFR-015):** booking confirmation/update locks the space row (`lockForUpdate`) inside a transaction; payments lock the invoice row; number generation locks the `number_sequences` row, all in the same transaction as the document.
- **R10 Language:** API messages in Arabic (`APP_LOCALE=ar`); field names/codes in English. Error envelope in section 8.
- **R11 Evidence, not claims.** Never say a phase is done without running its gate and quoting the real result. Never edit a test just to make it pass; if a test contradicts the SRS, report it.
- **R12 Git:** `git init` at start; commit after each phase with message `phase-N: <summary>`.
- **R13 Do not skip phases or reorder them. Do not continue past a failing gate.**
- **R14 Secrets:** no hard-coded passwords; the initial admin password comes from `.env` (`ADMIN_INITIAL_PASSWORD`).

---

## 2. ENVIRONMENT (Windows + XAMPP; verify, do not assume)

Run and report: `php -v`, `php -m`, `composer -V`, and locate XAMPP's `mysql` client (typically `C:\xampp\mysql\bin\mysql.exe`).

Requirements: PHP **>= 8.2** with extensions `mbstring, openssl, pdo_mysql, fileinfo, gd, zip, ctype, tokenizer, xml`; Composer installed; XAMPP MySQL (actually MariaDB — fine) running on `127.0.0.1:3306`, user `root`, empty password. If any requirement is missing: **STOP** and tell the user exactly how to fix it.

Create two databases (utf8mb4, `utf8mb4_unicode_ci`): `alamal_hub` and `alamal_hub_testing`.

Project constants (defaults; changeable later without code changes):
- `APP_TIMEZONE=Asia/Riyadh`, `APP_LOCALE=ar`, `currency_code` setting = `SAR`.
- Install the latest stable Laravel release that supports the installed PHP; record the versions in README.

---

## 3. PHASES AND GATES

**Phase 0 — Read & verify environment.** Read the three sources. Print a short "understanding summary": the 25 table names, count of FRs, and any contradiction you found. Proceed only if no unresolved contradiction.

**Phase 1 — Scaffold.** Create the Laravel project, `php artisan install:api`, install Scramble and mPDF, configure `.env` / `.env.example` (DB, timezone, locale, drivers per R2, `ADMIN_INITIAL_PASSWORD`), remove default tables/migrations/seeds, `git init`.
GATE: `php artisan about` works; `php artisan migrate:status` connects to MySQL.

**Phase 2 — Migrations.** One migration per table in dependency order, exactly per section 5. FKs `restrictOnDelete`. Add the CHECK constraints of section 5 with raw SQL (supported by MariaDB 10.2+). Write test `SchemaMatchesErdTest` that parses `docs/ERD.mermaid` and compares against `information_schema` (table set, column names, base types, PK, UK, FK targets).
GATE: `php artisan migrate:fresh` succeeds; schema test green; exactly 25 business tables + `migrations` + `personal_access_tokens`.

**Phase 3 — Models, Enums, Seeders.** Eloquent models with relations/casts (set `$timestamps`/`CREATED_AT`/`UPDATED_AT` per section 5 — never add timestamp columns the ERD lacks), Enums, factories (test support only), seeders per section 6. `User` must use `password_hash` as its password column (override `getAuthPassword()`).
GATE: `php artisan migrate:fresh --seed` succeeds; 4 roles, 46 permissions, role grants match section 6, 4 space types, 5 expense categories, settings keys present, admin user exists.

**Phase 4 — Admin core.** Auth (login/logout/me/change-password), lockout, idle timeout, RBAC middleware, audit logger, users, roles/permissions, settings (+logo upload), audit-log listing.
GATE: tests for AC-013, AC-014, AC-026 green.

**Phase 5 — Customers & catalog.** Customers (+duplicate check, profile, statement endpoint skeleton after Phase 7), customer requests, services, packages, contracts (+PDF upload/download).
GATE: tests for AC-001, AC-002 (customer part), AC-005(service part) green.

**Phase 6 — Spaces & bookings.** Space types, spaces, availability, booking lifecycle, exact capacity check (D3).
GATE: tests for AC-005, AC-006, AC-007, AC-019, AC-021 (booking part) green.

**Phase 7 — Billing.** `number_sequences` service, invoices (manual + automatic hooks), payments/refunds, voiding, expenses, categories, PDF (invoice/receipt) with mPDF, customer statement.
GATE: tests for AC-008, AC-009, AC-021 (payment/number part), AC-022, AC-023, AC-024(expenses part) green.

**Phase 8 — Subscriptions.** Lifecycle, activation → generated booking + invoice, suspend/reactivate/cancel/renew, scheduled expiry command `subscriptions:expire` registered daily in the scheduler.
GATE: tests for AC-003, AC-004, AC-020 green.

**Phase 9 — Programs.** Programs, sessions (+generated bookings, cancellation per D1), registrations (capacity/waitlist), attendance.
GATE: tests for AC-011, AC-012, AC-025 green.

**Phase 10 — Reports, dashboard, CSV.** Section 7.9.
GATE: tests for AC-010, AC-015, AC-016, AC-024, AC-027 green.

**Phase 11 — Docs & final verification.** Scramble OpenAPI docs with Bearer auth; `README.md`; `docs/TRACEABILITY.md` (table FR-001..FR-071 → endpoint → test name; no FR may be missing); run full suite.
GATE (final): all of the following, with real output quoted:
1. `php artisan migrate:fresh --seed` OK.
2. `php artisan test` — all green (report the counts).
3. `php artisan route:list --path=api` — every route has `auth:sanctum` + `permission` (except login).
4. `php artisan serve` then `GET /docs/api` and `GET /docs/api.json` return 200 and the JSON is valid OpenAPI.
5. Manual smoke over HTTP (curl or PowerShell `Invoke-RestMethod`): login → create customer → create package/service/space → create & confirm booking → activate subscription → pay invoice → fetch invoice PDF. Quote the status codes.

---

## 4. DECISIONS ALREADY MADE (do not re-open; do not ask)

- **D1 Program session cancellation (sessions are never deleted).** `program_sessions` has `status` (`ACTIVE`|`CANCELLED`, default `ACTIVE`) and `cancel_reason`. `POST /api/v1/program-sessions/{id}/cancel` requires a non-empty `reason`. Refuse with 422 `SESSION_HAS_ATTENDANCE` if any `session_attendance` row exists for the session; refuse with 422 `INVALID_TRANSITION` if it is already `CANCELLED`. Otherwise, in ONE transaction: set the session to `CANCELLED` with `cancel_reason`; if it has a generated booking, set that booking to `CANCELLED` with `cancel_reason` = "إلغاء الجلسة: <reason>" (internal service call, allowed despite BR-030); write an audit entry for the session and one for the booking. A `CANCELLED` session cannot be edited (422 `SESSION_CANCELLED`), cannot receive attendance, and never returns to `ACTIVE`. Cancelling a session never touches registrations or invoices. No endpoint deletes a session.
- **D2 Enums stored as VARCHAR** (not MySQL ENUM), validated by PHP Enums, plus CHECK constraints for the rules in section 5.
- **D3 Exact capacity check (BR-017).** In a transaction: `lockForUpdate` on the space; space must be `ACTIVE`; load CONFIRMED bookings of that space with `start_at < :end AND end_at > :start` excluding the booking being edited. `EXCLUSIVE`: any hit → conflict. `PER_SEAT`: build +seats/−seats events (clipped to the requested window), sort by time with end-events before start-events at equal timestamps, start the running total at the requested seats, conflict if the running total ever exceeds `capacity`. Pending bookings never block.
- **D4 Period helper** `periodEnd(start, unit, n)` (inclusive end date): `DAY` = start + n − 1 days; `WEEK` = start + 7n − 1 days; `MONTH` = `(start − 1 day)->addMonthsNoOverflow(n)` (this gives 31 Jan + 1 month → 28 Feb, as in AC-003). Booking `end_at` for DAILY/WEEKLY/MONTHLY = `periodEnd + 1 day` at 00:00; `start_at` = start date at 00:00.
- **D5 Booking creation.** HOURLY: client sends `start_at`,`end_at`; `units = ceil(hours)`. DAILY/WEEKLY/MONTHLY: client sends `start_date`,`units`. EXCLUSIVE space → `seats = 1`. PER_SEAT → `1 <= seats <= capacity`. `booking_type` ↔ package `duration_unit`: HOURLY↔HOUR, DAILY↔DAY, WEEKLY↔WEEK, MONTHLY↔MONTH. Price (FR-055): active package of the space's service with matching unit and `duration_count = 1`; `price = package.price × units × (seats if PER_SEAT else 1)`; none found → price 0 + warning in the response. Past dates are allowed with a `warnings[]` entry.
- **D6 Generated bookings.** From subscription: `source=SUBSCRIPTION`, status `CONFIRMED`, price 0, `units = package.duration_count`, `booking_type` from package unit (DAY/WEEK/MONTH only), `seats = subscription.seats`, `start_at = start_date 00:00`, `end_at = (end_date + 1 day) 00:00`. From program session with a space: `source=PROGRAM`, `CONFIRMED`, price 0, `booking_type=HOURLY`, `units=1`, `seats = 1` for EXCLUSIVE or `capacity` for PER_SEAT. Both run the D3 check; a conflict aborts the whole operation. They cannot be edited/cancelled directly (BR-030): return 422 `BOOKING_MANAGED_BY_SOURCE`. A session has at most one generated booking row (UNIQUE `program_session_id`): when an `ACTIVE` session is edited (time and/or space), update that same row in place (new space/times, re-run D3, set `CONFIRMED`); if the space is removed set the row `CANCELLED` (reason "إزالة المساحة من الجلسة"); if a space is set again later, reuse the same row (re-run D3, set `CONFIRMED`). Never create a second booking row for the same session.
- **D7 Sequences** (`number_sequences`, key = `<prefix>-<year>`, increment with row lock): invoice `INV-2026-000001`, receipt `RCP-2026-000001`, customer `CUS-000001` (key `CUS`), contract `CON-2026-000001` (only when `contract_number` not supplied). Prefixes `invoice_prefix`/`receipt_prefix` come from settings.
- **D8 Invoice status** is derived from net paid (`paid_amount = Σ PAYMENT − Σ REFUND`): 0 → `ISSUED`; between → `PARTIALLY_PAID`; = total → `PAID`. `VOID` only when `paid_amount = 0` and a reason is given. A REFUND requires `notes` (reason). Erroneous payments are corrected by a REFUND, never deleted.
- **D9 Automatic invoices** (FR-057, BR-032): created in the same transaction by (1) subscription activation if `price_snapshot > 0`; (2) confirming a `MANUAL` booking with price > 0 (reject confirmation with 422 `CUSTOMER_REQUIRED_FOR_PRICED_BOOKING` if no customer); (3) confirming a program registration with `fee_amount > 0`. Item description is Arabic text naming the source and period; quantity 1; `unit_price = line_total = amount`; `tax_rate` from settings; `due_date = issue_date + default_due_days`; `created_by` = acting user; the acting user does NOT need `invoices.create`. No invoice for amount 0. Cancelling a booking/subscription/registration never voids its invoice (BR-031): return a `warnings[]` entry naming the open invoice.
- **D10 Registrations.** `POST` creates `PENDING` (needs program `OPEN`, customer active, unique per program, `fee_amount = program.fee`). `confirm` on `PENDING`: if `capacity` is not null and confirmed count >= capacity → status becomes `WAITLISTED` (HTTP 200); else `CONFIRMED` (+ invoice per D9). `confirm` on `WAITLISTED` when still full → 422 `CAPACITY_FULL`. Waitlist promotion is manual only.
- **D11 Attendance.** Bulk upsert `[{registration_id, attended}]` per session; only `CONFIRMED` registrations of that session's program; the session must be `ACTIVE` (else 422 `SESSION_CANCELLED`); a missing row counts as absent. Attendance rows are only inserted/updated (`attended` true/false), never deleted.
- **D12 Subscriptions.** `POST` creates `PENDING` (`end_date` via D4; `price_snapshot` = package price; if `space_id` given: package unit must be DAY/WEEK/MONTH, package service = space service; contract customer must equal subscription customer). `activate` runs D3 (when a space is set), creates the booking (D6), then the invoice (D9). `suspend` cancels the generated booking; `reactivate` re-runs D3 and creates a new booking; `cancel` needs a reason and cancels the booking. `renew` (source `ACTIVE` or `EXPIRED`) creates a `PENDING` subscription copying customer/package/space/seats/contract with `renewed_from_id`, price = current package price, `start_date` = previous `end_date + 1 day` (or a later explicit date). Changing package = cancel + new subscription. Edits only while `PENDING`.
- **D13 Expiry job.** Command `subscriptions:expire` (daily 00:05, in scheduler): `ACTIVE` with `end_date < today` → `EXPIRED`; idempotent; audit each change. Reports/KPIs use dates directly and never depend on this job.
- **D14 Auth.** Sanctum personal access tokens. 5 consecutive failed logins → `locked_until = now + 15 min` (HTTP 423); success resets the counter and sets `last_login_at`. Deactivated users cannot log in. Unknown usernames are audited with `user_id = NULL`. Idle timeout: reject tokens whose `last_used_at` (or `created_at` if null) is older than `session_timeout_minutes` — implement with `Sanctum::authenticateAccessTokensUsing(...)` (evaluated before Sanctum refreshes `last_used_at`) and prove it with a test. `change-password` needs current password, min 8 chars; admin `reset-password` revokes that user's tokens.
- **D15 Customers.** `INDIVIDUAL` requires `full_name` + `phone`; `COMPANY` requires `company_name` + `contact_person` + `phone`. Duplicate check by phone / id_number / email: never blocks; `store`/`update` responses include `duplicate_warnings`. A deactivated customer cannot get new subscriptions, bookings, registrations or invoices, but payments on existing invoices stay allowed (FR-049).
- **D16 Working days format:** setting `working_days` = comma-separated ISO weekday numbers (1=Mon..7=Sun). Allowed `PUT /settings` keys are exactly those in section 6.3; any other key → 422.
- **D17 Files.** Contract PDF: `application/pdf` only, max 10 MB, stored on the private `local` disk, served only through the authenticated endpoint. Logo: png/jpg, max 2 MB, same disk, path stored in setting `institution_logo`.
- **D18 PDFs** (mPDF): RTL, Arabic, `default_font=dejavusans`, `tempDir=storage/app/mpdf`, shows institution name/logo, number, customer, items, totals, tax. Test: response starts with `%PDF` and the file is non-trivial in size.
- **D19 Revenue by service** (FR-044): distribute each payment (negative for refunds) across the invoice items proportionally to `line_total / invoice.subtotal`; service from the item's source (subscription → package.service; booking → booking.package.service else space.service; registration/manual → "غير مصنف").

---

## 5. SCHEMA SPECIFICATION (types, nullability, defaults — ERD names are exact)

Legend: `v150`=varchar(150), `uint`=unsigned int, `dec`=decimal(12,2), `dt`=datetime, `NN`=not null, `N`=nullable, `UQ`=unique, `FK→t`=foreign key RESTRICT. `ts:both` = `created_at`+`updated_at` as `dt NN DEFAULT CURRENT_TIMESTAMP` (updated_at also `ON UPDATE CURRENT_TIMESTAMP`); `ts:created` = only `created_at`; `ts:none` = no timestamp columns (set `$timestamps=false` / `UPDATED_AT=null` accordingly). All `id` = `bigint unsigned` auto-increment unless stated. Booleans `NN`.

```
users [both]: full_name v150 NN; job_title v100 N; phone v30 N; email v190 NN UQ; username v60 NN UQ; password_hash v255 NN; role_id FK→roles NN; is_active def 1; failed_login_attempts uint def 0; locked_until dt N; last_login_at dt N
roles [none]: name v60 NN UQ; description v255 N; is_system def 0
permissions [none]: code v100 NN UQ; module v60 NN; description v255 N
role_permissions [none]: role_id FK→roles; permission_id FK→permissions; PK(role_id, permission_id)
audit_logs [created]: user_id FK→users N; action v100 NN; entity_type v100 N; entity_id ubigint N; old_values json N; new_values json N; reason v255 N; ip_address v45 N; INDEX(entity_type, entity_id)
system_settings [none]: setting_key v100 PK; setting_value v500 N; description v255 N
number_sequences [none]: seq_key v50 PK; current_value ubigint def 0
customers [both]: customer_code v30 NN UQ; customer_type v20 NN; full_name v150 N; company_name v150 N; id_number v50 N; contact_person v150 N; phone v30 NN; email v190 N; address v255 N; notes text N; is_active def 1; created_by FK→users NN; INDEX(phone)
customer_requests [both]: customer_id FK NN; request_type v20 NN; package_id FK→packages N; details text N; status v20 def 'NEW'; handled_by FK→users N
services [none]: name v150 NN; category v20 NN; description text N; is_active def 1
packages [both]: service_id FK NN; name v150 NN; duration_unit v20 NN; duration_count uint def 1; price dec NN; terms text N; is_active def 1
contracts [created]: contract_number v50 NN UQ; customer_id FK NN; title v200 NN; start_date date NN; end_date date N; terms_text text N; file_path v255 N; status v20 def 'DRAFT'; created_by FK→users NN
subscriptions [both]: customer_id FK NN; package_id FK NN; contract_id FK→contracts N; space_id FK→spaces N; seats uint def 1; start_date date NN; end_date date NN; status v20 def 'PENDING'; price_snapshot dec NN; renewed_from_id FK→subscriptions N; cancel_reason v255 N; created_by FK→users NN; INDEX(customer_id, status, end_date)
space_types [none]: name v100 NN UQ; booking_mode v20 NN; is_active def 1
spaces [created]: code v50 NN UQ; name v150 NN; type_id FK→space_types NN; service_id FK→services N; capacity uint def 1; status v20 def 'ACTIVE'; location v255 N; description text N
bookings [both]: space_id FK NN; customer_id FK→customers N; source v20 NN; subscription_id FK N; program_session_id FK→program_sessions N UQ; package_id FK→packages N; booking_type v20 NN; units uint def 1; start_at dt NN; end_at dt NN; seats uint def 1; status v20 def 'PENDING'; price_snapshot dec def 0; notes text N; cancel_reason v255 N; confirmed_by FK→users N; confirmed_at dt N; created_by FK→users NN; INDEX(space_id, status, start_at, end_at)
programs [both]: title v200 NN; program_type v20 NN; description text N; start_date date NN; end_date date NN; capacity uint N; fee dec def 0; instructor_name v150 N; status v20 def 'DRAFT'; created_by FK→users NN
program_sessions [none]: program_id FK NN; title v200 N; start_at dt NN; end_at dt NN; space_id FK→spaces N; status v20 def 'ACTIVE'; cancel_reason v255 N
program_registrations [none; has registered_at only]: program_id FK NN; customer_id FK NN; status v20 def 'PENDING'; fee_amount dec def 0; registered_at dt NN; created_by FK→users NN; UQ(program_id, customer_id); INDEX(program_id, status)
session_attendance [none]: session_id FK→program_sessions NN; registration_id FK→program_registrations NN; attended def 0; marked_by FK→users NN; marked_at dt NN; UQ(session_id, registration_id)
invoices [created]: invoice_number v30 NN UQ; customer_id FK NN; issue_date date NN; due_date date NN; subtotal dec NN; tax_rate dec(5,2) def 0; tax_amount dec NN; total_amount dec NN; paid_amount dec def 0; status v20 def 'ISSUED'; void_reason v255 N; voided_by FK→users N; voided_at dt N; notes text N; created_by FK→users NN; INDEX(customer_id, status, due_date)
invoice_items [none]: invoice_id FK NN; description v255 NN; quantity dec(10,2) def 1; unit_price dec NN; line_total dec NN; subscription_id FK N; booking_id FK N; registration_id FK→program_registrations N
payments [created]: receipt_number v30 NN UQ; invoice_id FK NN; payment_type v10 NN; amount dec NN; payment_method v20 NN; reference_no v100 N; paid_at dt NN; notes text N; received_by FK→users NN; INDEX(invoice_id)
expense_categories [none]: name v100 NN UQ; is_active def 1
expenses [created]: category_id FK NN; expense_date date NN; amount dec NN; description v255 NN; payment_method v20 N; reference_no v100 N; status v20 def 'ACTIVE'; void_reason v255 N; created_by FK→users NN
```

CHECK constraints (raw SQL):
- `bookings`: `end_at > start_at`; `seats >= 1`; `units >= 1`.
- `subscriptions`: `end_date >= start_date`; `seats >= 1`.
- `programs`: `end_date >= start_date`.
- `program_sessions`: `end_at > start_at`.
- `payments`: `amount > 0`.
- `invoice_items`: `(subscription_id IS NOT NULL) + (booking_id IS NOT NULL) + (registration_id IS NOT NULL) <= 1`.
- `invoices`: `paid_amount >= 0`.
- Every status/type/mode/source/category/unit column (including `program_sessions.status`): `IN (...)` using the enum values of SRS section 7.2.

Application-level constraints: SRS 11.3 (all items) — implement every one.

---

## 6. SEEDS AND PERMISSIONS

### 6.1 Roles (`name`, with Arabic `description`; `is_system=1`)
`SYS_ADMIN` (مدير النظام), `MANAGEMENT` (الإدارة), `OPERATIONS` (التشغيل), `FINANCE` (المالية).

### 6.2 Permission codes (exactly 46) and grants
`ALL` = all four roles. SYS = `SYS_ADMIN`, MGT = `MANAGEMENT`, OPS = `OPERATIONS`, FIN = `FINANCE`. `SYS_ADMIN` receives all 46.

| Permission code | Granted to |
| --- | --- |
| customers.view | ALL |
| customers.create, customers.update | SYS, OPS |
| customers.deactivate | SYS |
| catalog.view | ALL |
| catalog.create, catalog.update | SYS, MGT |
| catalog.deactivate | SYS |
| subscriptions.view | ALL |
| subscriptions.create, subscriptions.update, subscriptions.cancel | SYS, OPS |
| spaces.view | ALL |
| spaces.create, spaces.update | SYS, MGT |
| spaces.deactivate | SYS |
| bookings.view | ALL |
| bookings.create, bookings.update | SYS, OPS |
| bookings.cancel, bookings.confirm | SYS, MGT, OPS |
| invoices.view | ALL |
| invoices.create, invoices.void | SYS, FIN |
| payments.view | SYS, MGT, FIN |
| payments.create, payments.refund | SYS, FIN |
| expenses.view | SYS, MGT, FIN |
| expenses.create, expenses.update, expenses.void | SYS, FIN |
| programs.view | ALL |
| programs.create, programs.update | SYS, MGT, OPS |
| programs.cancel | SYS, OPS |
| reports_operational.view | SYS, MGT, OPS |
| reports_financial.view | SYS, MGT, FIN |
| dashboard.operational | SYS, MGT, OPS |
| dashboard.financial | SYS, MGT, FIN |
| users.view, users.create, users.update, users.deactivate | SYS |
| roles.manage, settings.manage | SYS |
| audit.view | SYS, MGT |

Meaning of actions: `customers/catalog/spaces/programs .update` = edit and status changes; `.deactivate` = disable (`is_active=0`); `subscriptions.create` = create/renew subscriptions and create/edit contracts; `subscriptions.update` = edit/activate/suspend/reactivate; `subscriptions.cancel` = cancel subscription / terminate contract; `bookings.confirm` = confirm and reject; `programs.*` also covers sessions, registrations and attendance; `catalog` covers services and packages; `spaces.*` also covers space types; `expense_categories` follow `expenses.*`; customer requests follow `customers.*`.

### 6.3 Settings keys (exactly these; seeded)
`institution_name` (الأمل هب), `institution_logo` (empty), `currency_code` (SAR), `tax_rate` (0), `invoice_prefix` (INV), `receipt_prefix` (RCP), `default_due_days` (7), `operating_hours_start` (08:00), `operating_hours_end` (17:00), `working_days` (1,2,3,4,5,6,7), `expiry_alert_days` (7), `program_full_alert_percent` (80), `session_timeout_minutes` (30). The hours/working-days values are placeholders editable via `PUT /settings`.

### 6.4 Other seeds
Space types: مكتب خاص `EXCLUSIVE`, مساحة مشتركة `PER_SEAT`, قاعة اجتماعات `EXCLUSIVE`, قاعة تدريب `EXCLUSIVE`. Expense categories: إيجار، كهرباء ومياه، إنترنت، صيانة، أخرى. Admin user: username `admin`, email `admin@alamalhub.local`, role `SYS_ADMIN`, password = `ADMIN_INITIAL_PASSWORD` from `.env`; print a warning to change it.

---

## 7. DOMAIN RULES

Implement every FR (001–071), BR (001–032), NFR and AC in `docs/SRS_v2.md` as written. Pay exact attention to:
- 7.1 State machines: SRS 7.2 transitions, enforced in the Enums; an illegal transition → 422 `INVALID_TRANSITION`.
- 7.2 Booking lifecycle FR-054: reject/cancel require a reason; `confirm` re-runs D3 inside the transaction; editing a CONFIRMED booking re-checks D3; `MANUAL` only is editable/cancellable directly.
- 7.3 Space not `ACTIVE` blocks confirmation and activation (BR-019).
- 7.4 Payments: amount ≤ remaining (BR-022); refund ≤ net paid; update `paid_amount` and status in the same transaction with the invoice row locked.
- 7.5 Invoices are immutable after issue (BR-020); only void fields and status change.
- 7.6 Expenses are voided, never deleted; VOID excluded from all reports.
- 7.7 Audit (FR-041): login success/failure/lock; booking confirm/reject/cancel/update; program session update/cancel; subscription status changes; invoice issue/void; payment/refund; expense create/update/void; customer deactivate/activate; user/role/permission/setting changes. Store `old_values`/`new_values`, `reason`, `ip_address`.
- 7.8 KPI formulas: SRS section 6.2 exactly (revenue, expenses, net, due, overdue and aging buckets 0-30/31-60/60+, collection rate, active/new/renewed/expired subscriptions, occupancy incl. PER_SEAT formula with operating hours and working days, program fill %, attendance %).
- 7.9 Reports (all `GET`, all accept `?format=csv` → UTF-8 **with BOM**, respecting the same filters and permissions): bookings (FR-042), occupancy (FR-043), revenue by period/service/payment method (FR-044, D19), subscriptions (FR-045), expenses by category + monthly summary revenue/expenses/net (FR-067), receivables with aging (FR-068), program participants & attendance (FR-069; `CANCELLED` sessions excluded). Dashboard: KPIs (FR-046/048) and alerts (FR-070): subscriptions expiring within `expiry_alert_days`, overdue invoices, PENDING bookings, programs at/over `program_full_alert_percent`; each widget only for users holding the matching `dashboard.*` permission.

---

## 8. API CONVENTIONS AND ENDPOINT MAP

Base `/api/v1`, JSON, `Authorization: Bearer <token>`. Lists are paginated (`per_page` default 15, max 100) with filters per the SRS (FR-002, FR-020, FR-033, FR-047). Dates `Y-m-d`; datetimes `Y-m-d H:i:s` in the app timezone.

Error envelope: `{"message":"<Arabic>","code":"<MACHINE_CODE>","errors":{...}}`. Codes: 401 unauthenticated, 403 no permission, 404, 422 validation/business rule (`code` present for business rules), 409 `BOOKING_CONFLICT` (+`conflicts[]`) / `SPACE_CONFLICT`, 423 locked account.

```
AUTH      POST auth/login | POST auth/logout | GET auth/me | POST auth/change-password
USERS     GET/POST users | GET/PUT users/{id} | POST users/{id}/deactivate|activate|reset-password
ROLES     GET/POST roles | GET/PUT roles/{id} | PUT roles/{id}/permissions | GET permissions
SETTINGS  GET settings | PUT settings | POST settings/logo
AUDIT     GET audit-logs
CUSTOMERS GET/POST customers | GET/PUT customers/{id} | POST customers/{id}/deactivate|activate
          GET customers/check-duplicates | GET customers/{id}/profile | GET customers/{id}/statement
REQUESTS  GET/POST customer-requests | GET/PUT customer-requests/{id} | POST customer-requests/{id}/status
CATALOG   GET/POST services | GET/PUT services/{id} | POST services/{id}/deactivate|activate
          GET/POST packages | GET/PUT packages/{id} | POST packages/{id}/deactivate|activate
CONTRACTS GET/POST contracts | GET/PUT contracts/{id} | POST contracts/{id}/file | GET contracts/{id}/file | POST contracts/{id}/status
SUBSCR.   GET/POST subscriptions | GET/PUT subscriptions/{id} | POST subscriptions/{id}/activate|suspend|reactivate|cancel|renew
SPACES    GET/POST space-types | GET/PUT space-types/{id}
          GET/POST spaces | GET/PUT spaces/{id} | PUT spaces/{id}/status | GET spaces/availability
BOOKINGS  GET/POST bookings | GET/PUT bookings/{id} | POST bookings/{id}/confirm|reject|cancel | GET bookings/check-availability
PROGRAMS  GET/POST programs | GET/PUT programs/{id} | POST programs/{id}/status
          GET/POST programs/{id}/sessions | PUT program-sessions/{id} | POST program-sessions/{id}/cancel | POST program-sessions/{id}/attendance
          GET/POST programs/{id}/registrations | GET program-registrations/{id} | POST program-registrations/{id}/confirm|cancel
INVOICES  GET/POST invoices (manual) | GET invoices/{id} | POST invoices/{id}/void | GET invoices/{id}/pdf
PAYMENTS  GET payments | POST invoices/{id}/payments (payment_type PAYMENT|REFUND) | GET payments/{id}/receipt-pdf
EXPENSES  GET/POST expenses | GET/PUT expenses/{id} | POST expenses/{id}/void
          GET/POST expense-categories | PUT expense-categories/{id}
REPORTS   GET reports/bookings|occupancy|revenue|subscriptions|expenses|receivables|program-participants
DASHBOARD GET dashboard/kpis | GET dashboard/alerts
```

Permission per route: `GET` → `<module>.view`; create `POST` → `.create`; `PUT` → `.update`; `deactivate/activate` → `.deactivate`; `cancel` → `.cancel`; `confirm/reject` → `bookings.confirm`; `void` → `invoices.void` / `expenses.void`; refund (`payment_type=REFUND`) → `payments.refund`, payment → `payments.create`; reports/dashboard/audit/admin per section 6.2. The `check-duplicates`, `availability`, `check-availability` and `statement` endpoints need the `.view` permission of their module. `PUT roles/{id}/permissions` → `roles.manage`; users/settings → their codes.

---

## 9. TESTS REQUIRED

Feature tests on the dedicated `alamal_hub_testing` MySQL database (`RefreshDatabase`); no SQLite. Required, named after the criteria:

- `SchemaMatchesErdTest`, `RoutesAreProtectedTest` (R6), `NoUnexpectedTablesTest`.
- One or more tests per acceptance criterion AC-001..AC-027 (UI/performance AC-017/AC-018 excluded), including the **exact** AC-019 scenario (capacity 10: 6@08–10, 6@10–12, 4@08–12 accepted, 5@09–11 rejected), AC-003 (31 Jan monthly → 28 Feb in a non-leap year; also leap year → 29 Feb), AC-020, AC-021 (assert that confirm/payment/number generation run in a transaction and issue `FOR UPDATE` — use `DB::listen`), AC-022 (incl. refund back to `ISSUED`), AC-026 (lockout after 5 fails, idle timeout, audit rows).
- Permission tests: for each role, a sample of allowed and forbidden calls matching section 6.2.
- Immutability tests: invoice update blocked; audit log update/delete throws; `NoDeleteRoutesTest` asserts the API route list contains NO `DELETE` method at all; a static test greps `app/` and fails on any `->delete(`, `forceDelete`, `truncate` or `SoftDeletes` outside the two cases allowed in R4.
- Session cancellation tests (D1): cancel with reason → session `CANCELLED` + generated booking `CANCELLED` + 2 audit rows; cancel when attendance exists → 422 `SESSION_HAS_ATTENDANCE` and nothing changed; cancel without reason → 422; cancel twice → 422; edit/attendance on a cancelled session → 422 `SESSION_CANCELLED`; session edit re-syncs the same booking row (never two rows per session, D6).
- PDF tests (D18), CSV tests (UTF-8 BOM), expiry command test (idempotent).

---

## 10. FINAL REPORT (end of Phase 11)

Return exactly:
1. Versions (PHP, Laravel, MariaDB, packages).
2. Real outputs of the five final gates (trimmed but genuine).
3. Counts: tables, routes, permissions, tests passed/failed.
4. How to run: `php artisan serve`, docs URL, login credentials source, how to run the scheduler (`php artisan schedule:work`) and tests.
5. **Deviations**: every place you departed from this order or the SRS (expected: none) and every open question you could not resolve.

Definition of done: all gates green, zero failing tests, `docs/TRACEABILITY.md` covers FR-001..FR-071, no file or feature outside this order.
