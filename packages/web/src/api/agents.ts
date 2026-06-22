import { apiClient } from './client'
import type { AgentDto, UpdateAgentModelRequest } from '@workbuddy/shared-types'

export const agentsApi = {
  async list(): Promise<AgentDto[]> {
    const { data } = await apiClient.get<AgentDto[]>('/agents')
    return data
  },

  async listAdmin(): Promise<AgentDto[]> {
    const { data } = await apiClient.get<AgentDto[]>('/admin/agents')
    return data
  },

  async updateModel(id: string, req: UpdateAgentModelRequest): Promise<AgentDto> {
    const { data } = await apiClient.patch<AgentDto>(`/admin/agents/${id}/model`, req)
    return data
  },
}
