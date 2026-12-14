import { Injectable } from '@nestjs/common';
import { AuthUser } from '../common/decorators/auth.decorators';

@Injectable()
export class ResourcePolicy {
  canSeeInactive(actor: AuthUser, requested: boolean | undefined): boolean {
    return actor.role === 'ADMIN' && requested === true;
  }
}
