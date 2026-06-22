import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { CurrentUser, type RequestUser } from '../../common/decorators/current-user.decorator'
import { AiService } from './ai.service'
import { ChatCompleteDto } from './dto/chat-complete.dto'

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat/complete')
  completeChat(@CurrentUser() user: RequestUser, @Body() req: ChatCompleteDto) {
    return this.aiService.completeChat({
      userId: user.sub,
      message: req.message,
      agentId: req.agentId ?? null,
    })
  }
}
