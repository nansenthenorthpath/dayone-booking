import { ApiProperty } from '@nestjs/swagger';
import { BOOKING_STATUSES, BookingStatus } from '@task-manager/shared';
import { Transform } from 'class-transformer';
import { IsDate, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto';

const toDate = ({ value }: { value: unknown }) => (typeof value === 'string' ? new Date(value) : value);

export class CreateBookingDto {
  @IsUUID()
  resourceId: string;

  @ApiProperty({ example: '2026-03-23T08:00:00.000Z' })
  @Transform(toDate)
  @IsDate({ message: 'startAt must be a valid ISO 8601 date' })
  startAt: Date;

  @ApiProperty({ example: '2026-03-23T09:00:00.000Z' })
  @Transform(toDate)
  @IsDate({ message: 'endAt must be a valid ISO 8601 date' })
  endAt: Date;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;
}

export class UpdateBookingDto {
  @IsOptional()
  @IsUUID()
  resourceId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @Transform(toDate)
  @IsDate()
  startAt?: Date;

  @ApiProperty({ required: false })
  @IsOptional()
  @Transform(toDate)
  @IsDate()
  endAt?: Date;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;
}

export class BookingsFilterDto extends PaginationQueryDto {
  @ApiProperty({ enum: BOOKING_STATUSES, required: false })
  @IsOptional()
  @IsIn(BOOKING_STATUSES)
  status?: BookingStatus;

  @ApiProperty({ required: false, description: 'Only bookings starting at or after this instant' })
  @IsOptional()
  @Transform(toDate)
  @IsDate()
  from?: Date;

  @ApiProperty({ required: false, description: 'Only bookings starting before this instant' })
  @IsOptional()
  @Transform(toDate)
  @IsDate()
  to?: Date;
}

export class AdminBookingsFilterDto extends BookingsFilterDto {
  @IsOptional()
  @IsUUID()
  resourceId?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;
}

export class BookingDto {
  id: string;
  resourceId: string;
  resourceName: string;
  userId: string;
  userEmail: string;
  startAt: Date;
  endAt: Date;
  @ApiProperty({ enum: BOOKING_STATUSES })
  status: BookingStatus;
  title: string;
  createdAt: Date;
}

export class BookingPageDto {
  @ApiProperty({ type: [BookingDto] })
  items: BookingDto[];
  @ApiProperty({ nullable: true, type: String })
  nextCursor: string | null;
}
