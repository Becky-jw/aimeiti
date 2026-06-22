import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * 第一版 schema：users + token_ledger。
 * 后续迁移会按时间戳追加（model_config / agent / conversation / message / extracted_post / draft）。
 */
export class Init1718000000000 implements MigrationInterface {
  name = 'Init1718000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "email" varchar(254) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "display_name" varchar(64) NOT NULL,
        "role" varchar(16) NOT NULL DEFAULT 'user',
        "token_balance" integer NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `)
    await queryRunner.query('CREATE UNIQUE INDEX "idx_users_email" ON "users"("email")')

    await queryRunner.query(`
      CREATE TABLE "token_ledger" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "type" varchar(32) NOT NULL,
        "delta" integer NOT NULL,
        "balance_after" integer NOT NULL,
        "context" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_token_ledger_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(
      'CREATE INDEX "idx_token_ledger_user_created" ON "token_ledger"("user_id", "created_at")',
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // FK 在 token_ledger 上指向 users，先删 token_ledger
    await queryRunner.query('DROP TABLE IF EXISTS "token_ledger"')
    await queryRunner.query('DROP TABLE IF EXISTS "users"')
    // uuid-ossp 是数据库级 extension，多个 schema 可能共用，不在迁移回滚里 drop
  }
}
