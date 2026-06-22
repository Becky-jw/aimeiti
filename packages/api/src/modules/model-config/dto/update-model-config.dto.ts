import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator'
import type { ModelProvider, ModelType } from '@workbuddy/shared-types'

export class UpdateModelConfigDto {
  @IsOptional()
  @IsUUID()
  id?: string

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  displayName?: string

  @IsOptional()
  @IsIn(['chat', 'image'])
  type?: ModelType

  @IsOptional()
  @IsIn(['openai-compatible'])
  provider?: ModelProvider

  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(512)
  baseUrl?: string

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  apiKey?: string

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  modelId?: string

  @IsOptional()
  @IsInt()
  @Min(0)
  inputPricePer1kTokens?: number

  @IsOptional()
  @IsInt()
  @Min(0)
  outputPricePer1kTokens?: number

  @IsOptional()
  @IsBoolean()
  enabled?: boolean
}
