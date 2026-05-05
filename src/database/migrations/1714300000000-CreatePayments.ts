import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the payments table — the source of truth for every payment intent.
 *
 * Depends on: CreateEnums (payment_status_enum)
 *
 * Design notes:
 *  - amount is BIGINT (cents) to avoid floating-point rounding
 *  - payment_url is TEXT (not VARCHAR) — iVeri hosted URLs with session tokens
 *    can exceed 500 characters
 *  - order_description is VARCHAR(500) — was VARCHAR(100) which was too short
 *  - idempotency_key has a UNIQUE constraint as the DB-level fallback when Redis
 *    is unavailable
 *  - expires_at is indexed for the payment expiry cron job
 *  - Partial index on active (non-terminal) payments for operational dashboards
 */
export class CreatePayments1714300000000 implements MigrationInterface {
  name = 'CreatePayments1714300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id"                     UUID                  NOT NULL DEFAULT gen_random_uuid(),
        "app_id"                 VARCHAR(100)          NOT NULL,
        "merchant_id"            VARCHAR(100)          NOT NULL,
        "customer_id"            VARCHAR(255),
        "reference_id"           VARCHAR(255)          NOT NULL,
        "amount"                 BIGINT                NOT NULL,
        "currency"               VARCHAR(3)            NOT NULL,
        "status"                 "payment_status_enum" NOT NULL DEFAULT 'CREATED',
        "gateway_name"           VARCHAR(50)           NOT NULL,
        "gateway_transaction_id" VARCHAR(255),
        "gateway_request_id"     VARCHAR(255),
        "payment_url"            TEXT,
        "idempotency_key"        VARCHAR(500)          NOT NULL,
        "metadata"               JSONB,
        "failure_reason"         TEXT,
        "retry_count"            INT                   NOT NULL DEFAULT 0,
        "last_retry_at"          TIMESTAMPTZ,
        "expires_at"             TIMESTAMPTZ,
        "cardholder_name"        VARCHAR(255),
        "cardholder_email"       VARCHAR(255),
        "order_description"      VARCHAR(500),
        "created_at"             TIMESTAMPTZ           NOT NULL DEFAULT NOW(),
        "updated_at"             TIMESTAMPTZ           NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_payments"                 PRIMARY KEY ("id"),
        CONSTRAINT "uq_payments_idempotency_key" UNIQUE ("idempotency_key")
      )
    `);

    // Composite indexes — filtered list queries (tenant dashboard, merchant view)
    await queryRunner.query(`CREATE INDEX "idx_payments_app_id_status"      ON "payments" ("app_id", "status")`);
    await queryRunner.query(`CREATE INDEX "idx_payments_merchant_id_status" ON "payments" ("merchant_id", "status")`);

    // Single-column indexes — point lookups
    await queryRunner.query(`CREATE INDEX "idx_payments_reference_id"            ON "payments" ("reference_id")`);
    await queryRunner.query(`CREATE INDEX "idx_payments_gateway_transaction_id"  ON "payments" ("gateway_transaction_id")`);
    await queryRunner.query(`CREATE INDEX "idx_payments_status"                  ON "payments" ("status")`);
    await queryRunner.query(`CREATE INDEX "idx_payments_created_at"              ON "payments" ("created_at")`);

    // Expiry job index: WHERE expires_at <= NOW() AND status IN ('CREATED','PENDING','UNKNOWN')
    await queryRunner.query(`CREATE INDEX "idx_payments_expires_at" ON "payments" ("expires_at")`);

    // Partial index — active (non-terminal) payments only.
    // Terminal rows (SUCCESS, FAILED, EXPIRED, REVERSED) are historical bulk;
    // operational monitors only care about in-flight payments.
    // This index stays small regardless of total payment volume.
    await queryRunner.query(`
      CREATE INDEX "idx_payments_active"
        ON "payments" ("status", "created_at")
        WHERE "status" NOT IN ('SUCCESS', 'FAILED', 'REVERSED', 'EXPIRED')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_active"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_expires_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_gateway_transaction_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_reference_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_merchant_id_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payments_app_id_status"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payments"`);
  }
}
