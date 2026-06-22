import { apiClient } from './client'
import type { ConversationDto, CreateConversationRequest, MessageDto } from '@workbuddy/shared-types'

export const conversationsApi = {
  async list(agentId?: string): Promise<ConversationDto[]> {
    const { data } = await apiClient.get<ConversationDto[]>('/conversations', {
      params: agentId ? { agentId } : undefined,
    })
    return data
  },

  async create(req: CreateConversationRequest): Promise<ConversationDto> {
    const { data } = await apiClient.post<ConversationDto>('/conversations', req)
    return data
  },

  async messages(conversationId: string): Promise<MessageDto[]> {
    const { data } = await apiClient.get<MessageDto[]>(`/conversations/${conversationId}/messages`)
    return data
  },
}
