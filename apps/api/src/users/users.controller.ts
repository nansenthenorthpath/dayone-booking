import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';
import { IsTimezone } from '../common/validators/is-timezone';
import { UserDto } from './dto/user.dto';
import { toUserDto } from './user.presenter';
import { UsersService } from './users.service';

export class UpdateProfileDto {
  @ApiProperty({ example: 'Europe/Kyiv' })
  @IsTimezone()
  timezone: string;
}

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOkResponse({ type: UserDto })
  async me(@CurrentUser() actor: AuthUser): Promise<UserDto> {
    const user = await this.users.findById(actor.id);
    if (!user) throw AppException.notFound('User not found');
    return toUserDto(user);
  }

  @Patch('me')
  @ApiOkResponse({ type: UserDto })
  async updateMe(@CurrentUser() actor: AuthUser, @Body() dto: UpdateProfileDto): Promise<UserDto> {
    return toUserDto(await this.users.updateTimezone(actor.id, dto.timezone));
  }
}
