import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the audit_logs table.
 *
 * Depends on: CreatePayments (FK → payments.id)
 *
 * Immutable, append-only record of every payment state transition.
 * Never UPDATE or DELETE from this table — compliance depends on it.
 *
 * payment_id is UUID (not VARCHAR) — the original design used VARCHAR(100)
 * which caused a type mismatch with payments.id (UUID). PostgreSQL rejects
 * a FK from VARCHAR → UUID because it requires explicit casting. Fixed here.
 *
 * ON DELETE SET NULL — audit records survive payment deletion. The history
 * of "what happened" is preserved even if the payment row is cleaned up.
 *
 * No updated_at column — audit rows are never mutated. Its presence would
 * imply mutability and confuse future readers.
 */
export class CreateAuditLogs1714800000000 implements MigrationInterface {
  name = 'CreateAuditLogs1714800000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id"             UUID         NOT NULL DEFAULT gen_random_uuid(),
        "payment_id"     UUID,
        "event_type"     VARCHAR(100) NOT NULL,
        "from_status"    VARCHAR(50),
        "to_status"      VARCHAR(50),
        "metadata"       JSONB,
        "actor"          VARCHAR(100),
        "correlation_id" VARCHAR(100),
        "created_at"     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_audit_logs" PRIMARY KEY ("id"),
        CONSTRAINT "fk_audit_logs_payment"
          FOREIGN KEY ("payment_id") REFERENCES "payments" ("id") ON DELETE SET NULL
      )
    `);

    // Load the full history for a specific payment
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_payment_id"     ON "audit_logs" ("payment_id")`);

    // Filter events by type across all payments (e.g., "all status_changed events")
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_event_type"     ON "audit_logs" ("event_type")`);

    // Trace all audit entries from a single originating request
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_correlation_id" ON "audit_logs" ("correlation_id")`);

    // Time-range compliance queries: "all state changes between 09:00 and 17:00"
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_created_at"     ON "audit_logs" ("created_at")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_correlation_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_event_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_payment_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
  }
}
