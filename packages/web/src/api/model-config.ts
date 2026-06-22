import { apiClient } from './client'
import type {
  CreateModelConfigRequest,
  ModelConfigDto,
  SystemSettingsDto,
  TestModelConfigResponse,
  UpdateModelConfigRequest,
  UpdateSystemSettingsRequest,
} from '@workbuddy/shared-types'

export const modelConfigApi = {
  async list(): Promise<ModelConfigDto[]> {
    const { data } = await apiClient.get<ModelConfigDto[]>('/admin/model-configs')
    return data
  },

  async create(req: CreateModelConfigRequest): Promise<ModelConfigDto> {
    const { data } = await apiClient.post<ModelConfigDto>('/admin/model-configs', req)
    return data
  },

  async update(req: UpdateModelConfigRequest): Promise<ModelConfigDto> {
    const { id, ...body } = req
    const { data } = await apiClient.patch<ModelConfigDto>(`/admin/model-configs/${id}`, body)
    return data
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/admin/model-configs/${id}`)
  },

  async test(id: string): Promise<TestModelConfigResponse> {
    const { data } = await apiClient.post<TestModelConfigResponse>(`/admin/model-configs/${id}/test`)
    return data
  },

  async getSettings(): Promise<SystemSettingsDto> {
    const { data } = await apiClient.get<SystemSettingsDto>('/admin/system-settings')
    return data
  },

  async updateSettings(req: UpdateSystemSettingsRequest): Promise<SystemSettingsDto> {
    const { data } = await apiClient.patch<SystemSettingsDto>('/admin/system-settings', req)
    return data
  },
}
