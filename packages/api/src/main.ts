import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { ValidationPipe, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { AppModule } from './app.module'
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false })
  const config = app.get(ConfigService)

  app.setGlobalPrefix('api/v1')

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  )

  app.useGlobalFilters(new AllExceptionsFilter())

  const corsOrigins = (config.get<string>('CORS_ORIGINS') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  app.enableCors({
    origin: corsOrigins.length ? corsOrigins : true,
    credentials: true,
  })

  const port = Number(config.get('API_PORT') ?? 3100)
  await app.listen(port)
  Logger.log(`✅ WorkBuddy API listening on http://localhost:${port}/api/v1`, 'Bootstrap')
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('💥 Bootstrap failed:', err)
  process.exit(1)
})
