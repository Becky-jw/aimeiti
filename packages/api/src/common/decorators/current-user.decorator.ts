import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'
import type { JwtPayload } from '@workbuddy/shared-types'

export interface RequestUser extends JwtPayload {}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestUser => {
    const req = ctx.switchToHttp().getRequest<Request & { user?: RequestUser }>()
    if (!req.user) {
      throw new Error('CurrentUser used without auth guard — JWT payload missing on request.')
    }
    return req.user
  },
)
