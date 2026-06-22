import { apiClient } from './client'
import type {
  AuthTokenResponse,
  LoginRequest,
  RegisterRequest,
  UserDto,
} from '@workbuddy/shared-types'

export const authApi = {
  async register(req: RegisterRequest): Promise<AuthTokenResponse> {
    const { data } = await apiClient.post<AuthTokenResponse>('/auth/register', req)
    return data
  },
  async login(req: LoginRequest): Promise<AuthTokenResponse> {
    const { data } = await apiClient.post<AuthTokenResponse>('/auth/login', req)
    return data
  },
  async me(): Promise<UserDto> {
    const { data } = await apiClient.get<UserDto>('/users/me')
    return data
  },
}
