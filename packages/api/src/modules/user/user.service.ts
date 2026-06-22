import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { UserEntity } from './user.entity'
import type { UserDto } from '@workbuddy/shared-types'

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.userRepo.findOne({ where: { email: email.toLowerCase().trim() } })
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.userRepo.findOne({ where: { id } })
  }

  async create(args: {
    email: string
    passwordHash: string
    displayName: string
    role?: 'user' | 'admin'
    initialBalance: number
  }): Promise<UserEntity> {
    const u = this.userRepo.create({
      email: args.email.toLowerCase().trim(),
      passwordHash: args.passwordHash,
      displayName: args.displayName,
      role: args.role ?? 'user',
      tokenBalance: args.initialBalance,
    })
    return this.userRepo.save(u)
  }

  toDto(u: UserEntity): UserDto {
    return {
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      role: u.role,
      tokenBalance: u.tokenBalance,
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    }
  }
}
