import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the outbox_events table.
 *
 * Depends on: CreateEnums (outbox_status_enum)
 *
 * The transactional outbox pattern backbone. Events are written in the same
 * DB transaction as a payment state change. The outbox worker polls PENDING
 * events every 5s and publishes them to RabbitMQ.
 *
 * aggregate_id is VARCHAR (not UUID FK) intentionally:
 *   The outbox is designed to be aggregate-agnostic. Storing the ID as a
 *   string allows future event types from non-payment aggregates (refunds,
 *   reversals, etc.) without schema changes.
 *
 * Critical index: the partial composite index on (status, next_retry_at)
 *   The outbox table accumulates millions of PUBLISHED rows over time.
 *   The poller query only ever needs PENDING and FAILED rows. A partial index
 *   limits the index to that tiny subset — the poller stays O(log k) where k
 *   is the number of pending events, not O(log n) where n is total history.
 */
export class CreateOutboxEvents1714700000000 implements MigrationInterface {
  name = 'CreateOutboxEvents1714700000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "outbox_events" (
        "id"               UUID                NOT NULL DEFAULT gen_random_uuid(),
        "aggregate_id"     VARCHAR(100)        NOT NULL,
        "aggregate_type"   VARCHAR(100)        NOT NULL,
        "event_type"       VARCHAR(100)        NOT NULL,
        "payload"          JSONB               NOT NULL,
        "status"           "outbox_status_enum" NOT NULL DEFAULT 'PENDING',
        "retry_count"      INT                 NOT NULL DEFAULT 0,
        "published_at"     TIMESTAMPTZ,
        "next_retry_at"    TIMESTAMPTZ,
        "dead_lettered_at" TIMESTAMPTZ,
        "last_error"       TEXT,
        "correlation_id"   VARCHAR(100),
        "created_at"       TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_outbox_events" PRIMARY KEY ("id")
      )
    `);

    // Look up all events for a specific payment
    await queryRunner.query(`CREATE INDEX "idx_outbox_events_aggregate_id" ON "outbox_events" ("aggregate_id")`);

    // Filter events by type for monitoring and consumer routing
    await queryRunner.query(`CREATE INDEX "idx_outbox_events_event_type"   ON "outbox_events" ("event_type")`);

    // Order guarantee: events published in creation order within a batch
    await queryRunner.query(`CREATE INDEX "idx_outbox_events_created_at"   ON "outbox_events" ("created_at")`);

    // THE CRITICAL PARTIAL INDEX — the outbox poller's entire query lives here.
    //
    // Poller query:
    //   SELECT * FROM outbox_events
    //   WHERE status IN ('PENDING', 'FAILED')
    //     AND (next_retry_at IS NULL OR next_retry_at <= NOW())
    //   ORDER BY created_at ASC
    //   LIMIT 50
    //
    // Without this partial index, as PUBLISHED rows accumulate (millions after
    // months of operation), the query degrades O(n). With it, the index only
    // covers PENDING/FAILED rows — typically a tiny fraction — so the poller
    // stays fast indefinitely.
    await queryRunner.query(`
      CREATE INDEX "idx_outbox_events_pending_retry"
        ON "outbox_events" ("status", "next_retry_at", "created_at")
        WHERE "status" IN ('PENDING', 'FAILED')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_outbox_events_pending_retry"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_outbox_events_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_outbox_events_event_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_outbox_events_aggregate_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "outbox_events"`);
  }
}
