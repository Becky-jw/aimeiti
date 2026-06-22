import 'reflect-metadata'
import { DataSource } from 'typeorm'
import { SnakeNamingStrategy } from 'typeorm-naming-strategies'
import { config } from 'dotenv'
import { join } from 'node:path'

// 加载 .env（既支持 packages/api 本地，也支持 monorepo 根）
config({ path: join(__dirname, '..', '..', '.env') })
config({ path: join(__dirname, '..', '..', '..', '..', '.env') })

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL ?? 'postgres://workbuddy:workbuddy_dev_pwd@127.0.0.1:5433/workbuddy',
  entities: [join(__dirname, '..', 'modules', '**', '*.entity.{ts,js}')],
  migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
  namingStrategy: new SnakeNamingStrategy(),
  synchronize: false,
  logging: ['error', 'warn'],
})
