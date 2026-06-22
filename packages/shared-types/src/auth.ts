export type UserRole = 'user' | 'admin'

export interface RegisterRequest {
  email: string
  password: string
  /** 显示名，可选；缺省时取邮箱前缀 */
  displayName?: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface AuthTokenResponse {
  accessToken: string
  /** Unix epoch ms */
  expiresAt: number
  user: AuthUser
}

export interface AuthUser {
  id: string
  email: string
  displayName: string
  role: UserRole
  tokenBalance: number
  createdAt: string
}

export interface JwtPayload {
  /** user id */
  sub: string
  email: string
  role: UserRole
  iat: number
  exp: number
}
