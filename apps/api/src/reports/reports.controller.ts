import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/auth.decorators';
import { UtilizationQueryDto, UtilizationRowDto } from './dto/utilization.dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('utilization')
  @ApiOkResponse({ type: [UtilizationRowDto] })
  utilization(@Query() query: UtilizationQueryDto): Promise<UtilizationRowDto[]> {
    return this.reports.utilization(query.from, query.to);
  }
}
