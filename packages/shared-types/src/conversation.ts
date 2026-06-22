export type MessageRole = 'system' | 'user' | 'assistant'

export interface ConversationDto {
  id: string
  agentId: string
  title: string
  /** 最近一次活动的时间戳，用于排序 */
  lastActiveAt: string
  createdAt: string
}

export interface MessageDto {
  id: string
  conversationId: string
  role: MessageRole
  content: string
  /** assistant 消息上是否有错；client 看到 errorMessage 时不要再重发 */
  errorMessage: string | null
  /** 已计费的 usage（assistant 消息上才有） */
  promptTokens: number | null
  completionTokens: number | null
  modelConfigId: string | null
  createdAt: string
}

export interface SendMessageRequest {
  conversationId?: string
  agentId: string
  content: string
}

export interface CreateConversationRequest {
  agentId: string
}

export interface ConversationMessagesResponse {
  conversation: ConversationDto
  messages: MessageDto[]
}

/** SSE 流事件 — 客户端解析这套事件名 */
export type ChatStreamEvent =
  | { type: 'conversation'; conversationId: string }
  | { type: 'message'; messageId: string; role: MessageRole }
  | { type: 'delta'; content: string }
  | { type: 'usage'; promptTokens: number; completionTokens: number; balanceAfter: number }
  | { type: 'done' }
  | { type: 'error'; code: string; message: string }
