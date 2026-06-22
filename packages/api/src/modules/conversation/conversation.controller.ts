import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { CurrentUser, type RequestUser } from '../../common/decorators/current-user.decorator'
import { ConversationService } from './conversation.service'
import { CreateConversationDto } from './dto/create-conversation.dto'

@Controller('conversations')
@UseGuards(JwtAuthGuard)
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  @Get()
  list(@CurrentUser() user: RequestUser, @Query('agentId') agentId?: string) {
    return this.conversationService.list(user.sub, agentId)
  }

  @Post()
  create(@CurrentUser() user: RequestUser, @Body() req: CreateConversationDto) {
    return this.conversationService.create(user.sub, req.agentId)
  }

  @Get(':id/messages')
  messages(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.conversationService.getMessages(user.sub, id)
  }
}
