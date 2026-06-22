import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AgentModule } from '../agent/agent.module'
import { ConversationController } from './conversation.controller'
import { ConversationEntity } from './conversation.entity'
import { ConversationService } from './conversation.service'
import { MessageEntity } from './message.entity'

@Module({
  imports: [TypeOrmModule.forFeature([ConversationEntity, MessageEntity]), AgentModule],
  controllers: [ConversationController],
  providers: [ConversationService],
  exports: [ConversationService, TypeOrmModule],
})
export class ConversationModule {}
