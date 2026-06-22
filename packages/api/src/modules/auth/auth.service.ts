import { Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import * as bcrypt from 'bcrypt'
import { UserService } from '../user/user.service'
import { BillingService } from '../billing/billing.service'
import { BusinessException } from '../../common/exceptions/business.exception'
import type {
  AuthTokenResponse,
  JwtPayload,
  LoginRequest,
  RegisterRequest,
} from '@workbuddy/shared-types'

const BCRYPT_ROUNDS = 12

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly billingService: BillingService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(req: RegisterRequest): Promise<AuthTokenResponse> {
    const existing = await this.userService.findByEmail(req.email)
    if (existing) throw BusinessException.emailExists()

    const passwordHash = await bcrypt.hash(req.password, BCRYPT_ROUNDS)
    const displayName = req.displayName?.trim() || req.email.split('@')[0]
    const initialBalance = Number(this.config.get('INITIAL_TOKEN_BALANCE') ?? 10000)

    const user = await this.userService.create({
      email: req.email,
      passwordHash,
      displayName,
      role: 'user',
      initialBalance: 0,
    })

    if (initialBalance > 0) {
      const { balanceAfter } = await this.billingService.recordRegisterBonus(user.id, initialBalance)
      user.tokenBalance = balanceAfter
    }

    return this.signTokenFor(user)
  }

  async login(req: LoginRequest): Promise<AuthTokenResponse> {
    const user = await this.userService.findByEmail(req.email)
    if (!user) throw BusinessException.invalidCredentials()
    const ok = await bcrypt.compare(req.password, user.passwordHash)
    if (!ok) throw BusinessException.invalidCredentials()
    return this.signTokenFor(user)
  }

  private async signTokenFor(
    user: import('../user/user.entity').UserEntity,
  ): Promise<AuthTokenResponse> {
    const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: user.id,
      email: user.email,
      role: user.role,
    }
    const accessToken = await this.jwtService.signAsync(payload)
    // 解出 exp 给前端做过期时间提示
    const decoded = this.jwtService.decode(accessToken) as JwtPayload | null
    return {
      accessToken,
      expiresAt: (decoded?.exp ?? 0) * 1000,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        tokenBalance: user.tokenBalance,
        createdAt: user.createdAt.toISOString(),
      },
    }
  }
}
