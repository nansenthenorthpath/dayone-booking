import { ApiProperty } from '@nestjs/swagger';
import { ROLES, Role } from '@task-manager/shared';

export class UserDto {
  id: string;
  email: string;
  @ApiProperty({ enum: ROLES })
  role: Role;
  @ApiProperty({ example: 'Europe/Kyiv' })
  timezone: string;
}
