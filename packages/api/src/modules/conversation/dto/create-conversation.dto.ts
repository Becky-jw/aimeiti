import { IsUUID } from 'class-validator'

export class CreateConversationDto {
  @IsUUID()
  agentId!: string
}
