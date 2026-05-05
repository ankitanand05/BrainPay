import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEnums1714100000000 implements MigrationInterface {
  name = 'CreateEnums1714100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "payment_status_enum" AS ENUM (
        'CREATED',
        'PENDING',
        'SUCCESS',
        'FAILED',
        'EXPIRED',
        'REVERSED',
        'UNKNOWN'
      )
    `);

    await queryRunner.query(`
      CREATE TYPE "outbox_status_enum" AS ENUM (
        'PENDING',
        'PUBLISHED',
        'FAILED',
        'DEAD_LETTERED'
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TYPE IF EXISTS "outbox_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "payment_status_enum"`);
  }
}
