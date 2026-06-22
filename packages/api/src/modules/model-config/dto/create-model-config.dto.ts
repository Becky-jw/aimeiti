import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator'
import type { ModelProvider, ModelType } from '@workbuddy/shared-types'

export class CreateModelConfigDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  displayName!: string

  @IsIn(['chat', 'image'])
  type!: ModelType

  @IsIn(['openai-compatible'])
  provider!: ModelProvider

  @IsUrl({ require_tld: false })
  @MaxLength(512)
  baseUrl!: string

  @IsString()
  @IsNotEmpty()
  apiKey!: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  modelId!: string

  @IsInt()
  @Min(0)
  inputPricePer1kTokens!: number

  @IsInt()
  @Min(0)
  outputPricePer1kTokens!: number

  @IsOptional()
  @IsBoolean()
  enabled?: boolean
}
