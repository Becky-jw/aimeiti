import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { BusinessException } from '../exceptions/business.exception'
import { ErrorCodes } from '@workbuddy/shared-types'

const ALGO = 'aes-256-gcm'
const VERSION = 'v1'

@Injectable()
export class EncryptionService {
  constructor(private readonly config: ConfigService) {}

  encrypt(plainText: string): string {
    const key = this.getKey()
    const iv = randomBytes(12)
    const cipher = createCipheriv(ALGO, key, iv)
    const cipherText = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
    const authTag = cipher.getAuthTag()
    return [VERSION, iv.toString('base64'), authTag.toString('base64'), cipherText.toString('base64')].join(':')
  }

  decrypt(payload: string): string {
    const key = this.getKey()
    const [version, ivRaw, authTagRaw, cipherTextRaw] = payload.split(':')
    if (version !== VERSION || !ivRaw || !authTagRaw || !cipherTextRaw) {
      throw this.invalidSecret()
    }

    try {
      const decipher = createDecipheriv(ALGO, key, Buffer.from(ivRaw, 'base64'))
      decipher.setAuthTag(Buffer.from(authTagRaw, 'base64'))
      const plain = Buffer.concat([
        decipher.update(Buffer.from(cipherTextRaw, 'base64')),
        decipher.final(),
      ])
      return plain.toString('utf8')
    } catch {
      throw this.invalidSecret()
    }
  }

  maskFromHint(hint: string | null | undefined): string {
    if (!hint) return ''
    return `***${hint}`
  }

  hint(plainText: string): string {
    return plainText.slice(-4)
  }

  private getKey(): Buffer {
    const raw = this.config.get<string>('MODEL_CONFIG_ENCRYPTION_KEY') ?? this.config.get<string>('ENCRYPTION_KEY')
    if (!raw) throw this.invalidSecret()

    const hex = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : null
    if (hex?.length === 32) return hex

    try {
      const base64 = Buffer.from(raw, 'base64')
      if (base64.length === 32) return base64
    } catch {
      // handled below
    }

    throw this.invalidSecret()
  }

  private invalidSecret(): BusinessException {
    return new BusinessException(
      ErrorCodes.MODEL_UPSTREAM_ERROR,
      'Model credential encryption is not configured correctly.',
      500,
    )
  }
}
