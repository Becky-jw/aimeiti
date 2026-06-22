import { IsOptional, IsUUID } from 'class-validator'

export class UpdateSystemSettingsDto {
  @IsOptional()
  @IsUUID()
  chatDefaultModelId?: string | null

  @IsOptional()
  @IsUUID()
  imageDefaultModelId?: string | null
}
