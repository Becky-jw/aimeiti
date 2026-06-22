import type { UserRole } from './auth'

export interface UserDto {
  id: string
  email: string
  displayName: string
  role: UserRole
  tokenBalance: number
  createdAt: string
  updatedAt: string
}

export interface TokenLedgerEntryDto {
  id: string
  type: 'consume' | 'recharge' | 'refund' | 'admin_adjust' | 'register_bonus'
  delta: number
  balanceAfter: number
  context: Record<string, unknown> | null
  createdAt: string
}

export interface PagedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
