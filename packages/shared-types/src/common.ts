/** 业务错误标准结构，对应后端 BusinessException */
export interface ApiErrorBody {
  statusCode: number
  code: string
  message: string
  details?: unknown
  timestamp: string
}

export interface ApiSuccessEnvelope<T> {
  data: T
  /** ms 服务器响应时间 */
  serverTime: number
}

/** 标准错误码，前后端共享 */
export const ErrorCodes = {
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  AUTH_EMAIL_EXISTS: 'AUTH_EMAIL_EXISTS',
  AUTH_TOKEN_INVALID: 'AUTH_TOKEN_INVALID',
  AUTH_FORBIDDEN: 'AUTH_FORBIDDEN',
  BILLING_INSUFFICIENT_BALANCE: 'BILLING_INSUFFICIENT_BALANCE',
  MODEL_NOT_AVAILABLE: 'MODEL_NOT_AVAILABLE',
  MODEL_UPSTREAM_ERROR: 'MODEL_UPSTREAM_ERROR',
  CONTENT_DUPLICATE_URL: 'CONTENT_DUPLICATE_URL',
  CONTENT_PLATFORM_UNSUPPORTED: 'CONTENT_PLATFORM_UNSUPPORTED',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL: 'INTERNAL',
} as const

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes]
