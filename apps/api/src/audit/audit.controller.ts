import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/auth.decorators';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto';
import { AuditService } from './audit.service';
import { AuditPageDto } from './dto/audit.dto';

@ApiTags('audit')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOkResponse({ type: AuditPageDto })
  list(@Query() query: PaginationQueryDto) {
    return this.audit.list(query.limit, query.cursor);
  }
}
