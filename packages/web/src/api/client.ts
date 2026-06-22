import axios, { type AxiosInstance, AxiosError } from 'axios'
import type { ApiErrorBody } from '@workbuddy/shared-types'

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3100/api/v1'

export const apiClient: AxiosInstance = axios.create({
  baseURL,
  timeout: 20_000,
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('wb.token')
  if (token) {
    config.headers ??= {} as never
    ;(config.headers as Record<string, string>).Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (resp) => resp,
  (err: AxiosError<ApiErrorBody>) => {
    if (err.response?.status === 401 && err.response.data?.code === 'AUTH_TOKEN_INVALID') {
      // token 过期 / 无效 → 清理本地，跳登录
      localStorage.removeItem('wb.token')
      if (typeof window !== 'undefined' && window.location.hash !== '#/login') {
        window.location.hash = '#/login'
      }
    }
    return Promise.reject(err)
  },
)

/** 统一抽消息出来给 UI 提示 */
export function readApiError(err: unknown): { code: string; message: string } {
  if (err instanceof AxiosError && err.response?.data) {
    const body = err.response.data as ApiErrorBody
    return { code: body.code ?? 'INTERNAL', message: body.message ?? '未知错误' }
  }
  if (err instanceof Error) return { code: 'INTERNAL', message: err.message }
  return { code: 'INTERNAL', message: '未知错误' }
}
