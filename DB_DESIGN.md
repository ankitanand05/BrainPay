# BrainPay — Database Design

> PostgreSQL 14+ · TypeORM 0.3 · 8 migrations · 7 tables

---

## Table of Contents

1. [Design Principles](#design-principles)
2. [Entity Relationship Diagram](#entity-relationship-diagram)
3. [Table Designs](#table-designs)
   - [app_configs](#1-app_configs)
   - [payments](#2-payments)
   - [payment_attempts](#3-payment_attempts)
   - [webhook_logs](#4-webhook_logs)
   - [idempotency_keys](#5-idempotency_keys)
   - [outbox_events](#6-outbox_events)
   - [audit_logs](#7-audit_logs)
4. [Index Strategy](#index-strategy)
5. [Migration Sequence](#migration-sequence)
6. [Design Decisions & Trade-offs](#design-decisions--trade-offs)
7. [Known Fixes from Initial Design](#known-fixes-from-initial-design)

---

## Design Principles

| Principle | Implementation |
|-----------|----------------|
| **UUID primary keys** | `gen_random_uuid()` — globally unique, no sequential leak |
| **TIMESTAMPTZ everywhere** | All timestamps include timezone offset — safe across regions |
| **JSONB for flexible data** | `metadata`, `payload`, `gateway_config` — indexed, queryable |
| **Idempotency at every layer** | Unique constraints on `idempotency_key`, `gateway_event_id` |
| **Soft delete via status** | Payments transition through a state machine; nothing is hard deleted |
| **Audit immutability** | `audit_logs` is append-only; no UPDATE or DELETE ever runs on it |
| **Partial indexes** | Where only a subset of rows is ever queried (e.g., pending outbox events) |
| **Referential integrity** | FK constraints with appropriate `ON DELETE` actions |
| **Correlation tracing** | `correlation_id` carried across payments, attempts, webhooks, outbox, audit |

---

## Entity Relationship Diagram

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                              app_configs                                      │
│  id (PK) · app_id (UNIQUE) · gateway_name · gateway_application_id          │
│  gateway_certificate_id · gateway_mode · gateway_config (JSONB)              │
│  is_active · webhook_url · created_at · updated_at                           │
└──────────────────────────────────────────────────────────────────────────────┘
         (logical reference via app_id — no FK for multi-tenant flexibility)
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                               payments                                        │
│  id (PK) · app_id · merchant_id · customer_id · reference_id                │
│  amount (BIGINT) · currency · status (ENUM) · gateway_name                   │
│  gateway_transaction_id · gateway_request_id · payment_url (TEXT)            │
│  idempotency_key (UNIQUE) · metadata (JSONB) · failure_reason                │
│  retry_count · last_retry_at · expires_at · cardholder_name                  │
│  cardholder_email · order_description · created_at · updated_at              │
└──────────────────────────────────────────────────────────────────────────────┘
         │                    │                           │
         │ (1:N)              │ (1:N)                     │ (1:N)
         ▼                    ▼                           ▼
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────────┐
│ payment_attempts │  │  webhook_logs    │  │     audit_logs       │
│ id · payment_id  │  │ id · payment_id  │  │ id · payment_id      │
│ gateway_name     │  │ gateway_name     │  │ event_type           │
│ attempt_type     │  │ gateway_event_id │  │ from_status          │
│ status           │  │ raw_payload      │  │ to_status            │
│ request_payload  │  │ raw_headers      │  │ metadata (JSONB)     │
│ response_payload │  │ processed        │  │ actor                │
│ http_status_code │  │ signature_verified│  │ correlation_id       │
│ error_message    │  │ processing_result│  │ created_at           │
│ duration_ms      │  │ processing_error │  └──────────────────────┘
│ correlation_id   │  │ processing_      │
│ created_at       │  │  attempts        │
└──────────────────┘  │ correlation_id   │
                       │ received_at      │
                       │ processed_at     │
                       └──────────────────┘

┌──────────────────────────────────────────────────────────────────────────────┐
│                            idempotency_keys                                   │
│  id (PK) · key (UNIQUE) · resource_type · resource_id · response_status      │
│  response_body (JSONB) · app_id · created_at · expires_at                    │
└──────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────────┐
│                              outbox_events                                    │
│  id (PK) · aggregate_id · aggregate_type · event_type · payload (JSONB)      │
│  status (ENUM) · retry_count · published_at · next_retry_at                  │
│  dead_lettered_at · last_error · correlation_id · created_at                 │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## Table Designs

### 1. `app_configs`

**Purpose:** Per-tenant gateway configuration. Each client application (`app_id`) has its own iVeri credentials and settings.

```sql
CREATE TABLE app_configs (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id                 VARCHAR(100)  NOT NULL UNIQUE,
  app_name               VARCHAR(255)  NOT NULL,
  gateway_name           VARCHAR(50)   NOT NULL DEFAULT 'iveri',
  gateway_application_id VARCHAR(100),
  gateway_certificate_id VARCHAR(100),
  gateway_mode           VARCHAR(10)   NOT NULL DEFAULT 'Test',
  gateway_config         JSONB,
  is_active              BOOLEAN       NOT NULL DEFAULT true,
  webhook_url            VARCHAR(500),
  created_at             TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
```

| Column | Type | Rationale |
|--------|------|-----------|
| `app_id` | VARCHAR(100) UNIQUE | Human-readable tenant identifier (e.g., `amai`, `eschool`) |
| `gateway_application_id` | VARCHAR(100) | iVeri `ApplicationID` — per-tenant credential |
| `gateway_certificate_id` | VARCHAR(100) | iVeri `CertificateID` — per-tenant credential |
| `gateway_mode` | VARCHAR(10) | `Test` or `Live` — controls which iVeri endpoint is hit |
| `gateway_config` | JSONB | Overflow bag for gateway-specific fields without schema migration |
| `webhook_url` | VARCHAR(500) | The registered callback URL for this tenant |

**Indexes:**
- `UNIQUE (app_id)` — primary lookup key for tenant config

**No FK to `payments`** — `app_id` is a logical tenant key referenced by `payments.app_id` but without a DB FK. This allows seeding payments in tests without creating `app_config` rows, and avoids migration ordering complexity.

---

### 2. `payments`

**Purpose:** Source of truth for every payment intent. One row per payment. Status progresses through a strict state machine.

```sql
CREATE TABLE payments (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id                 VARCHAR(100)  NOT NULL,
  merchant_id            VARCHAR(100)  NOT NULL,
  customer_id            VARCHAR(255),
  reference_id           VARCHAR(255)  NOT NULL,
  amount                 BIGINT        NOT NULL,
  currency               VARCHAR(3)    NOT NULL,
  status                 payment_status_enum NOT NULL DEFAULT 'CREATED',
  gateway_name           VARCHAR(50)   NOT NULL,
  gateway_transaction_id VARCHAR(255),
  gateway_request_id     VARCHAR(255),
  payment_url            TEXT,
  idempotency_key        VARCHAR(500)  NOT NULL,
  metadata               JSONB,
  failure_reason         TEXT,
  retry_count            INT           NOT NULL DEFAULT 0,
  last_retry_at          TIMESTAMPTZ,
  expires_at             TIMESTAMPTZ,
  cardholder_name        VARCHAR(255),
  cardholder_email       VARCHAR(255),
  order_description      VARCHAR(500),
  created_at             TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_payments_idempotency_key UNIQUE (idempotency_key)
);
```

| Column | Type | Rationale |
|--------|------|-----------|
| `amount` | BIGINT | Cents/smallest unit — avoids floating point rounding errors |
| `currency` | VARCHAR(3) | ISO 4217 (ZAR, USD, KES, etc.) |
| `status` | ENUM | State machine enforced at application layer too |
| `payment_url` | TEXT | Hosted payment page URL — `TEXT` not `VARCHAR(500)` because iVeri URLs can exceed 500 chars with query params |
| `idempotency_key` | VARCHAR(500) UNIQUE | Prevents duplicate charges; DB constraint is fallback if Redis is down |
| `gateway_transaction_id` | VARCHAR(255) | iVeri `TransactionIndex` — used for webhook matching |
| `expires_at` | TIMESTAMPTZ | Auto-expiry timestamp; indexed for the expiry job |
| `metadata` | JSONB | Pass-through client data (grade, term, student_id, etc.) |
| `order_description` | VARCHAR(500) | Was VARCHAR(100) — increased to accommodate longer descriptions |
| `retry_count` | INT | How many webhook retries have occurred; not gateway retries |

**Indexes:**

| Index | Type | Used by |
|-------|------|---------|
| `(app_id, status)` | Composite | List payments for a tenant filtered by status |
| `(merchant_id, status)` | Composite | Merchant dashboard queries |
| `(reference_id)` | Single | Webhook processing: find payment by merchant reference |
| `(gateway_transaction_id)` | Single | Dedup / lookup by iVeri TransactionIndex |
| `(idempotency_key)` | UNIQUE | Idempotency enforcement |
| `(status)` | Single | Admin queries by status |
| `(created_at)` | Single | Pagination, time-range reports |
| `(expires_at)` | Single | Expiry job: `WHERE expires_at <= NOW() AND status IN (...)` |
| Partial: active payments | Partial | `WHERE status NOT IN ('SUCCESS','FAILED','REVERSED','EXPIRED')` — monitors |

---

### 3. `payment_attempts`

**Purpose:** Immutable log of every outbound call to the payment gateway. Debugging, alerting, latency tracking.

```sql
CREATE TABLE payment_attempts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id       UUID          NOT NULL,
  gateway_name     VARCHAR(50),
  attempt_type     VARCHAR(100)  NOT NULL,
  status           VARCHAR(50),
  request_payload  JSONB,
  response_payload JSONB,
  http_status_code INT,
  error_message    TEXT,
  duration_ms      INT           NOT NULL DEFAULT 0,
  correlation_id   VARCHAR(100),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT fk_payment_attempts_payment
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE
);
```

| Column | Rationale |
|--------|-----------|
| `gateway_name` | Which gateway this attempt targeted — supports future multi-gateway |
| `attempt_type` | `create_payment_link`, `query_transaction`, `status_check` |
| `request_payload` | Full JSON sent to gateway — JSONB for queryability |
| `response_payload` | Full JSON received — useful for replaying / debugging |
| `duration_ms` | Round-trip latency — for p99 SLO tracking |
| `correlation_id` | Links back to the originating HTTP request |

**ON DELETE CASCADE** — when a payment is deleted (rare / test cleanup), all attempts are removed.

---

### 4. `webhook_logs`

**Purpose:** Every webhook received from iVeri is stored immediately before any business logic runs. Enables replay, deduplication, and full audit trail.

```sql
CREATE TABLE webhook_logs (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id          UUID,
  gateway_name        VARCHAR(100)  NOT NULL,
  gateway_event_id    VARCHAR(255),
  raw_payload         JSONB         NOT NULL,
  raw_headers         JSONB,
  processed           BOOLEAN       NOT NULL DEFAULT false,
  processing_result   VARCHAR(50),
  processing_error    TEXT,
  signature_verified  BOOLEAN       NOT NULL DEFAULT false,
  processing_attempts INT           NOT NULL DEFAULT 0,
  correlation_id      VARCHAR(100),
  received_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  processed_at        TIMESTAMPTZ,

  CONSTRAINT uq_webhook_logs_event_id UNIQUE (gateway_event_id),
  CONSTRAINT fk_webhook_logs_payment
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL
);
```

| Column | Rationale |
|--------|-----------|
| `gateway_event_id` | iVeri `RequestID` — UNIQUE (nullable) for deduplication. PostgreSQL treats each NULL as distinct, so multiple NULLs are allowed while still enforcing uniqueness for non-NULL values |
| `raw_payload` | Complete webhook body — enables replay without re-calling gateway |
| `raw_headers` | HTTP headers received — for signature re-verification |
| `processed` | Whether business logic completed successfully |
| `processing_attempts` | Retry counter for the webhook worker |
| `correlation_id` | Links to the original HTTP request that received this webhook |

**ON DELETE SET NULL** — if a payment is deleted, webhook_log rows are preserved for audit purposes with `payment_id = NULL`.

**Partial index** on `WHERE processed = false` — the reprocessing/monitoring query never touches the (majority) processed rows.

---

### 5. `idempotency_keys`

**Purpose:** Persistent store of idempotency responses. Redis is the primary (fast) cache; this table is the durable fallback that survives Redis restarts.

```sql
CREATE TABLE idempotency_keys (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key             VARCHAR(500)  NOT NULL,
  resource_type   VARCHAR(100)  NOT NULL,
  resource_id     VARCHAR(100),
  response_status INT           NOT NULL,
  response_body   JSONB         NOT NULL,
  app_id          VARCHAR(100)  NOT NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ   NOT NULL,

  CONSTRAINT uq_idempotency_keys_key UNIQUE (key)
);
```

| Column | Rationale |
|--------|-----------|
| `key` | The client-supplied idempotency key (UNIQUE constraint) |
| `resource_type` | What this key covers (e.g., `payment`) — for multi-resource support |
| `resource_id` | The created resource's ID (e.g., payment UUID) |
| `response_status` | HTTP status code to replay |
| `response_body` | Full response body to replay — JSONB for queryability |
| `expires_at` | When this record can be purged; indexed for cleanup job |

**Indexes:**
- `UNIQUE (key)` — primary lookup
- `(app_id)` — per-tenant queries and cleanup
- `(expires_at)` — cleanup job: `DELETE WHERE expires_at < NOW()`

---

### 6. `outbox_events`

**Purpose:** Transactional outbox pattern backbone. Events are written atomically with payment state changes, then published to RabbitMQ by the outbox worker.

```sql
CREATE TABLE outbox_events (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_id     VARCHAR(100)  NOT NULL,
  aggregate_type   VARCHAR(100)  NOT NULL,
  event_type       VARCHAR(100)  NOT NULL,
  payload          JSONB         NOT NULL,
  status           outbox_status_enum NOT NULL DEFAULT 'PENDING',
  retry_count      INT           NOT NULL DEFAULT 0,
  published_at     TIMESTAMPTZ,
  next_retry_at    TIMESTAMPTZ,
  dead_lettered_at TIMESTAMPTZ,
  last_error       TEXT,
  correlation_id   VARCHAR(100),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
```

| Column | Rationale |
|--------|-----------|
| `aggregate_id` | Payment UUID (stored as VARCHAR — no FK for flexibility across aggregate types) |
| `aggregate_type` | `payment` today; `refund`, `reversal` in future |
| `event_type` | RabbitMQ routing key: `payment.created`, `payment.success`, etc. |
| `payload` | Full event data published to consumers |
| `status` | `PENDING → PUBLISHED` or `PENDING → FAILED → DEAD_LETTERED` |
| `next_retry_at` | Exponential backoff timestamp — poller skips rows where this is in the future |
| `dead_lettered_at` | When the event gave up; timestamp for alerting |
| `correlation_id` | Propagated to consumers for end-to-end tracing |

**No FK on `aggregate_id`** — the outbox pattern is designed to work across aggregate types. An FK would lock the outbox to a single aggregate table and complicate future extensions.

**Indexes:**

| Index | Type | Used by |
|-------|------|---------|
| `(aggregate_id)` | Single | Lookup all events for a payment |
| `(event_type)` | Single | Filter events by type for monitoring |
| `(created_at)` | Single | Ordering guarantee: events published in creation order |
| Partial: `(status, next_retry_at) WHERE status IN ('PENDING','FAILED')` | Composite partial | **Critical**: the outbox poller only ever scans this subset |

The partial composite index is the most important optimization here. The outbox table will accumulate millions of `PUBLISHED` rows over time. The poller query (`WHERE status IN ('PENDING','FAILED') AND (next_retry_at IS NULL OR next_retry_at <= NOW())`) touches only the partial index, not the full table.

---

### 7. `audit_logs`

**Purpose:** Immutable append-only record of every payment state transition and significant event. Used for compliance, debugging, and customer support.

```sql
CREATE TABLE audit_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id     UUID,
  event_type     VARCHAR(100)  NOT NULL,
  from_status    VARCHAR(50),
  to_status      VARCHAR(50),
  metadata       JSONB,
  actor          VARCHAR(100),
  correlation_id VARCHAR(100),
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT fk_audit_logs_payment
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL
);
```

| Column | Rationale |
|--------|-----------|
| `payment_id` | **UUID** (fixed from initial VARCHAR(100) design — see Known Fixes) |
| `event_type` | Human-readable event name (e.g., `status_changed`, `webhook_received`) |
| `from_status` / `to_status` | State before and after transition |
| `metadata` | Arbitrary context (webhookLogId, gatewayEventId, etc.) |
| `actor` | `system`, `webhook_worker`, `api` — who triggered this |
| `correlation_id` | Ties audit entry to the originating request |

**No `updated_at`** — audit rows are never updated. Adding an `updated_at` column would imply mutability.

**ON DELETE SET NULL** — audit logs survive payment deletion (records of events that happened remain even if the payment row is cleaned up).

**Indexes:**

| Index | Used by |
|-------|---------|
| `(payment_id)` | Load all audit entries for a specific payment |
| `(event_type)` | Filter events by type across all payments |
| `(correlation_id)` | Trace all events from a single HTTP request |
| `(created_at)` | Time-range audit queries (compliance) |

---

## Index Strategy

### Summary Table

| Table | Index | Type | Reason |
|-------|-------|------|--------|
| `app_configs` | `(app_id)` | UNIQUE | Tenant config lookup |
| `payments` | `(app_id, status)` | Composite | Tenant payment list |
| `payments` | `(merchant_id, status)` | Composite | Merchant dashboard |
| `payments` | `(reference_id)` | Single | Webhook → payment join |
| `payments` | `(gateway_transaction_id)` | Single | iVeri dedup lookup |
| `payments` | `(idempotency_key)` | UNIQUE | Duplicate request prevention |
| `payments` | `(status)` | Single | Admin queries |
| `payments` | `(created_at)` | Single | Pagination |
| `payments` | `(expires_at)` | Single | Expiry job |
| `payments` | Partial: active only | Partial | Active payment monitors |
| `payment_attempts` | `(payment_id)` | Single | Load attempts for a payment |
| `payment_attempts` | `(correlation_id)` | Single | Trace a gateway call |
| `webhook_logs` | `(payment_id)` | Single | Load webhooks for a payment |
| `webhook_logs` | `(gateway_name)` | Single | Filter by gateway |
| `webhook_logs` | `(gateway_event_id)` | UNIQUE | Dedup check |
| `webhook_logs` | Partial: unprocessed | Partial | Retry/monitoring queries |
| `idempotency_keys` | `(key)` | UNIQUE | Primary lookup |
| `idempotency_keys` | `(app_id)` | Single | Per-tenant management |
| `idempotency_keys` | `(expires_at)` | Single | Cleanup job |
| `outbox_events` | `(aggregate_id)` | Single | Events for a payment |
| `outbox_events` | `(event_type)` | Single | Filter by event type |
| `outbox_events` | `(created_at)` | Single | Publication order |
| `outbox_events` | Partial: `(status, next_retry_at)` WHERE pending/failed | Composite partial | **Outbox poller — critical** |
| `audit_logs` | `(payment_id)` | Single | Payment history |
| `audit_logs` | `(event_type)` | Single | Event type filter |
| `audit_logs` | `(correlation_id)` | Single | Request trace |
| `audit_logs` | `(created_at)` | Single | Time-range compliance queries |

### Partial Index Rationale

Partial indexes are used in three places:

1. **`outbox_events` pending/failed** — The table will be 99%+ `PUBLISHED` rows in a healthy system. The poller query only needs the tiny PENDING/FAILED subset. A partial index cuts index size by ~100x and keeps the poller fast regardless of table size.

2. **`webhook_logs` unprocessed** — Similar: most webhooks are processed within seconds. Monitoring queries (find stuck webhooks) only need `WHERE processed = false`.

3. **`payments` active** — Dashboards and monitors showing "in-flight" payments only need non-terminal rows. Terminal payments (SUCCESS, FAILED, etc.) can be large historical data not needed for operational queries.

---

## Migration Sequence

Migrations run in timestamp order. Each migration is self-contained with `up()` and `down()`.

```
1714100000000-CreateEnums.ts          → payment_status_enum, outbox_status_enum
1714200000000-CreateAppConfigs.ts     → app_configs table
1714300000000-CreatePayments.ts       → payments table (depends on enum)
1714400000000-CreatePaymentAttempts.ts → payment_attempts (FK → payments)
1714500000000-CreateWebhookLogs.ts    → webhook_logs (FK → payments)
1714600000000-CreateIdempotencyKeys.ts → idempotency_keys (standalone)
1714700000000-CreateOutboxEvents.ts   → outbox_events (standalone)
1714800000000-CreateAuditLogs.ts      → audit_logs (FK → payments)
```

**Dependency graph:**
```
CreateEnums ──────────────────────────────────────────────┐
                                                           ▼
CreateAppConfigs ──────────────────────────────────────── (none)
CreatePayments (needs enum) ────────────────────────────── (needs CreateEnums)
CreatePaymentAttempts (needs payments) ─────────────────── (needs CreatePayments)
CreateWebhookLogs (needs payments) ─────────────────────── (needs CreatePayments)
CreateIdempotencyKeys ─────────────────────────────────── (none)
CreateOutboxEvents (needs enum) ───────────────────────── (needs CreateEnums)
CreateAuditLogs (needs payments) ──────────────────────── (needs CreatePayments)
```

Run with:
```bash
npm run migration:run
```

Revert (runs in reverse order):
```bash
npm run migration:revert
```

---

## Design Decisions & Trade-offs

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| **UUID PKs everywhere** | No sequential leak, works in distributed systems, no coordination needed | Slightly larger index than BIGSERIAL; random UUIDs can cause B-tree fragmentation (mitigated with UUIDv7 in future) |
| **BIGINT for amount** | Exact integer arithmetic in smallest currency unit (cents) | Client must convert: 50000 = ZAR 500.00 |
| **TEXT for `payment_url`** | iVeri hosted URLs with embedded parameters can exceed 500 chars | Slightly larger storage than VARCHAR — acceptable for a single non-indexed column |
| **JSONB for metadata/payload** | Schema-free extension without migrations; indexable with GIN | Slower writes than plain columns; no column-level NOT NULL enforcement |
| **VARCHAR for `aggregate_id` in outbox_events** | Outbox is generic — can serve multiple aggregate types in future (refunds, reversals) | No referential integrity; orphan events possible if payment is deleted |
| **SET NULL on webhook/audit FK** | Audit trail survives payment cleanup | Rows remain with `payment_id = NULL`; queries must handle NULLs |
| **Partial index on outbox_events** | Poller query is 100% on this index path regardless of table size | Index maintenance cost on writes; negligible since PENDING rows are few |
| **No FK from `payments` to `app_configs`** | Allows test data without full tenant setup; avoids circular migration dependencies | No DB-level enforcement that `payments.app_id` exists in `app_configs` |
| **No soft-delete on payments** | Status field is the source of truth; FAILED/EXPIRED are terminal states | Recovery from accidental state transitions requires audit log investigation |

---

## Known Fixes from Initial Design

The following bugs existed in the original monolithic migration and have been corrected in these split migrations:

### 1. Critical: `audit_logs.payment_id` Type Mismatch (FK would fail at run time)

**Original:**
```sql
"payment_id" VARCHAR(100)
CONSTRAINT fk_audit_logs_payment FOREIGN KEY (payment_id) REFERENCES payments(id)
```

**Problem:** `payments.id` is `UUID`. PostgreSQL does not allow implicit casting from `VARCHAR` to `UUID` for FK constraints. Running this migration would produce:

```
ERROR: foreign key constraint "fk_audit_logs_payment" cannot be implemented
DETAIL: Key columns "payment_id" and "id" are of incompatible types: character varying and uuid.
```

**Fixed:**
```sql
"payment_id" UUID
CONSTRAINT fk_audit_logs_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL
```

### 2. `payment_url` Too Short

**Original:** `VARCHAR(500)` — iVeri `TransactionUrl` with embedded session tokens can exceed 500 characters.

**Fixed:** `TEXT` (unlimited length, same storage for short strings).

### 3. `order_description` Too Short

**Original:** `VARCHAR(100)` — insufficient for payment descriptions like "Grade 10 School Fees Term 2 April 2024 — ABC Secondary School".

**Fixed:** `VARCHAR(500)`.

### 4. Missing `correlation_id` on Audit-Adjacent Tables

`payment_attempts`, `webhook_logs`, and `outbox_events` lacked `correlation_id`. Without it, correlating a gateway call back to the original API request required joining through `payments`, which is fragile.

**Fixed:** Added `correlation_id VARCHAR(100)` to all three tables.

### 5. Missing Performance Indexes

The following indexes were absent and have been added:

- `payments(expires_at)` — required by the payment expiry cron job
- `idempotency_keys(app_id)` — per-tenant idempotency cleanup
- `idempotency_keys(expires_at)` — cleanup job efficiency
- `outbox_events(event_type)` — monitoring/filtering
- `outbox_events(created_at)` — publication ordering
- Partial index on `outbox_events WHERE status IN ('PENDING','FAILED')` — outbox poller critical path
- Partial index on `webhook_logs WHERE processed = false` — stuck webhook detection
- `audit_logs(event_type)`, `audit_logs(correlation_id)`, `audit_logs(created_at)` — compliance queries

### 6. Entity / Migration Mismatch on `audit_logs`

`AuditLogEntity` had both `@ManyToOne payment: PaymentEntity` (which TypeORM would generate as `paymentId UUID` column) AND an explicit `@Column payment_id: string` (VARCHAR 100). This would have caused TypeORM to attempt creating two columns (`paymentId` and `payment_id`) while the migration only created one (`payment_id`), resulting in a schema drift error.

**Fixed:** Removed the unused `@ManyToOne` relation from `AuditLogEntity` and changed the explicit `payment_id` column to `uuid` type. The `@OneToMany audit_logs` relation was also removed from `PaymentEntity` since audit logs are write-only in the application code.
