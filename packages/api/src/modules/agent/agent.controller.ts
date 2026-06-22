import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { AdminGuard } from '../../common/guards/admin.guard'
import { AgentService } from './agent.service'
import { UpdateAgentModelDto } from './dto/update-agent-model.dto'

@Controller()
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Get('agents')
  @UseGuards(JwtAuthGuard)
  listPublic() {
    return this.agentService.listPublic()
  }

  @Get('admin/agents')
  @UseGuards(JwtAuthGuard, AdminGuard)
  listAdmin() {
    return this.agentService.listAdmin()
  }

  @Patch('admin/agents/:id/model')
  @UseGuards(JwtAuthGuard, AdminGuard)
  updateAgentModel(@Param('id', ParseUUIDPipe) id: string, @Body() req: UpdateAgentModelDto) {
    return this.agentService.updateAdmin(id, req)
  }
}
