import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'
import type { MessageRole } from '@workbuddy/shared-types'

@Entity('message')
@Index(['userId'])
@Index(['conversationId', 'createdAt'])
export class MessageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'uuid' })
  userId!: string

  @Column({ type: 'uuid' })
  conversationId!: string

  @Column({ type: 'varchar', length: 24 })
  role!: MessageRole

  @Column({ type: 'text' })
  content!: string

  @Column({ type: 'uuid', nullable: true })
  modelConfigId!: string | null

  @Column({ type: 'integer', nullable: true })
  promptTokens!: number | null

  @Column({ type: 'integer', nullable: true })
  completionTokens!: number | null

  @Column({ type: 'integer', nullable: true })
  tokenCost!: number | null

  @Column({ type: 'varchar', length: 64, nullable: true })
  errorCode!: string | null

  @Column({ type: 'text', nullable: true })
  errorMessage!: string | null

  @Column({ type: 'jsonb', nullable: true })
  rawUsage!: Record<string, unknown> | null

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date
}
