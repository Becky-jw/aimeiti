export interface AgentDto {
  id: string
  /** 系统智能体 slug, 例如 'xhs-writer' */
  slug: string
  displayName: string
  description: string
  /** 头像 emoji 或 URL */
  avatar: string
  systemPrompt: string
  /** 绑定的模型 id，为空走 chat 默认 */
  modelConfigId: string | null
  /** 用户在广场上能否选 */
  enabled: boolean
  /** 系统预置 vs 用户自定义；v1 仅 system */
  origin: 'system' | 'user'
  createdAt: string
  updatedAt: string
}

export interface UpdateAgentModelRequest {
  modelConfigId?: string | null
  enabled?: boolean
}
