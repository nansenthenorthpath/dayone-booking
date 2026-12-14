import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';
import { UserDto } from './dto/user.dto';
import { toUserDto } from './user.presenter';
import { UsersService } from './users.service';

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
}
