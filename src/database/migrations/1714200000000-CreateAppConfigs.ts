import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the app_configs table.
 *
 * Per-tenant gateway configuration. Each client application (app_id) stores
 * its iVeri credentials, gateway mode, and webhook callback URL here.
 *
 * No FK to payments — app_id is a logical tenant key to avoid circular
 * migration dependencies and to allow payment seeds without tenant rows.
 */
export class CreateAppConfigs1714200000000 implements MigrationInterface {
  name = 'CreateAppConfigs1714200000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "app_configs" (
        "id"                     UUID         NOT NULL DEFAULT gen_random_uuid(),
        "app_id"                 VARCHAR(100) NOT NULL,
        "app_name"               VARCHAR(255) NOT NULL,
        "gateway_name"           VARCHAR(50)  NOT NULL DEFAULT 'iveri',
        "gateway_application_id" VARCHAR(100),
        "gateway_certificate_id" VARCHAR(100),
        "gateway_mode"           VARCHAR(10)  NOT NULL DEFAULT 'Test',
        "gateway_config"         JSONB,
        "is_active"              BOOLEAN      NOT NULL DEFAULT true,
        "webhook_url"            VARCHAR(500),
        "created_at"             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        "updated_at"             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_app_configs" PRIMARY KEY ("id"),
        CONSTRAINT "uq_app_configs_app_id" UNIQUE ("app_id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "app_configs"`);
  }
}
