import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the payment_attempts table.
 *
 * Depends on: CreatePayments (FK → payments.id)
 *
 * Immutable log of every outbound call to a payment gateway.
 * Written once per gateway round-trip; never updated.
 *
 * ON DELETE CASCADE — attempts are only meaningful in the context of their
 * payment; deleting a payment (test cleanup) removes all its attempts.
 */
export class CreatePaymentAttempts1714400000000 implements MigrationInterface {
  name = 'CreatePaymentAttempts1714400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "payment_attempts" (
        "id"               UUID         NOT NULL DEFAULT gen_random_uuid(),
        "payment_id"       UUID         NOT NULL,
        "gateway_name"     VARCHAR(50),
        "attempt_type"     VARCHAR(100) NOT NULL,
        "status"           VARCHAR(50),
        "request_payload"  JSONB,
        "response_payload" JSONB,
        "http_status_code" INT,
        "error_message"    TEXT,
        "duration_ms"      INT          NOT NULL DEFAULT 0,
        "correlation_id"   VARCHAR(100),
        "created_at"       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_payment_attempts" PRIMARY KEY ("id"),
        CONSTRAINT "fk_payment_attempts_payment"
          FOREIGN KEY ("payment_id") REFERENCES "payments" ("id") ON DELETE CASCADE
      )
    `);

    // Primary join path: load all attempts for a payment
    await queryRunner.query(`CREATE INDEX "idx_payment_attempts_payment_id"   ON "payment_attempts" ("payment_id")`);

    // Trace a specific gateway call back to its originating HTTP request
    await queryRunner.query(`CREATE INDEX "idx_payment_attempts_correlation_id" ON "payment_attempts" ("correlation_id")`);

    // Filter by gateway for multi-gateway analysis / metrics
    await queryRunner.query(`CREATE INDEX "idx_payment_attempts_gateway_name" ON "payment_attempts" ("gateway_name")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payment_attempts_gateway_name"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payment_attempts_correlation_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payment_attempts_payment_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payment_attempts"`);
  }
}
