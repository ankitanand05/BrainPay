# BrainPay Collection Service

> Enterprise-grade payment collection platform built with NestJS, PostgreSQL, Redis, and RabbitMQ — integrated with the iVeri Payment Gateway.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
  - [High-Level Design](#high-level-design)
  - [Module Structure](#module-structure)
  - [Full Folder Tree](#full-folder-tree)
- [Core Business Flow](#core-business-flow)
  - [Payment Creation Flow](#1-payment-creation-flow-synchronous)
  - [Webhook Ingestion Flow](#2-webhook-ingestion-flow-asynchronous)
  - [Async Worker Flow](#3-async-worker-flow)
  - [Outbox Publishing Flow](#4-outbox-publishing-flow)
  - [Retry and DLQ Flow](#5-retry-and-dlq-flow)
- [iVeri Gateway Integration](#iveri-gateway-integration)
  - [How iVeri Works](#how-iveri-works)
  - [RequestForDebit — Payment Links](#requestfordebit--payment-links)
  - [OOB Webhook Notifications](#oob-out-of-band-webhook-notifications)
  - [Authentication Modes](#authentication-modes)
  - [Transaction Status Codes](#transaction-status-codes)
- [Data Model](#data-model)
  - [Entity Descriptions](#entity-descriptions)
  - [Payment State Machine](#payment-state-machine)
- [API Reference](#api-reference)
  - [Authentication](#authentication)
  - [Endpoints](#endpoints)
  - [Request / Response Examples](#request--response-examples)
- [Infrastructure](#infrastructure)
  - [PostgreSQL](#postgresql)
  - [Redis](#redis)
  - [RabbitMQ](#rabbitmq)
- [Configuration](#configuration)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Running Locally](#running-locally)
  - [Running with Docker](#running-with-docker)
  - [Running Migrations](#running-migrations)
- [Testing](#testing)
- [Engineering Principles](#engineering-principles)
  - [Idempotency](#idempotency)
  - [Transactional Outbox Pattern](#transactional-outbox-pattern)
  - [Distributed Locking](#distributed-locking)
  - [State Machine Enforcement](#state-machine-enforcement)
  - [Concurrency Safety](#concurrency-safety)
- [Observability](#observability)
- [Security](#security)
- [Extending the Service](#extending-the-service)
  - [Adding a New Gateway](#adding-a-new-gateway)
  - [Adding a New Downstream Consumer](#adding-a-new-downstream-consumer)
- [Project Decisions & Trade-offs](#project-decisions--trade-offs)

---

## Overview

BrainPay is a **multi-tenant payment collection service**. It serves as the single integration point between client applications (AMAI, e-school, etc.) and the external payment gateway (iVeri).

**What this service does:**

- Accepts payment creation requests from client apps via a secure REST API
- Creates a payment intent, generates a hosted payment URL via iVeri, and returns it to the client
- Receives payment outcome notifications (webhooks) from iVeri
- Processes those notifications asynchronously — updates payment status, emits domain events
- Publishes reliable events to downstream services via a transactional outbox pattern
- Handles duplicates, retries, partial failures, and worker crashes safely

**What this service does NOT do:**

- No settlement or payout logic
- No card data handling — iVeri handles all PCI-sensitive operations
- No frontend / UI

---

## Architecture

### High-Level Design

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT APPLICATIONS                          │
│                    (AMAI, e-school, etc.)                           │
└─────────────────────────┬───────────────────────────────────────────┘
                          │  POST /v1/payments
                          │  (x-api-key header)
                          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                   BRAINPAY COLLECTION SERVICE                       │
│                                                                     │
│  ┌──────────────┐   ┌───────────────┐   ┌──────────────────────┐   │
│  │  API Layer   │   │  Idempotency  │   │   Gateway Module     │   │
│  │ (Controller) │──▶│   Check +     │──▶│  (iVeri Adapter)     │   │
│  │              │   │    Lock       │   │  RequestForDebit     │   │
│  └──────────────┘   └───────────────┘   └──────────────────────┘   │
│         │                                         │                 │
│         │ DB Transaction                          │ HTTPS           │
│         ▼                                         ▼                 │
│  ┌──────────────────────────────────┐   ┌──────────────────────┐   │
│  │         PostgreSQL               │   │   iVeri Gateway      │   │
│  │  payments + outbox_events        │   │  (Nedbank acquirer)  │   │
│  │  (written atomically)            │   └──────────────────────┘   │
│  └──────────────────────────────────┘            │                  │
│                                                   │ OOB Notification│
│                                                   ▼                  │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                  WEBHOOK ENDPOINT                            │   │
│  │          POST /v1/webhooks/iveri                             │   │
│  │  Verify Signature → Dedup Check → Persist → Enqueue         │   │
│  └─────────────────────────┬────────────────────────────────────┘   │
│                            │                                         │
│                            ▼                                         │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                     RabbitMQ                                │    │
│  │   brainpay.webhooks ──(DLX)──▶ brainpay.webhooks.dlq       │    │
│  │   brainpay.recheck                                          │    │
│  │   brainpay.events (topic exchange)                          │    │
│  └───────────────┬─────────────────────────────────────────────┘    │
│                  │                                                   │
│                  ▼                                                   │
│  ┌───────────────────────────────────┐                              │
│  │         WEBHOOK WORKER            │                              │
│  │  Redis Lock → Fetch Payment →     │                              │
│  │  State Transition → Update DB →   │                              │
│  │  Write Outbox Event               │                              │
│  └───────────────────────────────────┘                              │
│                  │                                                   │
│                  ▼                                                   │
│  ┌───────────────────────────────────┐                              │
│  │         OUTBOX WORKER             │                              │
│  │  Poll every 5s → Read PENDING →   │                              │
│  │  Publish to brainpay.events →     │                              │
│  │  Mark PUBLISHED                   │                              │
│  └───────────────────────────────────┘                              │
└─────────────────────────────────────────────────────────────────────┘
                          │
                          ▼  brainpay.events topic exchange
               ┌──────────┴────────────┐
               ▼                       ▼
      Ledger Service          Notification Service
      (future)                (future)
```

### Module Structure

The codebase is organized as a **modular monolith** — each module has clear domain boundaries and can be extracted into a standalone microservice without rewriting business logic.

| Module | Responsibility |
|--------|---------------|
| `AppConfigModule` | Environment validation (Joi), typed config access |
| `DatabaseModule` | TypeORM connection, entity registration |
| `RedisModule` | ioredis client, distributed locks, JSON cache |
| `RabbitMQModule` | amqplib channel, queue topology, pub/sub |
| `AuthModule` | API key validation guard |
| `PaymentsModule` | Payment CRUD, state machine, outbox writes |
| `GatewayModule` | `IPaymentGateway` interface + iVeri adapter |
| `IdempotencyModule` | Redis lock + DB upsert idempotency |
| `WebhooksModule` | Gateway OOB notification ingestion |
| `QueueModule` | Webhook producer, consumer, retry, DLQ |
| `OutboxModule` | Transactional outbox poller and publisher |
| `AuditModule` | Append-only audit trail |
| `NotificationsModule` | Domain event publisher to RabbitMQ exchange |
| `HealthModule` | Kubernetes-compatible health probes |

### Full Folder Tree

```
brainpay-collection-service/
│
├── src/
│   ├── main.ts                          # Bootstrap: Swagger, validation pipe, CORS
│   ├── app.module.ts                    # Root module wiring all modules
│   │
│   ├── config/
│   │   ├── config.module.ts             # Registers NestJS ConfigModule globally
│   │   ├── config.service.ts            # Typed config wrapper with get/getOrThrow
│   │   └── config.schema.ts             # Joi validation schema for all env vars
│   │
│   ├── common/
│   │   ├── decorators/
│   │   │   └── api-key.decorator.ts     # @RequireApiKey() combined decorator
│   │   ├── exceptions/
│   │   │   ├── payment.exception.ts     # PaymentNotFoundException, GatewayException, etc.
│   │   │   └── idempotency.exception.ts # IdempotencyConflictException
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts # Global error response normalizer
│   │   ├── interceptors/
│   │   │   └── correlation-id.interceptor.ts # X-Correlation-ID header propagation
│   │   └── types/
│   │       └── pagination.type.ts       # PaginatedResult<T> interface
│   │
│   ├── database/
│   │   ├── database.module.ts           # TypeORM async factory setup
│   │   ├── data-source.ts               # CLI-compatible DataSource for migrations
│   │   ├── migrations/
│   │   │   └── 1714000000000-InitialSchema.ts  # Full initial schema (all 7 tables)
│   │   └── entities/
│   │       ├── payment.entity.ts        # Core payments table with all fields + indexes
│   │       ├── payment-attempt.entity.ts # Gateway request/response log per attempt
│   │       ├── webhook-log.entity.ts    # Raw webhook storage + processing state
│   │       ├── idempotency-key.entity.ts # DB-backed idempotency storage
│   │       ├── outbox-event.entity.ts   # Transactional outbox (PENDING→PUBLISHED→DLQ)
│   │       ├── audit-log.entity.ts      # Append-only status change audit trail
│   │       └── app-config.entity.ts     # Per-tenant gateway configuration
│   │
│   ├── infrastructure/
│   │   ├── redis/
│   │   │   ├── redis.module.ts          # Global Redis module
│   │   │   └── redis.service.ts         # get/set/lock/JSON/ping helpers
│   │   └── rabbitmq/
│   │       ├── rabbitmq.module.ts       # Global RabbitMQ module
│   │       └── rabbitmq.service.ts      # Connection, topology, publish, consume
│   │
│   └── modules/
│       ├── auth/
│       │   ├── auth.module.ts
│       │   └── guards/api-key.guard.ts  # Validates x-api-key against VALID_API_KEYS
│       │
│       ├── payments/
│       │   ├── payments.module.ts
│       │   ├── payments.controller.ts   # POST /payments, GET /payments/:id, GET /payments/reference/:ref
│       │   ├── payments.service.ts      # createPayment, findById, updateStatus
│       │   ├── dto/
│       │   │   ├── create-payment.dto.ts    # Full validation with class-validator
│       │   │   └── payment-response.dto.ts
│       │   ├── enums/
│       │   │   ├── payment-status.enum.ts   # PaymentStatus + ALLOWED_TRANSITIONS map
│       │   │   └── payment-event.enum.ts    # PaymentEventType (outbox routing keys)
│       │   ├── state-machine/
│       │   │   └── payment.state-machine.ts # canTransition, assertTransition, resolveFromGatewayStatus
│       │   └── tests/
│       │       ├── payment.state-machine.spec.ts
│       │       └── payments.service.spec.ts
│       │
│       ├── gateway/
│       │   ├── gateway.module.ts
│       │   ├── gateway.factory.ts       # Maps gateway name → IPaymentGateway adapter
│       │   ├── interfaces/
│       │   │   └── payment-gateway.interface.ts  # IPaymentGateway contract
│       │   └── adapters/iveri/
│       │       ├── iveri.adapter.ts     # Full iVeri REST integration (RequestForDebit + OOB parse)
│       │       ├── iveri.types.ts       # Request/response TypeScript types for iVeri API
│       │       └── iveri.adapter.spec.ts
│       │
│       ├── idempotency/
│       │   ├── idempotency.module.ts
│       │   └── idempotency.service.ts   # Redis lock + DB upsert + cache warm-up
│       │
│       ├── webhooks/
│       │   ├── webhooks.module.ts
│       │   ├── webhooks.controller.ts   # POST /webhooks/:gateway
│       │   ├── webhooks.service.ts      # Signature verify → dedup → persist → enqueue
│       │   └── tests/
│       │       └── webhooks.service.spec.ts
│       │
│       ├── queue/
│       │   ├── queue.module.ts
│       │   ├── producers/
│       │   │   └── webhook.producer.ts  # enqueueWebhook, enqueueRecheck
│       │   └── consumers/
│       │       └── webhook.consumer.ts  # Redis lock → parse → state transition → retry/DLQ
│       │
│       ├── outbox/
│       │   ├── outbox.module.ts
│       │   ├── outbox.service.ts        # Batch poll PENDING events, publish, backoff on failure
│       │   └── outbox.worker.ts         # setInterval poller (5s), single-instance guard
│       │
│       ├── audit/
│       │   ├── audit.module.ts
│       │   └── audit.service.ts         # log() — never throws, accepts optional EntityManager
│       │
│       ├── notifications/
│       │   ├── notifications.module.ts
│       │   └── event-publisher.service.ts  # publish() to topic exchange
│       │
│       └── health/
│           ├── health.module.ts
│           └── health.controller.ts     # /health, /health/ready, /health/live
│
├── test/
│   ├── payment.e2e-spec.ts              # E2E test structure (requires running infra)
│   └── jest-e2e.json                   # E2E jest config
│
├── .env.example                         # All environment variables documented
├── Dockerfile                           # Multi-stage production build
├── docker-compose.yml                   # Local dev: Postgres + Redis + RabbitMQ + App
├── nest-cli.json
├── package.json
├── tsconfig.json
└── tsconfig.test.json
```

---

## Core Business Flow

### 1. Payment Creation Flow (Synchronous)

```
Client App
    │
    │  POST /v1/payments
    │  { app_id, merchant_id, reference_id, amount, currency,
    │    idempotency_key, cardholder_name, cardholder_email, ... }
    │
    ▼
API Layer (PaymentsController)
    │
    ├── Check idempotency cache (Redis → DB)
    │     If found: return cached response immediately
    │
    ├── Acquire Redis lock on idempotency_key
    │     If already locked: throw 409 IdempotencyConflict
    │
    └── BEGIN TRANSACTION
          │
          ├── Create payment record (status = CREATED)
          │
          ├── Call iVeri RequestForDebit (generate hosted payment URL)
          │
          ├── Update payment with gateway_transaction_id + payment_url
          │
          ├── Create outbox_event (event_type = payment.created, status = PENDING)
          │
          COMMIT TRANSACTION
          │
          ├── Store idempotency response in Redis + DB
          │
          └── Return { id, status: CREATED, payment_url, ... }
```

**Key guarantee:** Payment record and outbox event are committed atomically. If anything fails before commit, the entire transaction rolls back.

---

### 2. Webhook Ingestion Flow (Asynchronous)

```
iVeri Gateway
    │
    │  POST /v1/webhooks/iveri
    │  { message: "<base64-encoded VXML>" }
    │
    ▼
WebhooksController
    │
    ├── Verify HMAC-SHA256 signature (or skip if legacy auth)
    │
    ├── Parse OOB payload → extract gateway_event_id
    │
    ├── Check duplicate: SELECT from webhook_logs WHERE gateway_event_id = ?
    │     If found: return { received: true } — idempotent
    │
    ├── INSERT into webhook_logs (raw_payload, signature_verified, processed = false)
    │
    └── Publish to RabbitMQ: brainpay.webhooks queue
          { webhookLogId, gatewayName, rawPayload, correlationId }
    
    Return 200 { received: true, logId }
```

**Design note:** No business logic in the webhook controller. It just persists and enqueues. This keeps the HTTP response sub-100ms and ensures the gateway gets a fast ACK.

---

### 3. Async Worker Flow

```
RabbitMQ → WebhookConsumer
    │
    ├── Acquire Redis distributed lock on webhookLogId
    │     If locked: ACK message (concurrent processing — skip)
    │
    ├── Fetch webhook_log from DB
    │     If processed = true: ACK (already done)
    │
    ├── Parse VXML → extract status, merchantReference, transactionIndex
    │
    ├── Find payment WHERE reference_id = merchantReference
    │
    ├── Check if payment is in terminal state
    │     If terminal: mark webhook processed, ACK
    │
    ├── Map gateway status → PaymentStatus via state machine
    │   ├── "0" / "success"  → SUCCESS
    │   ├── "-1" / "failed"  → FAILED
    │   ├── "1" / "pending"  → PENDING
    │   └── unknown           → UNKNOWN → schedule recheck
    │
    ├── BEGIN TRANSACTION
    │     ├── UPDATE payment SET status = newStatus
    │     └── INSERT outbox_event (payment.success / payment.failed / ...)
    │   COMMIT
    │
    ├── Mark webhook_log.processed = true
    │
    └── ACK message

    ON ERROR:
    ├── attempt < maxRetries (3): re-enqueue with delay (5s/15s/60s), ACK original
    └── attempt >= maxRetries: mark webhook failed, NACK → DLQ via DLX
```

---

### 4. Outbox Publishing Flow

```
OutboxWorker (setInterval every 5s)
    │
    └── OutboxService.processPendingEvents()
          │
          ├── SELECT * FROM outbox_events
          │   WHERE status IN ('PENDING', 'FAILED')
          │   AND (next_retry_at IS NULL OR next_retry_at <= NOW())
          │   ORDER BY created_at ASC LIMIT 50
          │
          ├── For each event:
          │     ├── Publish to RabbitMQ topic exchange
          │     │   Exchange: brainpay.events
          │     │   Routing key: event_type (e.g., "payment.success")
          │     │
          │     ├── On success: UPDATE status = PUBLISHED, published_at = NOW()
          │     └── On failure: UPDATE status = FAILED
          │           retry_count++
          │           next_retry_at = NOW() + (5^retry_count seconds)
          │           If retry_count >= 5: status = DEAD_LETTERED
```

---

### 5. Retry and DLQ Flow

```
Webhook Processing Failure
    │
    ├── attempt 1 fails → wait 5s  → re-enqueue (attempt 2)
    ├── attempt 2 fails → wait 15s → re-enqueue (attempt 3)
    ├── attempt 3 fails → wait 60s → re-enqueue (attempt 4)
    └── attempt 4 fails → NACK (no requeue)
                           └──▶ RabbitMQ Dead Letter Exchange (brainpay.dlx)
                                └──▶ brainpay.webhooks.dlq
                                     └──▶ Manual investigation / alert

Outbox Publish Failure
    │
    ├── retry 1 → +5s
    ├── retry 2 → +25s
    ├── retry 3 → +125s
    ├── retry 4 → +625s
    └── retry 5 → status = DEAD_LETTERED (alert-ready)
```

---

## iVeri Gateway Integration

### How iVeri Works

iVeri is an enterprise payment gateway used by multiple African acquiring banks (Nedbank, CBZ, FNB, I&M Bank, etc.). It supports REST and SOAP APIs. BrainPay uses the **REST API (JSON/V2.0 format)**.

**Core concepts:**
- `ApplicationID` — identifies your merchant configuration within iVeri
- `CertificateID` — your server-side certificate for authentication
- `Mode` — `Test` or `Live`
- `Command` — the operation (Debit, Authorisation, RequestForDebit, etc.)
- `MerchantReference` — your internal reference (we use `payment.reference_id`)

### RequestForDebit — Payment Links

BrainPay uses the `RequestForDebit` enquiry command to generate a hosted payment URL (DiVert solution). The customer is redirected to iVeri's hosted payment page to enter card details.

**Request sent to iVeri:**
```json
{
  "Version": "2.0",
  "CertificateID": "{your-cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Enquiry": {
    "ApplicationID": "{your-app-id}",
    "Command": "RequestForDebit",
    "Mode": "Test",
    "MerchantReference": "ORDER-20240429-001",
    "MerchantTrace": "paymentid-truncated",
    "Amount": "5000",
    "Currency": "ZAR",
    "CardholderName": "John Doe",
    "CardholderEmail": "john@example.com",
    "OrderDescription": "School fees 2024",
    "RequestExpiryDate": "1714392000",
    "CreateTransactionUrl": "true"
  }
}
```

**Response from iVeri:**
```json
{
  "Version": "2.0",
  "Direction": "Response",
  "Enquiry": {
    "Command": "RequestForDebit",
    "Mode": "Test",
    "RequestID": "{E7AF107F-C9F6-4086-927D-935368B504EE}",
    "TransactionUrl": "https://portal.nedsecure.co.za/pay/abc123",
    "TransactionIndex": "{TXN-ID-GUID}",
    "Result": {
      "Status": "0",
      "Code": "0",
      "Description": ""
    }
  }
}
```

BrainPay returns `TransactionUrl` as the `payment_url` to the client app. The client app redirects the customer to this URL.

### OOB (Out-of-Band) Webhook Notifications

When the customer completes (or fails) payment on the iVeri hosted page, iVeri POSTs a notification to the merchant's registered callback URL.

**What iVeri sends to `POST /v1/webhooks/iveri`:**
```json
{
  "message": "<base64-encoded VXML string>"
}
```

**Decoded VXML (successful payment):**
```xml
<V_XML Version="2.0" Direction="Response">
  <Transaction
    ApplicationID="{APP-ID}"
    Command="Debit"
    Mode="Test"
    RequestID="{REQ-ID}">
    <Result Status="0" Code="0" Description=""
            AppServer="APP01" DBServer="DB01"
            Gateway="Nedbank" AcquirerCode="00" AcquirerDescription="" />
    <MerchantReference>ORDER-20240429-001</MerchantReference>
    <Amount>5000</Amount>
    <Currency>ZAR</Currency>
    <TransactionIndex>{TXN-GUID}</TransactionIndex>
    <AuthorisationCode>543305</AuthorisationCode>
    <CCNumber>4242........4242</CCNumber>
  </Transaction>
</V_XML>
```

**Decoded VXML (failed payment):**
```xml
<V_XML Version="2.0" Direction="Response">
  <Transaction RequestID="{REQ-ID}" ...>
    <Result Status="-1" Code="05" Description="Declined"
            AcquirerCode="05" AcquirerDescription="Do not honour" />
    <MerchantReference>ORDER-20240429-001</MerchantReference>
  </Transaction>
</V_XML>
```

BrainPay's `IveriAdapter.parseWebhookPayload()` handles the base64 decode → XML parse → status extraction automatically.

### Authentication Modes

iVeri supports two authentication modes:

**1. Legacy Authentication (default)**
Only `CertificateID` in the request body is required. No headers needed.

```env
IVERI_AUTH_SECRET=   # leave empty
```

**2. Digest Authentication (recommended for production)**
Requires `AuthenticationKey` and `AuthenticationToken` headers.

```env
IVERI_AUTH_SECRET=your-secret-from-iveri-backoffice
```

The token is computed as:
```
HMAC-SHA256(secret, timestamp + resource + queryString + requestBody)
```

The key is:
```
Base64(certificateID)
```

Contact iVeri support at `assist@iveri.co.za` to enable Digest Authentication on your application ID.

### Transaction Status Codes

| Result.Status | Meaning | BrainPay PaymentStatus |
|---|---|---|
| `"0"` | Success / Approved | `SUCCESS` |
| `"-1"` | Failed / Declined | `FAILED` |
| `"1"` | Warning (check AcquirerCode) | `PENDING` |
| anything else | Unknown | `UNKNOWN` → recheck scheduled |

### Gateway Endpoints

| Acquiring Bank | Gateway URL |
|---|---|
| Nedbank | `https://portal.nedsecure.co.za` |
| CBZ Bank / I&M Bank | `https://portal.host.iveri.com` |
| FNB | `https://portal.fnb.iveri.com` |
| CIM (Mauritius) | `https://portal.merchant.cim.mu` |
| CSC | `https://portal.cscacquiring.com` |

---

## Data Model

### Entity Descriptions

#### `payments` — The source of truth for every payment

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID (PK) | Internal payment ID |
| `app_id` | VARCHAR(100) | Client application identifier (e.g., `amai`) |
| `merchant_id` | VARCHAR(100) | Merchant identifier within the app |
| `customer_id` | VARCHAR(255) | Optional customer reference from client app |
| `reference_id` | VARCHAR(255) | Client-side order/reference ID |
| `amount` | BIGINT | Amount in smallest currency unit (cents) |
| `currency` | VARCHAR(3) | ISO 4217 code (e.g., `ZAR`) |
| `status` | ENUM | Current payment status (see state machine) |
| `gateway_name` | VARCHAR(50) | Which gateway processed it (e.g., `iveri`) |
| `gateway_transaction_id` | VARCHAR(255) | iVeri `TransactionIndex` GUID |
| `gateway_request_id` | VARCHAR(255) | iVeri `RequestID` |
| `payment_url` | VARCHAR(500) | Hosted payment page URL |
| `idempotency_key` | VARCHAR(500) | **UNIQUE** — client-supplied dedup key |
| `metadata` | JSONB | Arbitrary key-value data from client |
| `failure_reason` | TEXT | Human-readable failure description |
| `retry_count` | INT | How many times state has been retried |
| `expires_at` | TIMESTAMPTZ | When this payment expires if uncompleted |

**Indexes:** `app_id+status`, `merchant_id+status`, `reference_id`, `gateway_transaction_id`, `idempotency_key` (unique), `status`, `created_at`

---

#### `payment_attempts` — Gateway request log

Records every outbound call to the payment gateway. Used for debugging and audit.

| Column | Description |
|--------|-------------|
| `attempt_type` | `create_payment_link`, `query_transaction`, etc. |
| `request_payload` | What was sent (JSONB) |
| `response_payload` | What was received (JSONB) |
| `http_status_code` | HTTP status from gateway |
| `duration_ms` | Round-trip time in milliseconds |

---

#### `webhook_logs` — Raw webhook storage

Every webhook received from the gateway is stored here before processing. This provides a complete audit trail and enables replay.

| Column | Description |
|--------|-------------|
| `gateway_event_id` | **UNIQUE** — iVeri `RequestID` for deduplication |
| `raw_payload` | Full JSON body as received |
| `raw_headers` | All HTTP headers |
| `processed` | Whether the business logic ran successfully |
| `signature_verified` | Whether HMAC signature matched |
| `processing_attempts` | How many times the worker tried |

---

#### `idempotency_keys` — Idempotency storage

Persists the response for each idempotency key so repeat requests return the same result even after Redis TTL expires.

---

#### `outbox_events` — Transactional outbox

The backbone of reliable event publishing. Events here are committed in the same database transaction as the state change, then published to RabbitMQ asynchronously.

| Column | Description |
|--------|-------------|
| `aggregate_id` | Payment ID |
| `event_type` | `payment.created`, `payment.success`, etc. |
| `payload` | Full event data (JSONB) |
| `status` | `PENDING` → `PUBLISHED` or `FAILED` → `DEAD_LETTERED` |
| `retry_count` | Number of publish attempts |
| `next_retry_at` | Exponential backoff timestamp |

---

#### `audit_logs` — Immutable audit trail

Every state change is recorded here. Never deleted. Used for compliance and debugging.

---

### Payment State Machine

```
                    ┌──────────┐
                    │ CREATED  │ ◄─── Initial state on payment creation
                    └────┬─────┘
                         │
          ┌──────────────┼──────────────────┐
          ▼              ▼                  ▼
      ┌───────┐     ┌─────────┐       ┌─────────┐
      │PENDING│     │ SUCCESS │       │ FAILED  │
      └───┬───┘     └────┬────┘       └────┬────┘
          │              │                 │
     ┌────┼─────┐        ▼                 │ (terminal)
     ▼    ▼     ▼    ┌──────────┐         │
  SUCCESS FAILED EXPIRED│REVERSED │         │
  (terminal)(terminal)  └──────────┘
                          (terminal)

  UNKNOWN ◄── special: gateway response unclear, recheck scheduled
     │
     └──▶ PENDING / SUCCESS / FAILED (after recheck)
```

**Allowed transitions:**

| From | Allowed To |
|------|------------|
| `CREATED` | `PENDING`, `SUCCESS`, `FAILED`, `EXPIRED`, `UNKNOWN` |
| `PENDING` | `SUCCESS`, `FAILED`, `EXPIRED`, `UNKNOWN` |
| `UNKNOWN` | `SUCCESS`, `FAILED`, `PENDING`, `EXPIRED` |
| `SUCCESS` | `REVERSED` |
| `FAILED` | _(terminal — no transitions)_ |
| `EXPIRED` | _(terminal — no transitions)_ |
| `REVERSED` | _(terminal — no transitions)_ |

Any illegal transition throws `InvalidStateTransitionException (422)`.

---

## API Reference

### Authentication

All payment endpoints require an API key in the request header:

```
x-api-key: bp_test_key_amai_001
```

API keys are configured via the `VALID_API_KEYS` environment variable (comma-separated list). Each client application gets its own key.

Webhook endpoints do **not** require an API key — iVeri calls them directly.

---

### Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/v1/payments` | API Key | Create a payment intent |
| `GET` | `/v1/payments/:id` | API Key | Get payment by UUID |
| `GET` | `/v1/payments/reference/:reference_id` | API Key | Get payment by merchant reference |
| `POST` | `/v1/webhooks/iveri` | None | Receive iVeri OOB notification |
| `GET` | `/v1/health` | None | Full health check (DB + Redis + RabbitMQ) |
| `GET` | `/v1/health/ready` | None | Readiness probe |
| `GET` | `/v1/health/live` | None | Liveness probe (lightweight) |

Swagger UI: `http://localhost:3000/api/docs`

---

### Request / Response Examples

#### Create Payment

**Request:**
```http
POST /v1/payments
Content-Type: application/json
x-api-key: bp_test_key_amai_001

{
  "app_id": "amai",
  "merchant_id": "merchant_001",
  "customer_id": "student_42",
  "reference_id": "AMAI-ORDER-20240429-001",
  "amount": 50000,
  "currency": "ZAR",
  "cardholder_name": "John Doe",
  "cardholder_email": "john@example.com",
  "order_description": "Grade 10 school fees Q2",
  "idempotency_key": "amai_order_001_20240429_v1",
  "metadata": {
    "grade": "10",
    "term": "Q2",
    "student_id": "STU-00042"
  }
}
```

**Response (201 Created):**
```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "app_id": "amai",
  "merchant_id": "merchant_001",
  "customer_id": "student_42",
  "reference_id": "AMAI-ORDER-20240429-001",
  "amount": 50000,
  "currency": "ZAR",
  "status": "CREATED",
  "gateway_name": "iveri",
  "gateway_transaction_id": "{E5E2E178-4B2D-4DD2-82F1-B26DCD34FCBE}",
  "payment_url": "https://portal.nedsecure.co.za/pay/abc123xyz",
  "idempotency_key": "amai_order_001_20240429_v1",
  "metadata": {
    "grade": "10",
    "term": "Q2",
    "student_id": "STU-00042"
  },
  "failure_reason": null,
  "created_at": "2024-04-29T10:00:00.000Z",
  "updated_at": "2024-04-29T10:00:00.000Z"
}
```

**Idempotent repeat (same `idempotency_key`):** Returns the **same** 201 response instantly from cache — no second gateway call.

---

#### Get Payment

```http
GET /v1/payments/a1b2c3d4-e5f6-7890-abcd-ef1234567890
x-api-key: bp_test_key_amai_001
```

---

#### Get Payment by Reference

```http
GET /v1/payments/reference/AMAI-ORDER-20240429-001
x-api-key: bp_test_key_amai_001
```

---

#### iVeri Webhook (called by gateway, not by client apps)

```http
POST /v1/webhooks/iveri
Content-Type: application/json

{
  "message": "PFZfWE1MIFZlcnNpb249IjIuMCIgRGlyZWN0..."
}
```

**Response (200 OK):**
```json
{
  "received": true,
  "logId": "b2c3d4e5-f6a7-8901-bcde-f12345678901"
}
```

---

#### Error Responses

All errors follow a consistent structure:

```json
{
  "statusCode": 404,
  "message": "Payment not found: a1b2c3d4-...",
  "error": "NOT_FOUND",
  "path": "/v1/payments/a1b2c3d4-...",
  "method": "GET",
  "timestamp": "2024-04-29T10:00:00.000Z",
  "correlationId": "x-corr-123"
}
```

| Status | Error Code | Scenario |
|--------|------------|----------|
| 400 | `BAD_REQUEST` | Validation failure (missing fields, invalid currency, etc.) |
| 401 | `UNAUTHORIZED` | Missing or invalid API key |
| 404 | `NOT_FOUND` | Payment ID does not exist |
| 409 | `CONFLICT` / `IDEMPOTENCY_CONFLICT` | Duplicate idempotency key being processed |
| 422 | `INVALID_STATE_TRANSITION` | Illegal payment status transition |
| 502 | `GATEWAY_ERROR` | iVeri gateway returned an error |

---

## Infrastructure

### PostgreSQL

**Minimum version:** PostgreSQL 14 (uses `gen_random_uuid()`)

**Connection pool:** Max 20 connections, 30s idle timeout, 5s connection timeout.

**Tables:** 7 tables, all with UUIDs as primary keys, JSONB for flexible data, TIMESTAMPTZ for all timestamps.

**Migration management:** TypeORM migrations via `npm run migration:run`. Never use `synchronize: true` in production.

---

### Redis

**Minimum version:** Redis 6.0

**Used for:**

| Key Pattern | Purpose | TTL |
|-------------|---------|-----|
| `brainpay:idem:{appId}:{key}` | Idempotency response cache | 24 hours |
| `brainpay:lock:{key}` | Distributed lock (SET NX EX) | 30 seconds |
| `brainpay:idem-lock:global:{key}` | Idempotency creation lock | 30 seconds |

**Lock implementation:** Uses Lua script for atomic compare-and-delete on release:
```lua
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
```

---

### RabbitMQ

**Minimum version:** RabbitMQ 3.10

**Topology:**

```
Exchanges:
  brainpay.dlx       (direct)  — Dead letter exchange
  brainpay.events    (topic)   — Domain events for downstream consumers

Queues:
  brainpay.webhooks             — Webhook processing queue
    x-dead-letter-exchange: brainpay.dlx
    x-dead-letter-routing-key: brainpay.webhooks
  
  brainpay.webhooks.dlq         — Dead letter queue (manual review)
    Bound to: brainpay.dlx with routing key brainpay.webhooks
  
  brainpay.recheck              — Uncertain payment status recheck jobs
    x-dead-letter-exchange: brainpay.dlx
```

**Downstream consumers** can bind to `brainpay.events` exchange with routing keys:
- `payment.created`
- `payment.success`
- `payment.failed`
- `payment.pending`
- `payment.expired`
- `payment.reversed`
- `#` (all events)

---

## Configuration

Copy `.env.example` to `.env` and fill in your values.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | `development` / `production` / `test` |
| `PORT` | No | `3000` | HTTP server port |
| `LOG_LEVEL` | No | `info` | `trace/debug/info/warn/error/fatal` |
| `VALID_API_KEYS` | **Yes** | — | Comma-separated API keys for client apps |
| `API_KEY_HEADER` | No | `x-api-key` | Header name for API key |
| `DB_HOST` | **Yes** | — | PostgreSQL host |
| `DB_PORT` | No | `5432` | PostgreSQL port |
| `DB_USERNAME` | **Yes** | — | PostgreSQL username |
| `DB_PASSWORD` | **Yes** | — | PostgreSQL password |
| `DB_DATABASE` | **Yes** | — | PostgreSQL database name |
| `DB_SSL` | No | `false` | Enable SSL for DB connection |
| `REDIS_HOST` | **Yes** | — | Redis host |
| `REDIS_PORT` | No | `6379` | Redis port |
| `REDIS_PASSWORD` | No | — | Redis password |
| `REDIS_IDEMPOTENCY_TTL` | No | `86400` | Idempotency key TTL in seconds |
| `REDIS_LOCK_TTL` | No | `30000` | Distributed lock TTL in milliseconds |
| `RABBITMQ_URL` | **Yes** | — | AMQP URL (`amqp://user:pass@host:5672`) |
| `RABBITMQ_WEBHOOK_QUEUE` | No | `brainpay.webhooks` | Webhook processing queue name |
| `RABBITMQ_MAX_RETRIES` | No | `3` | Max webhook processing retries before DLQ |
| `RABBITMQ_RETRY_DELAYS` | No | `5000,15000,60000` | Retry delays in ms (comma-separated) |
| `IVERI_GATEWAY_URL` | **Yes** | — | iVeri gateway base URL |
| `IVERI_APPLICATION_ID` | **Yes** | — | iVeri ApplicationID GUID |
| `IVERI_CERTIFICATE_ID` | **Yes** | — | iVeri CertificateID GUID |
| `IVERI_MODE` | No | `Test` | `Test` or `Live` |
| `IVERI_AUTH_SECRET` | No | — | Shared secret for Digest Authentication |
| `IVERI_WEBHOOK_CALLBACK_URL` | **Yes** | — | Your public `/v1/webhooks/iveri` URL (register with iVeri) |
| `IVERI_PAYMENT_LINK_EXPIRY_MINUTES` | No | `30` | Payment link expiry in minutes |
| `OUTBOX_POLL_INTERVAL_MS` | No | `5000` | How often outbox worker polls |
| `OUTBOX_BATCH_SIZE` | No | `50` | Events per outbox poll batch |
| `PAYMENT_EXPIRY_HOURS` | No | `24` | Auto-expire uncompleted payments after N hours |
| `PAYMENT_RECHECK_DELAY_MINUTES` | No | `10` | Wait before rechecking uncertain payment |

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (`node -v`)
- **npm** 10+ (`npm -v`)
- **Docker** + **Docker Compose** (for local infrastructure)
- An **iVeri merchant account** with ApplicationID and CertificateID
  - Register at your acquiring bank's iVeri Backoffice portal
  - Contact `assist@iveri.co.za` for integration support

---

### Installation

```bash
# Clone the repo
git clone https://github.com/brainstake/brainpay.git
cd brainpay

# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env with your iVeri credentials and DB settings
```

---

### Running Locally

```bash
# 1. Start infrastructure (PostgreSQL, Redis, RabbitMQ)
docker-compose up -d postgres redis rabbitmq

# 2. Run database migrations
npm run migration:run

# 3. Start the development server (with hot reload)
npm run start:dev
```

The server starts at `http://localhost:3000`.
- Swagger docs: `http://localhost:3000/api/docs`
- RabbitMQ management: `http://localhost:15672` (guest/guest)

---

### Running with Docker

```bash
# Build and start everything including the app
docker-compose up --build

# Or just the infrastructure (for local dev)
docker-compose up -d postgres redis rabbitmq
```

---

### Running Migrations

```bash
# Run all pending migrations
npm run migration:run

# Generate a new migration after changing entities
npm run migration:generate -- -n MyMigrationName

# Revert the last migration
npm run migration:revert
```

---

## Testing

### Unit Tests

```bash
# Run all unit tests
npm test

# Watch mode
npm run test:watch

# With coverage report
npm run test:cov
```

**Test coverage:**

| Test File | Coverage |
|-----------|---------|
| `payment.state-machine.spec.ts` | All transitions, terminal states, gateway status mapping |
| `payments.service.spec.ts` | Payment creation, idempotency hit, gateway error |
| `iveri.adapter.spec.ts` | VXML parsing (success + failure), signature verification |
| `webhooks.service.spec.ts` | Webhook ingestion, dedup, signature failure handling |

**Result: 30/30 tests passing.**

### E2E Tests

E2E tests require all infrastructure services running:

```bash
# Start infrastructure first
docker-compose up -d postgres redis rabbitmq

# Run migrations
npm run migration:run

# Run E2E tests
npm run test:e2e
```

---

## Engineering Principles

### Idempotency

Payment creation is fully idempotent. The `idempotency_key` field (client-supplied) prevents duplicate charges.

**Two-layer approach:**

1. **Redis lock** — prevents concurrent duplicate requests from creating two payments simultaneously. Uses `SET NX PX` (set if not exists, with TTL). First request gets the lock; concurrent requests get `409 IdempotencyConflict`.

2. **Database unique constraint** — `idempotency_key` has a `UNIQUE` constraint. Even if Redis is unavailable, the DB prevents duplicates at the persistence layer.

3. **Response cache** — Once a payment is created, the response is cached in Redis (24h) and persisted in the `idempotency_keys` table. Repeat requests return the cached response without hitting the gateway.

```typescript
// Idempotency check order:
// 1. Redis cache hit → return immediately (sub-millisecond)
// 2. DB record found, not expired → warm Redis cache, return
// 3. No record → acquire lock → create payment → store response
```

---

### Transactional Outbox Pattern

**The problem:** After updating a payment in the database, we need to publish an event to RabbitMQ. If we publish first and the DB write fails, we have a ghost event. If we write to DB first and then the broker is down, we lose the event.

**The solution:** Write the event to an `outbox_events` table inside the **same database transaction** as the payment state change. A separate polling worker reads pending outbox events and publishes them to RabbitMQ.

```
DB Transaction:
  UPDATE payments SET status = 'SUCCESS'
  INSERT outbox_events (event_type = 'payment.success', status = 'PENDING')
COMMIT

-- later --

OutboxWorker polls:
  SELECT * FROM outbox_events WHERE status = 'PENDING'
  → publish to RabbitMQ
  → UPDATE outbox_events SET status = 'PUBLISHED'
```

**Guarantees:**
- At-least-once delivery (an event will always eventually be published)
- No event loss even if RabbitMQ is temporarily unavailable
- Events are published in creation order (within a batch)

---

### Distributed Locking

**Webhook processing** uses a Redis distributed lock per `webhookLogId`. This prevents two worker instances (in a horizontally-scaled deployment) from processing the same webhook simultaneously.

```typescript
const lockToken = await redis.acquireLock(`webhook:${webhookLogId}`, 30000);
if (!lockToken) {
  // Another worker has this — ACK and skip
  ack();
  return;
}
try {
  await processWebhook(...);
  ack();
} finally {
  await redis.releaseLock(`webhook:${webhookLogId}`, lockToken);
}
```

The lock uses a unique token (timestamp + random) to ensure only the owner can release it (prevents a slow worker from releasing another worker's lock after TTL expiry).

---

### State Machine Enforcement

The `PaymentStateMachine` class is the single gatekeeper for all payment status transitions. Every update goes through `assertTransition(from, to)` which throws `InvalidStateTransitionException` for illegal moves.

```typescript
// In payments.service.ts - updateStatus method:
const payment = await manager.findOne(PaymentEntity, {
  where: { id: paymentId },
  lock: { mode: 'pessimistic_write' },  // Row-level lock
});

this.stateMachine.assertTransition(payment.status, newStatus); // throws if illegal
```

The pessimistic write lock (`SELECT ... FOR UPDATE`) prevents two concurrent updates from causing a race condition on the same payment row.

---

### Concurrency Safety

| Scenario | Protection |
|----------|------------|
| Duplicate `POST /payments` | Redis idempotency lock + DB unique constraint |
| Two workers processing same webhook | Redis distributed lock on webhookLogId |
| Two threads updating same payment | PostgreSQL `SELECT ... FOR UPDATE` |
| Same outbox event published twice | Outbox status check (only PENDING → published) |
| Duplicate webhook from gateway | `gateway_event_id` unique constraint in `webhook_logs` |

---

## Observability

### Logging

Structured JSON logging via **pino** / **nestjs-pino**.

In development, logs are pretty-printed:
```
[10:00:00] INFO  [PaymentsService] Payment created successfully { paymentId: "...", correlationId: "..." }
```

In production, logs are newline-delimited JSON (ship to Datadog, Loki, CloudWatch, etc.):
```json
{"level":"info","service":"brainpay-collection","paymentId":"a1b2c3...","correlationId":"x-123","msg":"Payment created successfully"}
```

Sensitive fields (`x-api-key`, `authorization`) are redacted from request logs.

### Correlation IDs

Every request gets a `X-Correlation-ID` header (auto-generated if not provided). This ID flows through:
- All log entries
- Outbox event payloads
- Audit log records
- RabbitMQ message metadata

This enables end-to-end request tracing across services.

### Health Probes

| Endpoint | Checks | Use case |
|----------|--------|---------|
| `GET /v1/health` | PostgreSQL, Redis, RabbitMQ, Memory heap/RSS | Monitoring dashboards |
| `GET /v1/health/ready` | PostgreSQL, Redis | Kubernetes `readinessProbe` |
| `GET /v1/health/live` | Instant 200 OK | Kubernetes `livenessProbe` |

---

## Security

| Control | Implementation |
|---------|----------------|
| API authentication | API key per client app (x-api-key header) |
| Webhook authenticity | HMAC-SHA256 signature verification (optional Digest Auth) |
| Webhook deduplication | `gateway_event_id` unique constraint prevents replay |
| Input validation | `class-validator` + `ValidationPipe(whitelist: true)` — unknown fields rejected |
| SQL injection | TypeORM parameterized queries — no raw SQL in business logic |
| Sensitive data | Card numbers never stored — iVeri handles PCI scope |
| API key redaction | Pino `redact` config strips keys from access logs |
| CORS | `origin: false` by default — configure per deployment |
| Timing-safe comparison | `crypto.timingSafeEqual` for signature verification |

**iVeri and PCI DSS:** BrainPay never handles raw card numbers. The `RequestForDebit` flow redirects customers to iVeri's PCI-compliant hosted page. BrainPay only receives the transaction outcome (success/failure) via OOB notification.

---

## Extending the Service

### Adding a New Gateway

1. Create an adapter implementing `IPaymentGateway`:

```typescript
// src/modules/gateway/adapters/my-gateway/my-gateway.adapter.ts
@Injectable()
export class MyGatewayAdapter implements IPaymentGateway {
  readonly name = 'my-gateway';

  async createPaymentLink(req: CreatePaymentLinkRequest): Promise<CreatePaymentLinkResponse> {
    // Call your gateway's API
  }

  async queryTransaction(req: QueryTransactionRequest): Promise<QueryTransactionResponse> {
    // Query transaction status
  }

  parseWebhookPayload(rawPayload: Record<string, unknown>): ParsedWebhookPayload {
    // Parse the raw webhook body
  }

  verifyWebhookSignature(payload, headers): boolean {
    // Validate HMAC or other signature
  }
}
```

2. Register it in `GatewayFactory`:

```typescript
// src/modules/gateway/gateway.factory.ts
constructor(
  private readonly iveriAdapter: IveriAdapter,
  private readonly myGatewayAdapter: MyGatewayAdapter,  // add this
) {
  this.gateways = new Map([
    ['iveri', iveriAdapter],
    ['my-gateway', myGatewayAdapter],  // add this
  ]);
}
```

3. Add it to `GatewayModule` providers and exports.

That's it. All payment flows automatically support the new gateway.

---

### Adding a New Downstream Consumer

Bind to the `brainpay.events` topic exchange in your downstream service:

```typescript
// In your Ledger Service (separate application):
await channel.assertExchange('brainpay.events', 'topic', { durable: true });
await channel.assertQueue('ledger.payment-events', { durable: true });
await channel.bindQueue('ledger.payment-events', 'brainpay.events', 'payment.success');
await channel.bindQueue('ledger.payment-events', 'brainpay.events', 'payment.reversed');

channel.consume('ledger.payment-events', (msg) => {
  const event = JSON.parse(msg.content.toString());
  // event.data.payload = { paymentId, appId, amount, currency, ... }
});
```

The outbox worker publishes events with this routing key format: `payment.<status>` (e.g., `payment.success`).

---

## Project Decisions & Trade-offs

| Decision | Rationale |
|----------|-----------|
| **Modular monolith over microservices** | Faster to build, easier to deploy initially. Domain boundaries are clean — extract to services when scale demands it. |
| **TypeORM over Prisma** | More mature for raw SQL migrations, better NestJS ecosystem integration, more flexible entity configuration. |
| **amqplib over @nestjs/microservices** | Full control over acknowledgments, DLQ topology, and retry logic. NestJS RabbitMQ transport doesn't expose raw `nack`. |
| **Transactional outbox over direct publish** | Guarantees at-least-once event delivery. Direct publish would risk silent event loss on broker failure. |
| **Redis lock for idempotency** | Prevents thundering herd of concurrent identical requests. DB unique constraint is the fallback safety net. |
| **Pessimistic locking on payment update** | Prevents concurrent webhook processing from corrupting payment state. Suitable for low-to-medium write volumes. |
| **iVeri `RequestForDebit`** | Chosen over direct card processing (Debit with PAN) to avoid PCI scope — the hosted page keeps card data entirely within iVeri's environment. |
| **Pino over Winston** | 5-10x faster for high-throughput payment logging. JSON-native. Better NestJS integration via `nestjs-pino`. |
| **Joi for config validation** | Fails fast at startup if required env vars are missing. Prevents misconfigured deployments. |
| **`strictNullChecks: false`** | Trades strict null safety for faster initial development. Enable gradually when adding new features. |

---

## License

Proprietary — BrainStake. All rights reserved.
