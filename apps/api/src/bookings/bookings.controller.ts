import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { IdempotencyKeyHeader, IdempotencyKeyPipe } from '../idempotency/idempotency-key.pipe';
import { Idempotent, IdempotentResult } from '../idempotency/idempotent.decorator';
import { BookingJson } from './booking.presenter';
import { BookingsQueryService } from './bookings.query.service';
import {
  AdminBookingsFilterDto,
  BookingDto,
  BookingPageDto,
  BookingsFilterDto,
  CreateBookingDto,
  UpdateBookingDto,
} from './dto/booking.dto';
import { CancelBooking } from './use-cases/cancel-booking.use-case';
import { CreateBooking } from './use-cases/create-booking.use-case';
import { RescheduleBooking } from './use-cases/reschedule-booking.use-case';

@ApiTags('bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly createBooking: CreateBooking,
    private readonly rescheduleBooking: RescheduleBooking,
    private readonly cancelBooking: CancelBooking,
    private readonly queries: BookingsQueryService,
  ) {}

  @Post()
  @Idempotent()
  @ApiCreatedResponse({ type: BookingDto })
  create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateBookingDto,
    @IdempotencyKeyHeader(IdempotencyKeyPipe) idempotencyKey: string | undefined,
  ): Promise<IdempotentResult<BookingJson>> {
    return this.createBooking.execute(actor, dto, idempotencyKey);
  }

  @Get('me')
  @ApiOkResponse({ type: BookingPageDto })
  listMine(@CurrentUser() actor: AuthUser, @Query() query: BookingsFilterDto) {
    return this.queries.list({ ...query, userId: actor.id });
  }

  @Get()
  @Roles('ADMIN')
  @ApiOkResponse({ type: BookingPageDto })
  listAll(@Query() query: AdminBookingsFilterDto) {
    return this.queries.list(query);
  }

  @Patch(':id')
  @ApiOkResponse({ type: BookingDto })
  reschedule(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBookingDto): Promise<BookingDto> {
    return this.rescheduleBooking.execute(actor, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOkResponse({ type: BookingDto })
  cancel(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<BookingDto> {
    return this.cancelBooking.execute(actor, id);
  }
}
