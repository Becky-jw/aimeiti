import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ModelConfigModule } from '../model-config/model-config.module'
import { AgentController } from './agent.controller'
import { AgentEntity } from './agent.entity'
import { AgentService } from './agent.service'

@Module({
  imports: [TypeOrmModule.forFeature([AgentEntity]), ModelConfigModule],
  controllers: [AgentController],
  providers: [AgentService],
  exports: [AgentService, TypeOrmModule],
})
export class AgentModule {}
