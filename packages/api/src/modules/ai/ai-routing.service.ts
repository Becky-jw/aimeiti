import { Injectable } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { DataSource } from 'typeorm'
import { ErrorCodes, type ModelType } from '@workbuddy/shared-types'
import { BusinessException } from '../../common/exceptions/business.exception'
import { ModelConfigEntity } from '../model-config/model-config.entity'
import { ModelConfigService } from '../model-config/model-config.service'
import { SystemSettingsService } from '../model-config/system-settings.service'

export interface RoutingContext {
  scene: ModelType
  agentId?: string | null
}

@Injectable()
export class AIRoutingService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly modelConfigService: ModelConfigService,
    private readonly systemSettingsService: SystemSettingsService,
  ) {}

  async resolve(ctx: RoutingContext): Promise<ModelConfigEntity> {
    const agentModelId = ctx.agentId ? await this.resolveAgentModelConfigId(ctx.agentId) : null
    if (agentModelId) return this.modelConfigService.getEnabledById(agentModelId)

    const defaultModelId = await this.systemSettingsService.getDefaultModelId(ctx.scene)
    if (defaultModelId) return this.modelConfigService.getEnabledById(defaultModelId)

    return this.modelConfigService.findFirstEnabled(ctx.scene)
  }

  private async resolveAgentModelConfigId(agentId: string): Promise<string | null> {
    const rows = await this.dataSource.query(
      'SELECT model_config_id FROM "agent" WHERE "id" = $1 LIMIT 1',
      [agentId],
    ) as Array<{ model_config_id: string | null }>
    if (!rows.length) throw new BusinessException(ErrorCodes.NOT_FOUND, 'Agent not found.', 404)
    return rows[0]?.model_config_id ?? null
  }
}
