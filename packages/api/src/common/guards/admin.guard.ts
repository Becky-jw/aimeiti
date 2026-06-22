import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import type { Request } from 'express'
import { BusinessException } from '../exceptions/business.exception'
import type { RequestUser } from '../decorators/current-user.decorator'

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request & { user?: RequestUser }>()
    if (req.user?.role !== 'admin') {
      throw BusinessException.forbidden('Admin permission required.')
    }
    return true
  }
}
