import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { ErrorCodes, type AgentDto } from '@workbuddy/shared-types'
import { BusinessException } from '../../common/exceptions/business.exception'
import { ModelConfigService } from '../model-config/model-config.service'
import { AgentEntity } from './agent.entity'
import type { UpdateAgentModelDto } from './dto/update-agent-model.dto'

@Injectable()
export class AgentService {
  constructor(
    @InjectRepository(AgentEntity)
    private readonly agentRepo: Repository<AgentEntity>,
    private readonly modelConfigService: ModelConfigService,
  ) {}

  async listPublic(): Promise<AgentDto[]> {
    const rows = await this.agentRepo.find({
      where: { enabled: true, origin: 'system' },
      order: { createdAt: 'ASC' },
    })
    return rows.map((row) => this.toDto(row))
  }

  async listAdmin(): Promise<AgentDto[]> {
    const rows = await this.agentRepo.find({ order: { createdAt: 'ASC' } })
    return rows.map((row) => this.toDto(row))
  }

  async getEnabledSystemAgent(id: string): Promise<AgentEntity> {
    const row = await this.agentRepo.findOne({ where: { id, enabled: true, origin: 'system' } })
    if (!row) throw BusinessException.notFound('Agent not found.')
    return row
  }

  async updateAdmin(id: string, req: UpdateAgentModelDto): Promise<AgentDto> {
    const row = await this.agentRepo.findOne({ where: { id } })
    if (!row) throw BusinessException.notFound('Agent not found.')
    if (row.origin !== 'system') {
      throw new BusinessException(ErrorCodes.VALIDATION_FAILED, 'Only system agents can be configured in v1.')
    }

    if ('modelConfigId' in req) {
      if (req.modelConfigId) {
        const model = await this.modelConfigService.getById(req.modelConfigId)
        if (!model.enabled || model.type !== 'chat') {
          throw new BusinessException(ErrorCodes.VALIDATION_FAILED, 'Agent can only bind enabled chat models.')
        }
        row.modelConfigId = req.modelConfigId
      } else {
        row.modelConfigId = null
      }
    }
    if (req.enabled !== undefined) row.enabled = req.enabled

    return this.toDto(await this.agentRepo.save(row))
  }

  toDto(row: AgentEntity): AgentDto {
    return {
      id: row.id,
      slug: row.slug,
      displayName: row.name,
      description: row.description ?? '',
      avatar: row.avatar,
      systemPrompt: row.systemPrompt,
      modelConfigId: row.modelConfigId,
      enabled: row.enabled,
      origin: row.origin,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }
  }
}
