import { ApiProperty, PartialType } from '@nestjs/swagger';
import { RESOURCE_TYPES, ResourceType } from '@task-manager/shared';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min, ValidateNested } from 'class-validator';
import { IsTimezone } from '../../common/validators/is-timezone';

const CLOCK_START = /^([01]\d|2[0-3]):[0-5]\d$/;
const CLOCK_END = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

export class WorkingHoursDto {
  @ApiProperty({ example: '08:00' })
  @Matches(CLOCK_START, { message: 'start must be HH:mm' })
  start: string;

  @ApiProperty({ example: '20:00' })
  @Matches(CLOCK_END, { message: 'end must be HH:mm (or 24:00)' })
  end: string;
}

export class CreateResourceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({ enum: RESOURCE_TYPES })
  @IsIn(RESOURCE_TYPES)
  type: ResourceType;

  @IsInt()
  @Min(1)
  capacity: number;

  @ApiProperty({ example: 'Europe/Kyiv', description: 'IANA time zone of the office the resource is in' })
  @IsTimezone()
  timezone: string;

  @ValidateNested()
  @Type(() => WorkingHoursDto)
  workingHours: WorkingHoursDto;
}

export class UpdateResourceDto extends PartialType(CreateResourceDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ListResourcesQueryDto {
  @ApiProperty({ enum: RESOURCE_TYPES, required: false })
  @IsOptional()
  @IsIn(RESOURCE_TYPES)
  type?: ResourceType;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiProperty({ required: false, description: 'ADMIN only: include deactivated resources' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeInactive?: boolean;
}

export class AvailabilityQueryDto {
  @ApiProperty({ example: '2026-03-23', description: 'Calendar date in the office time zone' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date: string;
}

export class ResourceDto {
  id: string;
  name: string;
  @ApiProperty({ enum: RESOURCE_TYPES })
  type: ResourceType;
  capacity: number;
  isActive: boolean;
  timezone: string;
  @ApiProperty({ type: WorkingHoursDto })
  workingHours: WorkingHoursDto;
}

export class SlotDto {
  startAt: Date;
  endAt: Date;
  available: boolean;
}

export class AvailabilityDto {
  resourceId: string;
  date: string;
  timezone: string;
  @ApiProperty({ type: WorkingHoursDto })
  workingHours: WorkingHoursDto;
  @ApiProperty({ type: [SlotDto] })
  slots: SlotDto[];
}
