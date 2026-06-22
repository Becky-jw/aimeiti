import { Controller, Get, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { CurrentUser, type RequestUser } from '../../common/decorators/current-user.decorator'
import { UserService } from './user.service'
import { BusinessException } from '../../common/exceptions/business.exception'

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('me')
  async me(@CurrentUser() user: RequestUser) {
    const u = await this.userService.findById(user.sub)
    if (!u) throw BusinessException.notFound('User not found')
    return this.userService.toDto(u)
  }
}
