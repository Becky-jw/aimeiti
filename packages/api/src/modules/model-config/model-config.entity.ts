import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'
import type { ModelProvider, ModelType } from '@workbuddy/shared-types'

@Entity('model_config')
@Index(['enabled'])
@Index(['type', 'enabled'])
@Index(['name'], { unique: true })
export class ModelConfigEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar', length: 80 })
  name!: string

  @Column({ type: 'varchar', length: 120 })
  displayName!: string

  @Column({ type: 'varchar', length: 24, default: 'chat' })
  type!: ModelType

  @Column({ type: 'varchar', length: 40, default: 'openai-compatible' })
  provider!: ModelProvider

  @Column({ type: 'varchar', length: 512 })
  baseUrl!: string

  @Column({ type: 'text', nullable: true })
  apiKeyEncrypted!: string | null

  @Column({ type: 'varchar', length: 32, nullable: true })
  apiKeyHint!: string | null

  @Column({ type: 'varchar', length: 160 })
  modelId!: string

  @Column({ name: 'input_price_per_1k_tokens', type: 'integer', default: 0 })
  inputPricePer1kTokens!: number

  @Column({ name: 'output_price_per_1k_tokens', type: 'integer', default: 0 })
  outputPricePer1kTokens!: number

  @Column({ type: 'boolean', default: false })
  enabled!: boolean

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date
}
