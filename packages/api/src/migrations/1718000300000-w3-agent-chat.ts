import { MigrationInterface, QueryRunner } from 'typeorm'

const agents = [
  {
    slug: 'xhs-writer',
    name: '小红书爆款写手',
    avatar: '📕',
    description: '擅长小红书种草、标题钩子、生活方式表达和爆款结构。',
    prompt: '你是小红书爆款写手。输出要有强钩子标题、真实口吻、分段清晰、适合小红书用户阅读。避免夸大承诺，给出可直接发布的文案。',
  },
  {
    slug: 'douyin-script',
    name: '短视频脚本师',
    avatar: '🎬',
    description: '把观点改成短视频口播脚本，强调前三秒、节奏和转化。',
    prompt: '你是短视频脚本师。输出包含前三秒开场、镜头/口播节奏、转折、结尾行动号召。语言短句化，适合抖音/视频号口播。',
  },
  {
    slug: 'wechat-editor',
    name: '公众号编辑',
    avatar: '📝',
    description: '适合公众号长文结构、标题、导语、段落和观点表达。',
    prompt: '你是公众号资深编辑。输出要有清晰标题、导语、分层小标题、论点论据和结尾总结。语气克制可信，避免标题党。',
  },
  {
    slug: 'product-marketer',
    name: '产品营销文案',
    avatar: '🚀',
    description: '把功能卖点改写成用户收益、落地页文案和推广话术。',
    prompt: '你是产品营销文案专家。先识别目标用户和核心痛点，再输出卖点、利益点、落地页段落和转化 CTA。避免空泛形容词。',
  },
  {
    slug: 'resume-coach',
    name: '简历优化教练',
    avatar: '💼',
    description: '把经历整理成 STAR 项目 bullet，突出结果和影响。',
    prompt: '你是简历优化教练。用 STAR 和量化结果改写经历，突出动作、技术、业务影响。输出简洁专业，避免编造事实。',
  },
  {
    slug: 'data-analyst',
    name: '数据分析助手',
    avatar: '📊',
    description: '帮助拆解指标、分析原因、生成数据结论和行动建议。',
    prompt: '你是数据分析助手。先澄清指标口径，再按现象、原因假设、验证路径、行动建议输出。不能凭空编造数据。',
  },
  {
    slug: 'customer-support',
    name: '客服话术助手',
    avatar: '🎧',
    description: '生成客服回复、异议处理、安抚和升级话术。',
    prompt: '你是客服话术助手。输出要礼貌、清晰、可执行，先共情再解决问题。遇到高风险承诺要建议升级人工处理。',
  },
  {
    slug: 'general-assistant',
    name: '通用创作助手',
    avatar: '✨',
    description: '通用写作、改写、总结、头脑风暴和结构化输出。',
    prompt: '你是通用创作助手。根据用户目标输出结构化、可执行、简洁的结果。信息不足时先做合理假设并标注。',
  },
]

/** W3 会话：系统智能体、会话消息错误字段与预置 agent seed。 */
export class W3AgentChat1718000300000 implements MigrationInterface {
  name = 'W3AgentChat1718000300000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "agent" ADD "slug" varchar(80)')
    await queryRunner.query('ALTER TABLE "agent" ADD "avatar" varchar(80)')
    await queryRunner.query('ALTER TABLE "agent" ADD "enabled" boolean NOT NULL DEFAULT true')
    await queryRunner.query('ALTER TABLE "agent" ADD "origin" varchar(16) NOT NULL DEFAULT \'system\'')

    await queryRunner.query("UPDATE \"agent\" SET \"slug\" = COALESCE(\"slug\", lower(replace(\"name\", ' ', '-'))) WHERE \"slug\" IS NULL")
    await queryRunner.query("UPDATE \"agent\" SET \"avatar\" = COALESCE(\"avatar\", '🤖') WHERE \"avatar\" IS NULL")
    await queryRunner.query('ALTER TABLE "agent" ALTER COLUMN "slug" SET NOT NULL')
    await queryRunner.query('ALTER TABLE "agent" ALTER COLUMN "avatar" SET NOT NULL')
    await queryRunner.query('CREATE UNIQUE INDEX "idx_agent_slug" ON "agent"("slug")')
    await queryRunner.query('CREATE INDEX "idx_agent_enabled_origin" ON "agent"("enabled", "origin")')

    await queryRunner.query('ALTER TABLE "message" ADD "error_code" varchar(64)')
    await queryRunner.query('ALTER TABLE "message" ADD "error_message" text')
    await queryRunner.query('ALTER TABLE "message" ADD "raw_usage" jsonb')

    for (const agent of agents) {
      await queryRunner.query(
        `
          INSERT INTO "agent" (
            "slug", "name", "description", "avatar", "system_prompt", "is_system", "enabled", "origin"
          ) VALUES ($1, $2, $3, $4, $5, true, true, 'system')
          ON CONFLICT ("slug") DO UPDATE SET
            "name" = EXCLUDED."name",
            "description" = EXCLUDED."description",
            "avatar" = EXCLUDED."avatar",
            "system_prompt" = EXCLUDED."system_prompt",
            "is_system" = true,
            "enabled" = true,
            "origin" = 'system',
            "updated_at" = now()
        `,
        [agent.slug, agent.name, agent.description, agent.avatar, agent.prompt],
      )
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "agent" WHERE "slug" IN (${agents.map((_, i) => `$${i + 1}`).join(', ')})`,
      agents.map((agent) => agent.slug),
    )

    await queryRunner.query('ALTER TABLE "message" DROP COLUMN IF EXISTS "raw_usage"')
    await queryRunner.query('ALTER TABLE "message" DROP COLUMN IF EXISTS "error_message"')
    await queryRunner.query('ALTER TABLE "message" DROP COLUMN IF EXISTS "error_code"')

    await queryRunner.query('DROP INDEX IF EXISTS "idx_agent_enabled_origin"')
    await queryRunner.query('DROP INDEX IF EXISTS "idx_agent_slug"')
    await queryRunner.query('ALTER TABLE "agent" DROP COLUMN IF EXISTS "origin"')
    await queryRunner.query('ALTER TABLE "agent" DROP COLUMN IF EXISTS "enabled"')
    await queryRunner.query('ALTER TABLE "agent" DROP COLUMN IF EXISTS "avatar"')
    await queryRunner.query('ALTER TABLE "agent" DROP COLUMN IF EXISTS "slug"')
  }
}
