import type { ModelProvider, MessageRole } from '@workbuddy/shared-types'

export interface ChatProviderMessage {
  role: MessageRole
  content: string
}

export interface ChatCompleteRequest {
  modelConfigId: string
  messages: ChatProviderMessage[]
  temperature?: number
  maxTokens?: number
}

export interface ChatUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number | null
  estimated: boolean
  raw?: unknown
}

export interface ChatCompleteResponse {
  content: string
  modelConfigId: string
  provider: ModelProvider
  modelId: string
  usage: ChatUsage
}

export type ChatProviderStreamEvent =
  | { type: 'delta'; content: string }
  | { type: 'usage'; usage: ChatUsage }

export interface ChatProviderPort {
  complete(req: ChatCompleteRequest): Promise<ChatCompleteResponse>
  stream(req: ChatCompleteRequest): AsyncIterable<ChatProviderStreamEvent>
}
