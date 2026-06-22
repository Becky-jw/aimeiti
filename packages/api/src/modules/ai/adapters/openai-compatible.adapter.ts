import { Injectable } from '@nestjs/common'
import OpenAI from 'openai'
import { ErrorCodes } from '@workbuddy/shared-types'
import { BusinessException } from '../../../common/exceptions/business.exception'
import { ModelConfigService } from '../../model-config/model-config.service'
import type { ChatCompleteRequest, ChatCompleteResponse, ChatProviderPort, ChatProviderStreamEvent } from '../ports/chat-provider.port'

@Injectable()
export class OpenAICompatibleAdapter implements ChatProviderPort {
  constructor(private readonly modelConfigService: ModelConfigService) {}

  async complete(req: ChatCompleteRequest): Promise<ChatCompleteResponse> {
    const config = await this.modelConfigService.getEnabledById(req.modelConfigId)
    const client = new OpenAI({
      apiKey: this.modelConfigService.decryptApiKey(config),
      baseURL: config.baseUrl,
      timeout: 30_000,
    })

    const call = async () =>
      client.chat.completions.create({
        model: config.modelId,
        messages: req.messages,
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 512,
      })

    try {
      const response = await this.withSingleRetry(call)
      const content = response.choices[0]?.message?.content ?? ''
      const usage = response.usage
      if (!usage) {
        throw new BusinessException(
          ErrorCodes.MODEL_UPSTREAM_ERROR,
          'Model response did not include usage, cannot bill safely.',
          502,
        )
      }

      return {
        content,
        modelConfigId: config.id,
        provider: config.provider,
        modelId: config.modelId,
        usage: {
          promptTokens: usage.prompt_tokens ?? 0,
          completionTokens: usage.completion_tokens ?? 0,
          totalTokens: usage.total_tokens ?? null,
          estimated: false,
          raw: usage,
        },
      }
    } catch (err) {
      if (err instanceof BusinessException) throw err
      throw new BusinessException(
        ErrorCodes.MODEL_UPSTREAM_ERROR,
        'Model provider request failed. Check model configuration or try again later.',
        502,
      )
    }
  }

  async *stream(req: ChatCompleteRequest): AsyncIterable<ChatProviderStreamEvent> {
    const config = await this.modelConfigService.getEnabledById(req.modelConfigId)
    const client = new OpenAI({
      apiKey: this.modelConfigService.decryptApiKey(config),
      baseURL: config.baseUrl,
      timeout: 60_000,
    })

    try {
      const stream = await client.chat.completions.create({
        model: config.modelId,
        messages: req.messages,
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 512,
        stream: true,
        stream_options: { include_usage: true },
      })

      let finalUsage: ChatProviderStreamEvent | null = null
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content
        if (delta) yield { type: 'delta', content: delta }
        if (chunk.usage) {
          finalUsage = {
            type: 'usage',
            usage: {
              promptTokens: chunk.usage.prompt_tokens ?? 0,
              completionTokens: chunk.usage.completion_tokens ?? 0,
              totalTokens: chunk.usage.total_tokens ?? null,
              estimated: false,
              raw: chunk.usage,
            },
          }
        }
      }

      if (!finalUsage) {
        throw new BusinessException(
          ErrorCodes.MODEL_UPSTREAM_ERROR,
          'Model stream did not include usage, cannot bill safely.',
          502,
        )
      }
      yield finalUsage
    } catch (err) {
      if (err instanceof BusinessException) throw err
      throw new BusinessException(
        ErrorCodes.MODEL_UPSTREAM_ERROR,
        'Model provider stream failed. Check model configuration or try again later.',
        502,
      )
    }
  }

  private async withSingleRetry<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call()
    } catch (err) {
      if (!this.isRetryable(err)) throw err
      return call()
    }
  }

  private isRetryable(err: unknown): boolean {
    const status = typeof err === 'object' && err && 'status' in err ? Number(err.status) : 0
    return status === 429 || status >= 500 || status === 0
  }
}
