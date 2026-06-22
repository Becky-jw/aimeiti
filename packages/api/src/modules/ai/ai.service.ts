import { Injectable } from '@nestjs/common'
import { ErrorCodes, type ChatStreamEvent, type ChatCompleteSmokeResponse } from '@workbuddy/shared-types'
import { BusinessException } from '../../common/exceptions/business.exception'
import { AgentService } from '../agent/agent.service'
import { BillingService } from '../billing/billing.service'
import { ConversationService } from '../conversation/conversation.service'
import { AIRoutingService } from './ai-routing.service'
import { OpenAICompatibleAdapter } from './adapters/openai-compatible.adapter'

@Injectable()
export class AiService {
  constructor(
    private readonly routing: AIRoutingService,
    private readonly adapter: OpenAICompatibleAdapter,
    private readonly billing: BillingService,
    private readonly agentService: AgentService,
    private readonly conversationService: ConversationService,
  ) {}

  async completeChat(args: {
    userId: string
    message: string
    agentId?: string | null
  }): Promise<ChatCompleteSmokeResponse> {
    const model = await this.routing.resolve({ scene: 'chat', agentId: args.agentId })
    await this.billing.preCheck(args.userId, 1)

    const response = await this.adapter.complete({
      modelConfigId: model.id,
      messages: [{ role: 'user', content: args.message }],
    })

    const cost = this.calculateCost({
      promptTokens: response.usage.promptTokens,
      completionTokens: response.usage.completionTokens,
      inputPricePer1kTokens: model.inputPricePer1kTokens,
      outputPricePer1kTokens: model.outputPricePer1kTokens,
    })

    let balanceAfter = await this.billing.getBalance(args.userId)
    if (cost > 0) {
      const charged = await this.billing.writeLedger({
        userId: args.userId,
        type: 'consume',
        delta: -cost,
        context: {
          feature: 'ai.chat.complete',
          model_config_id: model.id,
          model_id: model.modelId,
          provider: model.provider,
          prompt_tokens: response.usage.promptTokens,
          completion_tokens: response.usage.completionTokens,
          total_tokens: response.usage.totalTokens,
          usage_estimated: response.usage.estimated,
          unit: 'points',
        },
      })
      balanceAfter = charged.balanceAfter
    }

    return {
      content: response.content,
      modelConfigId: model.id,
      usage: {
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
        totalTokens: response.usage.totalTokens,
        cost,
        balanceAfter,
      },
    }
  }

  async *streamChat(args: {
    userId: string
    conversationId?: string
    agentId: string
    content: string
  }): AsyncIterable<ChatStreamEvent> {
    const agent = await this.agentService.getEnabledSystemAgent(args.agentId)
    const model = await this.routing.resolve({ scene: 'chat', agentId: agent.id })
    await this.billing.preCheck(args.userId, 1)

    const conversation = args.conversationId
      ? await this.conversationService.getOwned(args.userId, args.conversationId)
      : { id: (await this.conversationService.create(args.userId, agent.id)).id, agentId: agent.id }

    if (conversation.agentId !== agent.id) {
      throw BusinessException.forbidden('Conversation does not belong to this agent.')
    }

    yield { type: 'conversation', conversationId: conversation.id }

    const existing = await this.conversationService.getMessages(args.userId, conversation.id)
    const isFirstUserMessage = existing.filter((message) => message.role === 'user').length === 0
    await this.conversationService.createMessage({
      userId: args.userId,
      conversationId: conversation.id,
      role: 'user',
      content: args.content,
    })

    if (isFirstUserMessage) {
      await this.conversationService.touchConversationTitle(conversation.id, args.content)
    }

    const assistant = await this.conversationService.createMessage({
      userId: args.userId,
      conversationId: conversation.id,
      role: 'assistant',
      content: '',
      modelConfigId: model.id,
    })
    yield { type: 'message', messageId: assistant.id, role: 'assistant' }

    const history = existing
      .filter((message) => !message.errorMessage && message.content.trim())
      .slice(-20)
      .map((message) => ({ role: message.role, content: message.content }))

    let content = ''
    try {
      let promptTokens = 0
      let completionTokens = 0
      let totalTokens: number | null = null
      let rawUsage: Record<string, unknown> | null = null
      let usageEstimated = false

      for await (const event of this.adapter.stream({
        modelConfigId: model.id,
        messages: [
          { role: 'system', content: agent.systemPrompt },
          ...history,
          { role: 'user', content: args.content },
        ],
      })) {
        if (event.type === 'delta') {
          content += event.content
          yield { type: 'delta', content: event.content }
        } else {
          promptTokens = event.usage.promptTokens
          completionTokens = event.usage.completionTokens
          totalTokens = event.usage.totalTokens
          rawUsage = event.usage.raw && typeof event.usage.raw === 'object'
            ? event.usage.raw as Record<string, unknown>
            : null
          usageEstimated = event.usage.estimated
        }
      }

      if (!promptTokens && !completionTokens) {
        throw new BusinessException(
          ErrorCodes.MODEL_UPSTREAM_ERROR,
          'Model stream did not include billable usage.',
          502,
        )
      }

      const cost = this.calculateCost({
        promptTokens,
        completionTokens,
        inputPricePer1kTokens: model.inputPricePer1kTokens,
        outputPricePer1kTokens: model.outputPricePer1kTokens,
      })

      let balanceAfter = await this.billing.getBalance(args.userId)
      if (cost > 0) {
        const charged = await this.billing.writeLedger({
          userId: args.userId,
          type: 'consume',
          delta: -cost,
          context: {
            feature: 'ai.chat.stream',
            conversation_id: conversation.id,
            message_id: assistant.id,
            agent_id: agent.id,
            model_config_id: model.id,
            model_id: model.modelId,
            provider: model.provider,
            prompt_tokens: promptTokens,
            completion_tokens: completionTokens,
            total_tokens: totalTokens,
            usage_estimated: usageEstimated,
            unit: 'points',
          },
        })
        balanceAfter = charged.balanceAfter
      }

      await this.conversationService.updateAssistantSuccess({
        messageId: assistant.id,
        content,
        modelConfigId: model.id,
        promptTokens,
        completionTokens,
        tokenCost: cost,
        rawUsage,
      })
      await this.conversationService.touchConversation(conversation.id)
      yield { type: 'usage', promptTokens, completionTokens, balanceAfter }
      yield { type: 'done' }
    } catch (err) {
      const code = err instanceof BusinessException ? err.code : ErrorCodes.INTERNAL
      const message = err instanceof BusinessException
        ? err.message
        : 'Chat generation failed. Please try again later.'
      await this.conversationService.updateAssistantError({
        messageId: assistant.id,
        content,
        errorCode: code,
        errorMessage: message,
      })
      await this.conversationService.touchConversation(conversation.id)
      yield { type: 'error', code, message }
    }
  }

  calculateCost(args: {
    promptTokens: number
    completionTokens: number
    inputPricePer1kTokens: number
    outputPricePer1kTokens: number
  }): number {
    const input = args.promptTokens * args.inputPricePer1kTokens
    const output = args.completionTokens * args.outputPricePer1kTokens
    return Math.ceil((input + output) / 1000)
  }
}
