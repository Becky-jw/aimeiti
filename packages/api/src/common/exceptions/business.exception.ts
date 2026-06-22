import { HttpException, HttpStatus } from '@nestjs/common'
import { ErrorCodes, type ErrorCode } from '@workbuddy/shared-types'

/**
 * 业务侧抛错统一走这个，全局 filter 翻译成 ApiErrorBody。
 * code 必须是 ErrorCodes 里登记过的常量（前后端共享）。
 */
export class BusinessException extends HttpException {
  public readonly code: ErrorCode
  public readonly details?: unknown

  constructor(code: ErrorCode, message: string, status: number = HttpStatus.BAD_REQUEST, details?: unknown) {
    super({ code, message, details }, status)
    this.code = code
    this.details = details
  }

  /** 暴露 HTTP 状态码（HttpException.status 是 private，所以走 getStatus()） */
  get httpStatus(): number {
    return this.getStatus()
  }

  static insufficientBalance(): BusinessException {
    return new BusinessException(
      ErrorCodes.BILLING_INSUFFICIENT_BALANCE,
      'Token balance is insufficient. Contact administrator to recharge.',
      HttpStatus.PAYMENT_REQUIRED,
    )
  }

  static invalidCredentials(): BusinessException {
    return new BusinessException(
      ErrorCodes.AUTH_INVALID_CREDENTIALS,
      'Invalid email or password.',
      HttpStatus.UNAUTHORIZED,
    )
  }

  static emailExists(): BusinessException {
    return new BusinessException(
      ErrorCodes.AUTH_EMAIL_EXISTS,
      'Email already registered.',
      HttpStatus.CONFLICT,
    )
  }

  static forbidden(message = 'Forbidden'): BusinessException {
    return new BusinessException(ErrorCodes.AUTH_FORBIDDEN, message, HttpStatus.FORBIDDEN)
  }

  static notFound(message = 'Not found'): BusinessException {
    return new BusinessException(ErrorCodes.NOT_FOUND, message, HttpStatus.NOT_FOUND)
  }
}
