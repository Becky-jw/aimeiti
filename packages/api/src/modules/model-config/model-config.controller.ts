import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { AdminGuard } from '../../common/guards/admin.guard'
import { ModelConfigService } from './model-config.service'
import { SystemSettingsService } from './system-settings.service'
import { CreateModelConfigDto } from './dto/create-model-config.dto'
import { UpdateModelConfigDto } from './dto/update-model-config.dto'
import { UpdateSystemSettingsDto } from './dto/update-system-settings.dto'

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class ModelConfigController {
  constructor(
    private readonly modelConfigService: ModelConfigService,
    private readonly systemSettingsService: SystemSettingsService,
  ) {}

  @Get('model-configs')
  listModelConfigs() {
    return this.modelConfigService.listAdmin()
  }

  @Post('model-configs')
  createModelConfig(@Body() req: CreateModelConfigDto) {
    return this.modelConfigService.create(req)
  }

  @Patch('model-configs/:id')
  updateModelConfig(@Param('id', ParseUUIDPipe) id: string, @Body() req: UpdateModelConfigDto) {
    return this.modelConfigService.update(id, { ...req, id })
  }

  @Delete('model-configs/:id')
  async deleteModelConfig(@Param('id', ParseUUIDPipe) id: string) {
    await this.modelConfigService.delete(id)
    return { ok: true }
  }

  @Get('system-settings')
  getSystemSettings() {
    return this.systemSettingsService.getSettings()
  }

  @Patch('system-settings')
  updateSystemSettings(@Body() req: UpdateSystemSettingsDto) {
    return this.systemSettingsService.updateSettings(req)
  }
}
