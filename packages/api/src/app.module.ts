import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { SnakeNamingStrategy } from 'typeorm-naming-strategies'
import { AuthModule } from './modules/auth/auth.module'
import { UserModule } from './modules/user/user.module'
import { BillingModule } from './modules/billing/billing.module'
import { ModelConfigModule } from './modules/model-config/model-config.module'
import { AgentModule } from './modules/agent/agent.module'
import { ConversationModule } from './modules/conversation/conversation.module'
import { AiModule } from './modules/ai/ai.module'
import { HealthController } from './modules/health/health.controller'
import { join } from 'node:path'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env', '../../.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: false, // 生产/开发都走 migration
        namingStrategy: new SnakeNamingStrategy(),
        migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
        migrationsRun: true, // 启动即跑迁移；W1 简化
        logging: config.get('NODE_ENV') === 'development' ? ['error', 'warn'] : ['error'],
      }),
    }),
    AuthModule,
    UserModule,
    BillingModule,
    ModelConfigModule,
    AgentModule,
    ConversationModule,
    AiModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
