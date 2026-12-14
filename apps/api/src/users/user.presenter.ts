import { User } from '@prisma/client';
import { UserDto } from './dto/user.dto';

export const toUserDto = (user: Pick<User, 'id' | 'email' | 'role' | 'timezone'>): UserDto => ({
  id: user.id,
  email: user.email,
  role: user.role,
  timezone: user.timezone,
});
