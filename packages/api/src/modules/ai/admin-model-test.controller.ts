import { Controller, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common'
import type { TestModelConfigResponse } from '@workbuddy/shared-types'
import { AdminGuard } from '../../common/guards/admin.guard'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { OpenAICompatibleAdapter } from './adapters/openai-compatible.adapter'

@Controller('admin/model-configs')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminModelTestController {
  constructor(private readonly adapter: OpenAICompatibleAdapter) {}

  @Post(':id/test')
  async testModel(@Param('id', ParseUUIDPipe) id: string): Promise<TestModelConfigResponse> {
    const startedAt = Date.now()
    const response = await this.adapter.complete({
      modelConfigId: id,
      messages: [
        { role: 'system', content: 'You are a connection test. Reply with ok.' },
        { role: 'user', content: 'Reply with ok.' },
      ],
      temperature: 0,
      maxTokens: 8,
    })

    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
      modelId: response.modelId,
      usage: {
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
        totalTokens: response.usage.totalTokens,
      },
    }
  }
}
