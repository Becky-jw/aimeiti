import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

export type AgentOrigin = 'system' | 'user'

@Entity('agent')
@Index(['slug'], { unique: true })
@Index(['enabled', 'origin'])
@Index(['modelConfigId'])
export class AgentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'uuid', nullable: true })
  userId!: string | null

  @Column({ type: 'uuid', nullable: true })
  modelConfigId!: string | null

  @Column({ type: 'boolean', default: false })
  isSystem!: boolean

  @Column({ type: 'varchar', length: 80 })
  slug!: string

  @Column({ type: 'varchar', length: 80 })
  name!: string

  @Column({ type: 'text', nullable: true })
  description!: string | null

  @Column({ type: 'varchar', length: 80 })
  avatar!: string

  @Column({ type: 'text', default: '' })
  systemPrompt!: string

  @Column({ type: 'boolean', default: true })
  enabled!: boolean

  @Column({ type: 'varchar', length: 16, default: 'system' })
  origin!: AgentOrigin

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date
}
