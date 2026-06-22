import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

export type LedgerType = 'consume' | 'recharge' | 'refund' | 'admin_adjust' | 'register_bonus'

/** Append-only token 流水表 */
@Entity('token_ledger')
@Index(['userId', 'createdAt'])
export class TokenLedgerEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'uuid' })
  userId!: string

  @Column({ type: 'varchar', length: 32 })
  type!: LedgerType

  /** 正数 = 加，负数 = 扣 */
  @Column({ type: 'integer' })
  delta!: number

  /** 写入时余额（用于审计） */
  @Column({ type: 'integer' })
  balanceAfter!: number

  @Column({ type: 'jsonb', nullable: true })
  context!: Record<string, unknown> | null

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date
}
