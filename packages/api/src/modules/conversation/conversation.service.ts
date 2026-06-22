import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import type { ConversationDto, MessageDto, MessageRole } from '@workbuddy/shared-types'
import { BusinessException } from '../../common/exceptions/business.exception'
import { AgentService } from '../agent/agent.service'
import { ConversationEntity } from './conversation.entity'
import { MessageEntity } from './message.entity'

@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversationRepo: Repository<ConversationEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepo: Repository<MessageEntity>,
    private readonly agentService: AgentService,
  ) {}

  async list(userId: string, agentId?: string): Promise<ConversationDto[]> {
    const rows = await this.conversationRepo.find({
      where: { userId, ...(agentId ? { agentId } : {}) },
      order: { updatedAt: 'DESC' },
    })
    return rows.map((row) => this.toConversationDto(row))
  }

  async create(userId: string, agentId: string): Promise<ConversationDto> {
    await this.agentService.getEnabledSystemAgent(agentId)
    const row = await this.conversationRepo.save(
      this.conversationRepo.create({ userId, agentId, title: '新会话' }),
    )
    return this.toConversationDto(row)
  }

  async getOwned(userId: string, id: string): Promise<ConversationEntity> {
    const row = await this.conversationRepo.findOne({ where: { id, userId } })
    if (!row) throw BusinessException.notFound('Conversation not found.')
    return row
  }

  async getMessages(userId: string, conversationId: string): Promise<MessageDto[]> {
    await this.getOwned(userId, conversationId)
    const rows = await this.messageRepo.find({ where: { userId, conversationId }, order: { createdAt: 'ASC' } })
    return rows.map((row) => this.toMessageDto(row))
  }

  async createMessage(args: {
    userId: string
    conversationId: string
    role: MessageRole
    content: string
    modelConfigId?: string | null
  }): Promise<MessageEntity> {
    return this.messageRepo.save(
      this.messageRepo.create({
        userId: args.userId,
        conversationId: args.conversationId,
        role: args.role,
        content: args.content,
        modelConfigId: args.modelConfigId ?? null,
      }),
    )
  }

  async updateAssistantSuccess(args: {
    messageId: string
    content: string
    modelConfigId: string
    promptTokens: number
    completionTokens: number
    tokenCost: number
    rawUsage: Record<string, unknown> | null
  }): Promise<void> {
    const message = await this.messageRepo.findOne({ where: { id: args.messageId } })
    if (!message) throw BusinessException.notFound('Message not found.')
    message.content = args.content
    message.modelConfigId = args.modelConfigId
    message.promptTokens = args.promptTokens
    message.completionTokens = args.completionTokens
    message.tokenCost = args.tokenCost
    message.rawUsage = args.rawUsage
    message.errorCode = null
    message.errorMessage = null
    await this.messageRepo.save(message)
  }

  async updateAssistantError(args: {
    messageId: string
    content: string
    errorCode: string
    errorMessage: string
  }): Promise<void> {
    await this.messageRepo.update(args.messageId, {
      content: args.content,
      errorCode: args.errorCode,
      errorMessage: args.errorMessage,
    })
  }

  async touchConversationTitle(conversationId: string, firstUserContent: string): Promise<void> {
    const title = firstUserContent.trim().replace(/\s+/g, ' ').slice(0, 48) || '新会话'
    await this.conversationRepo.update(conversationId, { title, updatedAt: new Date() })
  }

  async touchConversation(conversationId: string): Promise<void> {
    await this.conversationRepo.update(conversationId, { updatedAt: new Date() })
  }

  toConversationDto(row: ConversationEntity): ConversationDto {
    return {
      id: row.id,
      agentId: row.agentId ?? '',
      title: row.title,
      lastActiveAt: row.updatedAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    }
  }

  toMessageDto(row: MessageEntity): MessageDto {
    return {
      id: row.id,
      conversationId: row.conversationId,
      role: row.role,
      content: row.content,
      errorMessage: row.errorMessage,
      promptTokens: row.promptTokens,
      completionTokens: row.completionTokens,
      modelConfigId: row.modelConfigId,
      createdAt: row.createdAt.toISOString(),
    }
  }
}
