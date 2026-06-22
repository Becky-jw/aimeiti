import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * v1 领域轮廓表：只建 schema，不提前实现业务 API。
 * 用户态数据统一用 user_id uuid 做租户隔离；model_config 为 Admin/global 配置表。
 */
export class V1SkeletonTables1718000100000 implements MigrationInterface {
  name = 'V1SkeletonTables1718000100000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "model_config" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" varchar(80) NOT NULL,
        "type" varchar(24) NOT NULL DEFAULT 'chat',
        "provider" varchar(40) NOT NULL DEFAULT 'openai-compatible',
        "base_url" varchar(512) NOT NULL,
        "api_key_encrypted" text,
        "api_key_hint" varchar(32),
        "input_price_per_1k_tokens" integer NOT NULL DEFAULT 0,
        "output_price_per_1k_tokens" integer NOT NULL DEFAULT 0,
        "enabled" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `)
    await queryRunner.query('CREATE INDEX "idx_model_config_enabled" ON "model_config"("enabled")')

    await queryRunner.query(`
      CREATE TABLE "agent" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "is_system" boolean NOT NULL DEFAULT false,
        "name" varchar(80) NOT NULL,
        "description" text,
        "system_prompt" text NOT NULL DEFAULT '',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_agent_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query('CREATE INDEX "idx_agent_user" ON "agent"("user_id")')
    await queryRunner.query('CREATE INDEX "idx_agent_system" ON "agent"("is_system")')

    await queryRunner.query(`
      CREATE TABLE "conversation" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "agent_id" uuid,
        "title" varchar(160) NOT NULL DEFAULT '新会话',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_conversation_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_conversation_agent" FOREIGN KEY ("agent_id") REFERENCES "agent"("id") ON DELETE SET NULL
      )
    `)
    await queryRunner.query(
      'CREATE INDEX "idx_conversation_user_created" ON "conversation"("user_id", "created_at")',
    )
    await queryRunner.query('CREATE INDEX "idx_conversation_agent" ON "conversation"("agent_id")')

    await queryRunner.query(`
      CREATE TABLE "message" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "role" varchar(24) NOT NULL,
        "content" text NOT NULL,
        "model_config_id" uuid,
        "prompt_tokens" integer,
        "completion_tokens" integer,
        "token_cost" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_message_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_message_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_message_model_config" FOREIGN KEY ("model_config_id") REFERENCES "model_config"("id") ON DELETE SET NULL
      )
    `)
    await queryRunner.query('CREATE INDEX "idx_message_user" ON "message"("user_id")')
    await queryRunner.query(
      'CREATE INDEX "idx_message_conversation_created" ON "message"("conversation_id", "created_at")',
    )

    await queryRunner.query(`
      CREATE TABLE "extracted_post" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "platform" varchar(32) NOT NULL,
        "url" text NOT NULL,
        "url_hash" varchar(64) NOT NULL,
        "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_extracted_post_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(
      'CREATE UNIQUE INDEX "idx_extracted_post_user_url_hash" ON "extracted_post"("user_id", "url_hash")',
    )
    await queryRunner.query(
      'CREATE INDEX "idx_extracted_post_user_created" ON "extracted_post"("user_id", "created_at")',
    )

    await queryRunner.query(`
      CREATE TABLE "draft" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "conversation_id" uuid,
        "extracted_post_id" uuid,
        "title" varchar(160),
        "content" text NOT NULL DEFAULT '',
        "status" varchar(24) NOT NULL DEFAULT 'draft',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_draft_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_draft_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_draft_extracted_post" FOREIGN KEY ("extracted_post_id") REFERENCES "extracted_post"("id") ON DELETE SET NULL
      )
    `)
    await queryRunner.query('CREATE INDEX "idx_draft_user_created" ON "draft"("user_id", "created_at")')
    await queryRunner.query('CREATE INDEX "idx_draft_status" ON "draft"("status")')
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "draft"')
    await queryRunner.query('DROP TABLE IF EXISTS "extracted_post"')
    await queryRunner.query('DROP TABLE IF EXISTS "message"')
    await queryRunner.query('DROP TABLE IF EXISTS "conversation"')
    await queryRunner.query('DROP TABLE IF EXISTS "agent"')
    await queryRunner.query('DROP TABLE IF EXISTS "model_config"')
  }
}
