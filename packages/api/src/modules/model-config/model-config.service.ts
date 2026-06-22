import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { ErrorCodes, type ModelConfigDto, type ModelType } from '@workbuddy/shared-types'
import { BusinessException } from '../../common/exceptions/business.exception'
import { EncryptionService } from '../../common/security/encryption.service'
import { ModelConfigEntity } from './model-config.entity'
import { SystemSettingEntity } from './system-setting.entity'
import type { CreateModelConfigDto } from './dto/create-model-config.dto'
import type { UpdateModelConfigDto } from './dto/update-model-config.dto'

@Injectable()
export class ModelConfigService {
  private cache: { expiresAt: number; rows: ModelConfigEntity[] } | null = null

  constructor(
    @InjectRepository(ModelConfigEntity)
    private readonly modelRepo: Repository<ModelConfigEntity>,
    @InjectRepository(SystemSettingEntity)
    private readonly settingsRepo: Repository<SystemSettingEntity>,
    private readonly encryption: EncryptionService,
  ) {}

  async listAdmin(): Promise<ModelConfigDto[]> {
    const rows = await this.modelRepo.find({ order: { createdAt: 'DESC' } })
    return rows.map((row) => this.toDto(row))
  }

  async create(req: CreateModelConfigDto): Promise<ModelConfigDto> {
    const apiKey = req.apiKey.trim()
    if (!apiKey) throw this.invalid('API key is required.')

    const row = this.modelRepo.create({
      name: req.name.trim(),
      displayName: req.displayName.trim(),
      type: req.type,
      provider: req.provider,
      baseUrl: req.baseUrl.trim().replace(/\/+$/, ''),
      apiKeyEncrypted: this.encryption.encrypt(apiKey),
      apiKeyHint: this.encryption.hint(apiKey),
      modelId: req.modelId.trim(),
      inputPricePer1kTokens: req.inputPricePer1kTokens,
      outputPricePer1kTokens: req.outputPricePer1kTokens,
      enabled: req.enabled ?? false,
    })
    const saved = await this.modelRepo.save(row)
    this.invalidateCache()
    return this.toDto(saved)
  }

  async update(id: string, req: UpdateModelConfigDto): Promise<ModelConfigDto> {
    const row = await this.getById(id)

    if (req.name !== undefined) row.name = req.name.trim()
    if (req.displayName !== undefined) row.displayName = req.displayName.trim()
    if (req.type !== undefined) row.type = req.type
    if (req.provider !== undefined) row.provider = req.provider
    if (req.baseUrl !== undefined) row.baseUrl = req.baseUrl.trim().replace(/\/+$/, '')
    if (req.modelId !== undefined) row.modelId = req.modelId.trim()
    if (req.inputPricePer1kTokens !== undefined) {
      row.inputPricePer1kTokens = req.inputPricePer1kTokens
    }
    if (req.outputPricePer1kTokens !== undefined) {
      row.outputPricePer1kTokens = req.outputPricePer1kTokens
    }
    if (req.enabled !== undefined) row.enabled = req.enabled
    if (req.apiKey !== undefined) {
      const apiKey = req.apiKey.trim()
      if (!apiKey) throw this.invalid('API key cannot be blank.')
      row.apiKeyEncrypted = this.encryption.encrypt(apiKey)
      row.apiKeyHint = this.encryption.hint(apiKey)
    }

    const saved = await this.modelRepo.save(row)
    this.invalidateCache()
    return this.toDto(saved)
  }

  async delete(id: string): Promise<void> {
    await this.getById(id)
    const defaults = await this.settingsRepo.findBy([
      { key: 'chat_default_model_id' },
      { key: 'image_default_model_id' },
    ])
    const isDefault = defaults.some((setting) => setting.value === id)
    if (isDefault) throw this.invalid('Cannot delete a model that is configured as a system default.')

    await this.modelRepo.delete(id)
    this.invalidateCache()
  }

  async getById(id: string): Promise<ModelConfigEntity> {
    const row = await this.modelRepo.findOne({ where: { id } })
    if (!row) throw BusinessException.notFound('Model config not found.')
    return row
  }

  async getEnabledById(id: string): Promise<ModelConfigEntity> {
    const row = await this.modelRepo.findOne({ where: { id, enabled: true } })
    if (!row) throw this.notAvailable()
    return row
  }

  async findFirstEnabled(type: ModelType): Promise<ModelConfigEntity> {
    const cached = await this.enabledCache()
    const row = cached.find((item) => item.type === type && item.enabled)
    if (!row) throw this.notAvailable()
    return row
  }

  async listEnabled(type?: ModelType): Promise<ModelConfigEntity[]> {
    const cached = await this.enabledCache()
    return cached.filter((row) => row.enabled && (!type || row.type === type))
  }

  decryptApiKey(row: ModelConfigEntity): string {
    if (!row.apiKeyEncrypted) throw this.notAvailable()
    return this.encryption.decrypt(row.apiKeyEncrypted)
  }

  toDto(row: ModelConfigEntity): ModelConfigDto {
    return {
      id: row.id,
      name: row.name,
      displayName: row.displayName,
      type: row.type,
      provider: row.provider,
      baseUrl: row.baseUrl,
      maskedApiKey: this.encryption.maskFromHint(row.apiKeyHint),
      modelId: row.modelId,
      inputPricePer1kTokens: row.inputPricePer1kTokens,
      outputPricePer1kTokens: row.outputPricePer1kTokens,
      enabled: row.enabled,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }
  }

  invalidateCache(): void {
    this.cache = null
  }

  private async enabledCache(): Promise<ModelConfigEntity[]> {
    const now = Date.now()
    if (this.cache && this.cache.expiresAt > now) return this.cache.rows
    const rows = await this.modelRepo.find({ order: { createdAt: 'ASC' } })
    this.cache = { expiresAt: now + 60_000, rows }
    return rows
  }

  private invalid(message: string): BusinessException {
    return new BusinessException(ErrorCodes.VALIDATION_FAILED, message)
  }

  private notAvailable(): BusinessException {
    return new BusinessException(ErrorCodes.MODEL_NOT_AVAILABLE, 'Model is not available.', 400)
  }
}
