import { Injectable } from '@nestjs/common'
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { TokenLedgerEntity, type LedgerType } from './token-ledger.entity'
import { UserEntity } from '../user/user.entity'
import { BusinessException } from '../../common/exceptions/business.exception'
import type { TokenLedgerEntryDto } from '@workbuddy/shared-types'

@Injectable()
export class BillingService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(TokenLedgerEntity)
    private readonly ledgerRepo: Repository<TokenLedgerEntity>,
  ) {}

  async getBalance(userId: string): Promise<number> {
    const u = await this.dataSource
      .getRepository(UserEntity)
      .findOne({ where: { id: userId }, select: ['tokenBalance'] })
    return u?.tokenBalance ?? 0
  }

  async preCheck(userId: string, estimatedCost: number): Promise<void> {
    const balance = await this.getBalance(userId)
    if (balance < estimatedCost) throw BusinessException.insufficientBalance()
  }

  /**
   * 扣减或增加，事务 + 行锁，保证 balanceAfter 与 user.tokenBalance 强一致。
   */
  async writeLedger(args: {
    userId: string
    type: LedgerType
    delta: number
    context?: Record<string, unknown> | null
    /** 扣减时是否允许扣到负数（admin_adjust 才允许）*/
    allowNegative?: boolean
  }): Promise<{ balanceAfter: number }> {
    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity)
      const ledgerRepo = manager.getRepository(TokenLedgerEntity)
      // SELECT FOR UPDATE
      const user = await userRepo
        .createQueryBuilder('u')
        .setLock('pessimistic_write')
        .where('u.id = :id', { id: args.userId })
        .getOne()
      if (!user) throw BusinessException.notFound('User not found')

      const newBalance = user.tokenBalance + args.delta
      if (newBalance < 0 && !args.allowNegative) {
        throw BusinessException.insufficientBalance()
      }
      user.tokenBalance = newBalance
      await userRepo.save(user)

      const entry = ledgerRepo.create({
        userId: args.userId,
        type: args.type,
        delta: args.delta,
        balanceAfter: newBalance,
        context: args.context ?? null,
      })
      await ledgerRepo.save(entry)
      return { balanceAfter: newBalance }
    })
  }

  async recordRegisterBonus(userId: string, amount: number) {
    return this.writeLedger({
      userId,
      type: 'register_bonus',
      delta: amount,
      context: { reason: 'initial_signup' },
    })
  }

  async listLedger(userId: string, limit = 50): Promise<TokenLedgerEntryDto[]> {
    const rows = await this.ledgerRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: Math.min(limit, 200),
    })
    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      delta: r.delta,
      balanceAfter: r.balanceAfter,
      context: r.context,
      createdAt: r.createdAt.toISOString(),
    }))
  }
}
