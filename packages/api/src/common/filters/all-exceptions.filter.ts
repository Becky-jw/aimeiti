import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common'
import type { Response } from 'express'
import { BusinessException } from '../exceptions/business.exception'
import { ErrorCodes } from '@workbuddy/shared-types'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name)

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()

    let status = HttpStatus.INTERNAL_SERVER_ERROR
    let code: string = ErrorCodes.INTERNAL
    let message = 'Internal server error'
    let details: unknown = undefined

    if (exception instanceof BusinessException) {
      status = exception.httpStatus
      code = exception.code
      message = exception.message
      details = exception.details
    } else if (exception instanceof HttpException) {
      status = exception.getStatus()
      const body = exception.getResponse()
      if (typeof body === 'string') {
        message = body
      } else if (body && typeof body === 'object') {
        const b = body as Record<string, unknown>
        message = (b.message as string) ?? message
        details = b
      }
      if (status === 400) code = ErrorCodes.VALIDATION_FAILED
      else if (status === 401) code = ErrorCodes.AUTH_TOKEN_INVALID
      else if (status === 403) code = ErrorCodes.AUTH_FORBIDDEN
      else if (status === 404) code = ErrorCodes.NOT_FOUND
    } else {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception))
    }

    response.status(status).json({
      statusCode: status,
      code,
      message,
      details,
      timestamp: new Date().toISOString(),
    })
  }
}
