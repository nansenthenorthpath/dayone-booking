import { Injectable } from '@nestjs/common';
import { Algorithm, hash, hashSync, verify } from '@node-rs/argon2';
import * as bcrypt from 'bcryptjs';

const ARGON2_OPTIONS = { algorithm: Algorithm.Argon2id } as const;
const LEGACY_BCRYPT_PREFIX = '$2';

@Injectable()
export class PasswordHasher {
  private readonly timingDummy = hashSync('timing-equaliser', ARGON2_OPTIONS);

  hash(password: string): Promise<string> {
    return hash(password, ARGON2_OPTIONS);
  }

  // Unknown users are checked against a dummy hash so the response time does not reveal which emails exist.
  async verify(password: string, storedHash: string | undefined): Promise<boolean> {
    const target = storedHash ?? this.timingDummy;
    const matches = target.startsWith(LEGACY_BCRYPT_PREFIX) ? await bcrypt.compare(password, target) : await verify(target, password);
    return storedHash !== undefined && matches;
  }

  needsRehash(storedHash: string): boolean {
    return !storedHash.startsWith('$argon2id$');
  }
}
