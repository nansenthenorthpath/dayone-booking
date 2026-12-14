import * as bcrypt from 'bcryptjs';
import { PasswordHasher } from './password-hasher';

describe('PasswordHasher', () => {
  const hasher = new PasswordHasher();

  it('hashes with argon2id and verifies the password', async () => {
    const stored = await hasher.hash('Password123!');
    expect(stored.startsWith('$argon2id$')).toBe(true);
    expect(await hasher.verify('Password123!', stored)).toBe(true);
    expect(await hasher.verify('wrong', stored)).toBe(false);
    expect(hasher.needsRehash(stored)).toBe(false);
  });

  it('still accepts legacy bcrypt hashes and asks for a rehash', async () => {
    const legacy = await bcrypt.hash('Password123!', 4);
    expect(await hasher.verify('Password123!', legacy)).toBe(true);
    expect(hasher.needsRehash(legacy)).toBe(true);
  });

  it('rejects any password for an unknown user', async () => {
    expect(await hasher.verify('timing-equaliser', undefined)).toBe(false);
  });
});
