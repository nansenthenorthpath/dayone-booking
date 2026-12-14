import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';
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

const MAX_IDEMPOTENCY_KEY_LENGTH = 255;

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
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Repeating a request with the same key within 24h returns the original response',
  })
  @ApiCreatedResponse({ type: BookingDto })
  async create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateBookingDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BookingDto> {
    if (idempotencyKey !== undefined && (idempotencyKey.length === 0 || idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH)) {
      throw AppException.badRequest('VALIDATION_FAILED', 'Idempotency-Key must be between 1 and 255 characters');
    }
    const { body, replayed } = await this.createBooking.execute(actor, dto, idempotencyKey);
    if (replayed) res.setHeader('Idempotent-Replayed', 'true');
    return body;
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
