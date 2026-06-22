import { Body, Controller, Post, Res, UseGuards } from '@nestjs/common'
import type { Response } from 'express'
import { CurrentUser, type RequestUser } from '../../common/decorators/current-user.decorator'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { AiService } from './ai.service'
import { SendMessageDto } from './dto/send-message.dto'

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatStreamController {
  constructor(private readonly aiService: AiService) {}

  @Post('stream')
  async stream(
    @CurrentUser() user: RequestUser,
    @Body() req: SendMessageDto,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders?.()

    try {
      for await (const event of this.aiService.streamChat({
        userId: user.sub,
        conversationId: req.conversationId,
        agentId: req.agentId,
        content: req.content,
      })) {
        res.write(`data: ${JSON.stringify(event)}\n\n`)
      }
    } finally {
      res.end()
    }
  }
}
