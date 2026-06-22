export type ModelType = 'chat' | 'image'

export type ModelProvider = 'openai-compatible'

export interface ModelConfigDto {
  id: string
  name: string
  /** 给用户看的显示名 */
  displayName: string
  type: ModelType
  provider: ModelProvider
  baseUrl: string
  /** 脱敏后的 key, 例如 sk-***1234；只读 */
  maskedApiKey: string
  /** 真实模型 id，传给 OpenAI 兼容 API */
  modelId: string
  inputPricePer1kTokens: number
  outputPricePer1kTokens: number
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateModelConfigRequest {
  name: string
  displayName: string
  type: ModelType
  provider: ModelProvider
  baseUrl: string
  apiKey: string
  modelId: string
  inputPricePer1kTokens: number
  outputPricePer1kTokens: number
  enabled?: boolean
}

export interface UpdateModelConfigRequest extends Partial<CreateModelConfigRequest> {
  id: string
}

/** 系统场景 → 默认模型 id 的映射 */
export interface SystemSettingsDto {
  chatDefaultModelId: string | null
  imageDefaultModelId: string | null
}

export interface UpdateSystemSettingsRequest {
  chatDefaultModelId?: string | null
  imageDefaultModelId?: string | null
}

export interface TestModelConfigResponse {
  ok: boolean
  latencyMs: number
  modelId: string
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number | null
  }
}

export interface ChatCompleteSmokeRequest {
  message: string
  agentId?: string | null
}

export interface ChatCompleteSmokeResponse {
  content: string
  modelConfigId: string
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number | null
    cost: number
    balanceAfter: number
  }
}
