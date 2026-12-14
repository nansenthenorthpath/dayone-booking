import { Body, Controller, Get, MessageEvent, Param, ParseUUIDPipe, Patch, Post, Query, Sse } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { AuthUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { SlotEventsService } from '../events/slot-events.service';
import { AvailabilityService } from './availability.service';
import {
  AvailabilityDto,
  AvailabilityQueryDto,
  CreateResourceDto,
  ListResourcesQueryDto,
  ResourceDto,
  UpdateResourceDto,
} from './dto/resource.dto';
import { toResourceDto } from './resource.presenter';
import { ResourcesService } from './resources.service';

@ApiTags('resources')
@ApiBearerAuth()
@Controller('resources')
export class ResourcesController {
  constructor(
    private readonly resources: ResourcesService,
    private readonly availability: AvailabilityService,
    private readonly events: SlotEventsService,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ResourceDto] })
  async list(@CurrentUser() actor: AuthUser, @Query() query: ListResourcesQueryDto): Promise<ResourceDto[]> {
    return (await this.resources.list(actor, query)).map(toResourceDto);
  }

  @Get(':id')
  @ApiOkResponse({ type: ResourceDto })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<ResourceDto> {
    return toResourceDto(await this.resources.getOrThrow(id));
  }

  @Get(':id/availability')
  @ApiOkResponse({ type: AvailabilityDto })
  availabilityForDay(@Param('id', ParseUUIDPipe) id: string, @Query() query: AvailabilityQueryDto): Promise<AvailabilityDto> {
    return this.availability.forDay(id, query.date);
  }

  @Sse(':id/events')
  @ApiProduces('text/event-stream')
  events$(@Param('id', ParseUUIDPipe) id: string): Observable<MessageEvent> {
    return this.events.stream(id);
  }

  @Post()
  @Roles('ADMIN')
  @ApiCreatedResponse({ type: ResourceDto })
  async create(@CurrentUser() actor: AuthUser, @Body() dto: CreateResourceDto): Promise<ResourceDto> {
    return toResourceDto(await this.resources.create(actor, dto));
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOkResponse({ type: ResourceDto })
  async update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateResourceDto,
  ): Promise<ResourceDto> {
    return toResourceDto(await this.resources.update(actor, id, dto));
  }
}
