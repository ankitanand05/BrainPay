import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the idempotency_keys table.
 *
 * No foreign key dependencies — standalone table.
 *
 * Redis is the primary (sub-millisecond) idempotency cache. This table is the
 * durable fallback: if Redis restarts or a key expires, the DB record ensures
 * the same response is returned to the client without creating a duplicate
 * payment or re-calling the gateway.
 *
 * Cleanup: a scheduled job should DELETE WHERE expires_at < NOW().
 * The expires_at index makes this O(log n) regardless of table size.
 */
export class CreateIdempotencyKeys1714600000000 implements MigrationInterface {
  name = 'CreateIdempotencyKeys1714600000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "idempotency_keys" (
        "id"              UUID         NOT NULL DEFAULT gen_random_uuid(),
        "key"             VARCHAR(500) NOT NULL,
        "resource_type"   VARCHAR(100) NOT NULL,
        "resource_id"     VARCHAR(100),
        "response_status" INT          NOT NULL,
        "response_body"   JSONB        NOT NULL,
        "app_id"          VARCHAR(100) NOT NULL,
        "created_at"      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        "expires_at"      TIMESTAMPTZ  NOT NULL,

        CONSTRAINT "pk_idempotency_keys"     PRIMARY KEY ("id"),
        CONSTRAINT "uq_idempotency_keys_key" UNIQUE ("key")
      )
    `);

    // Per-tenant queries and cleanup ("delete all expired keys for app X")
    await queryRunner.query(`CREATE INDEX "idx_idempotency_keys_app_id"     ON "idempotency_keys" ("app_id")`);

    // Cleanup job: DELETE FROM idempotency_keys WHERE expires_at < NOW()
    await queryRunner.query(`CREATE INDEX "idx_idempotency_keys_expires_at" ON "idempotency_keys" ("expires_at")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_idempotency_keys_expires_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_idempotency_keys_app_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "idempotency_keys"`);
  }
}
