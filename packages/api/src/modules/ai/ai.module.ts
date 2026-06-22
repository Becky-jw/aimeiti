import { Module } from '@nestjs/common'
import { AgentModule } from '../agent/agent.module'
import { BillingModule } from '../billing/billing.module'
import { ConversationModule } from '../conversation/conversation.module'
import { ModelConfigModule } from '../model-config/model-config.module'
import { AdminModelTestController } from './admin-model-test.controller'
import { AiController } from './ai.controller'
import { AiService } from './ai.service'
import { AIRoutingService } from './ai-routing.service'
import { ChatStreamController } from './chat-stream.controller'
import { OpenAICompatibleAdapter } from './adapters/openai-compatible.adapter'

@Module({
  imports: [ModelConfigModule, BillingModule, AgentModule, ConversationModule],
  controllers: [AiController, ChatStreamController, AdminModelTestController],
  providers: [AiService, AIRoutingService, OpenAICompatibleAdapter],
  exports: [AiService, AIRoutingService, OpenAICompatibleAdapter],
})
export class AiModule {}
