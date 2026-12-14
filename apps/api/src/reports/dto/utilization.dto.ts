import { ApiProperty } from '@nestjs/swagger';
import { RESOURCE_TYPES, ResourceType } from '@task-manager/shared';
import { Transform } from 'class-transformer';
import { IsDate } from 'class-validator';

const toDate = ({ value }: { value: unknown }) => (typeof value === 'string' ? new Date(value) : value);

export class UtilizationQueryDto {
  @ApiProperty({ example: '2026-03-01T00:00:00Z' })
  @Transform(toDate)
  @IsDate({ message: 'from must be a valid ISO 8601 date' })
  from: Date;

  @ApiProperty({ example: '2026-04-01T00:00:00Z' })
  @Transform(toDate)
  @IsDate({ message: 'to must be a valid ISO 8601 date' })
  to: Date;
}

export class UtilizationRowDto {
  resourceId: string;
  name: string;
  @ApiProperty({ enum: RESOURCE_TYPES })
  type: ResourceType;
  bookingCount: number;
  bookedHours: number;
  availableHours: number;
  utilizationPercent: number;
  rankInType: number;
}
