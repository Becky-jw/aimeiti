import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { TokenLedgerEntity } from './token-ledger.entity'
import { BillingService } from './billing.service'
import { UserModule } from '../user/user.module'

@Module({
  imports: [TypeOrmModule.forFeature([TokenLedgerEntity]), UserModule],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
