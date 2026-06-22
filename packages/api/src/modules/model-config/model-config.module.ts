import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ModelConfigController } from './model-config.controller'
import { ModelConfigEntity } from './model-config.entity'
import { ModelConfigService } from './model-config.service'
import { SystemSettingEntity } from './system-setting.entity'
import { SystemSettingsService } from './system-settings.service'
import { EncryptionService } from '../../common/security/encryption.service'

@Module({
  imports: [TypeOrmModule.forFeature([ModelConfigEntity, SystemSettingEntity])],
  controllers: [ModelConfigController],
  providers: [ModelConfigService, SystemSettingsService, EncryptionService],
  exports: [ModelConfigService, SystemSettingsService, EncryptionService],
})
export class ModelConfigModule {}
