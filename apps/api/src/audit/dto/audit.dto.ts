import { ApiProperty } from '@nestjs/swagger';

export class AuditLogDto {
  id: string;
  @ApiProperty({ nullable: true, type: String })
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  payload: Record<string, unknown>;
  createdAt: Date;
}

export class AuditPageDto {
  @ApiProperty({ type: [AuditLogDto] })
  items: AuditLogDto[];
  @ApiProperty({ nullable: true, type: String })
  nextCursor: string | null;
}
