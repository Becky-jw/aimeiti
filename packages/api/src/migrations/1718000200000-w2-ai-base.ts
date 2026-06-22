import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * W2 AI 基座：补齐模型配置字段、智能体模型覆盖、系统默认模型设置。
 */
export class W2AiBase1718000200000 implements MigrationInterface {
  name = 'W2AiBase1718000200000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "model_config" ADD "display_name" varchar(120)')
    await queryRunner.query('UPDATE "model_config" SET "display_name" = "name" WHERE "display_name" IS NULL')
    await queryRunner.query('ALTER TABLE "model_config" ALTER COLUMN "display_name" SET NOT NULL')

    await queryRunner.query('ALTER TABLE "model_config" ADD "model_id" varchar(160)')
    await queryRunner.query('UPDATE "model_config" SET "model_id" = "name" WHERE "model_id" IS NULL')
    await queryRunner.query('ALTER TABLE "model_config" ALTER COLUMN "model_id" SET NOT NULL')

    await queryRunner.query(
      'CREATE INDEX "idx_model_config_type_enabled" ON "model_config"("type", "enabled")',
    )
    await queryRunner.query('CREATE UNIQUE INDEX "idx_model_config_name" ON "model_config"("name")')

    await queryRunner.query('ALTER TABLE "agent" ADD "model_config_id" uuid')
    await queryRunner.query(
      'ALTER TABLE "agent" ADD CONSTRAINT "fk_agent_model_config" FOREIGN KEY ("model_config_id") REFERENCES "model_config"("id") ON DELETE SET NULL',
    )
    await queryRunner.query('CREATE INDEX "idx_agent_model_config" ON "agent"("model_config_id")')

    await queryRunner.query(`
      CREATE TABLE "system_settings" (
        "key" varchar(80) PRIMARY KEY,
        "value" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "system_settings"')

    await queryRunner.query('DROP INDEX IF EXISTS "idx_agent_model_config"')
    await queryRunner.query('ALTER TABLE "agent" DROP CONSTRAINT IF EXISTS "fk_agent_model_config"')
    await queryRunner.query('ALTER TABLE "agent" DROP COLUMN IF EXISTS "model_config_id"')

    await queryRunner.query('DROP INDEX IF EXISTS "idx_model_config_name"')
    await queryRunner.query('DROP INDEX IF EXISTS "idx_model_config_type_enabled"')
    await queryRunner.query('ALTER TABLE "model_config" DROP COLUMN IF EXISTS "model_id"')
    await queryRunner.query('ALTER TABLE "model_config" DROP COLUMN IF EXISTS "display_name"')
  }
}
