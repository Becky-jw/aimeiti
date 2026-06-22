import { IsBoolean, IsOptional, IsUUID } from 'class-validator'

export class UpdateAgentModelDto {
  @IsOptional()
  @IsUUID()
  modelConfigId?: string | null

  @IsOptional()
  @IsBoolean()
  enabled?: boolean
}
