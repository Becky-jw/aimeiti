import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { ErrorCodes, type ModelType, type SystemSettingsDto } from '@workbuddy/shared-types'
import { BusinessException } from '../../common/exceptions/business.exception'
import { ModelConfigService } from './model-config.service'
import { SystemSettingEntity } from './system-setting.entity'
import type { UpdateSystemSettingsDto } from './dto/update-system-settings.dto'

const CHAT_DEFAULT = 'chat_default_model_id'
const IMAGE_DEFAULT = 'image_default_model_id'

@Injectable()
export class SystemSettingsService {
  private cache: { expiresAt: number; settings: SystemSettingsDto } | null = null

  constructor(
    @InjectRepository(SystemSettingEntity)
    private readonly settingsRepo: Repository<SystemSettingEntity>,
    private readonly modelConfigService: ModelConfigService,
  ) {}

  async getSettings(): Promise<SystemSettingsDto> {
    const now = Date.now()
    if (this.cache && this.cache.expiresAt > now) return this.cache.settings

    const [chatDefaultModelId, imageDefaultModelId] = await Promise.all([
      this.getString(CHAT_DEFAULT),
      this.getString(IMAGE_DEFAULT),
    ])
    const settings = { chatDefaultModelId, imageDefaultModelId }
    this.cache = { expiresAt: now + 60_000, settings }
    return settings
  }

  async updateSettings(req: UpdateSystemSettingsDto): Promise<SystemSettingsDto> {
    if ('chatDefaultModelId' in req) {
      await this.validateDefault(req.chatDefaultModelId ?? null, 'chat')
      await this.setString(CHAT_DEFAULT, req.chatDefaultModelId ?? null)
    }
    if ('imageDefaultModelId' in req) {
      await this.validateDefault(req.imageDefaultModelId ?? null, 'image')
      await this.setString(IMAGE_DEFAULT, req.imageDefaultModelId ?? null)
    }
    this.invalidateCache()
    this.modelConfigService.invalidateCache()
    return this.getSettings()
  }

  async getDefaultModelId(type: ModelType): Promise<string | null> {
    const settings = await this.getSettings()
    return type === 'image' ? settings.imageDefaultModelId : settings.chatDefaultModelId
  }

  invalidateCache(): void {
    this.cache = null
  }

  private async getString(key: string): Promise<string | null> {
    const row = await this.settingsRepo.findOne({ where: { key } })
    return typeof row?.value === 'string' ? row.value : null
  }

  private async setString(key: string, value: string | null): Promise<void> {
    if (value === null) {
      await this.settingsRepo.delete(key)
      return
    }
    await this.settingsRepo.upsert({ key, value }, ['key'])
  }

  private async validateDefault(modelConfigId: string | null, type: ModelType): Promise<void> {
    if (!modelConfigId) return
    const model = await this.modelConfigService.getById(modelConfigId)
    if (model.type !== type) {
      throw new BusinessException(ErrorCodes.VALIDATION_FAILED, `Default ${type} model type mismatch.`)
    }
    if (!model.enabled) {
      throw new BusinessException(ErrorCodes.VALIDATION_FAILED, `Default ${type} model must be enabled.`)
    }
  }
}
