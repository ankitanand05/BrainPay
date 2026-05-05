import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the webhook_logs table.
 *
 * Depends on: CreatePayments (FK → payments.id)
 *
 * Stores every raw webhook received from the gateway before any business logic
 * runs. This serves three purposes:
 *  1. Audit trail — what exactly did iVeri send us?
 *  2. Deduplication — gateway_event_id UNIQUE prevents double-processing
 *  3. Replay — raw_payload enables reprocessing without re-calling the gateway
 *
 * ON DELETE SET NULL — webhook records survive payment deletion so the audit
 * trail is preserved even if payment rows are cleaned up.
 *
 * gateway_event_id UNIQUE is nullable:
 *   PostgreSQL treats each NULL as distinct in a UNIQUE index, so multiple
 *   rows with NULL gateway_event_id are allowed. Non-NULL values are deduplicated.
 */
export class CreateWebhookLogs1714500000000 implements MigrationInterface {
  name = 'CreateWebhookLogs1714500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "webhook_logs" (
        "id"                  UUID         NOT NULL DEFAULT gen_random_uuid(),
        "payment_id"          UUID,
        "gateway_name"        VARCHAR(100) NOT NULL,
        "gateway_event_id"    VARCHAR(255),
        "raw_payload"         JSONB        NOT NULL,
        "raw_headers"         JSONB,
        "processed"           BOOLEAN      NOT NULL DEFAULT false,
        "processing_result"   VARCHAR(50),
        "processing_error"    TEXT,
        "signature_verified"  BOOLEAN      NOT NULL DEFAULT false,
        "processing_attempts" INT          NOT NULL DEFAULT 0,
        "correlation_id"      VARCHAR(100),
        "received_at"         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        "processed_at"        TIMESTAMPTZ,

        CONSTRAINT "pk_webhook_logs"          PRIMARY KEY ("id"),
        CONSTRAINT "uq_webhook_logs_event_id" UNIQUE ("gateway_event_id"),
        CONSTRAINT "fk_webhook_logs_payment"
          FOREIGN KEY ("payment_id") REFERENCES "payments" ("id") ON DELETE SET NULL
      )
    `);

    // Join to payment
    await queryRunner.query(`CREATE INDEX "idx_webhook_logs_payment_id"   ON "webhook_logs" ("payment_id")`);

    // Filter by gateway name (multi-gateway support)
    await queryRunner.query(`CREATE INDEX "idx_webhook_logs_gateway_name" ON "webhook_logs" ("gateway_name")`);

    // Link back to the originating HTTP request for distributed tracing
    await queryRunner.query(`CREATE INDEX "idx_webhook_logs_correlation_id" ON "webhook_logs" ("correlation_id")`);

    // Time-range queries: "show all webhooks received in the last hour"
    await queryRunner.query(`CREATE INDEX "idx_webhook_logs_received_at"  ON "webhook_logs" ("received_at")`);

    // Partial index on unprocessed webhooks only.
    // After processing, rows are never re-scanned by the worker.
    // This partial index stays small and fast while the table grows unboundedly.
    await queryRunner.query(`
      CREATE INDEX "idx_webhook_logs_unprocessed"
        ON "webhook_logs" ("received_at")
        WHERE "processed" = false
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_webhook_logs_unprocessed"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_webhook_logs_received_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_webhook_logs_correlation_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_webhook_logs_gateway_name"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_webhook_logs_payment_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "webhook_logs"`);
  }
}
