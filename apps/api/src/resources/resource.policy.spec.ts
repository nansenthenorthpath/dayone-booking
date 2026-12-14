import { ResourcePolicy } from './resource.policy';

describe('ResourcePolicy', () => {
  const policy = new ResourcePolicy();
  const user = { id: 'u1', email: 'u@x.io', role: 'USER' as const };
  const admin = { id: 'a1', email: 'a@x.io', role: 'ADMIN' as const };

  it('shows inactive resources only to an admin who asks for them', () => {
    expect(policy.canSeeInactive(admin, true)).toBe(true);
    expect(policy.canSeeInactive(admin, undefined)).toBe(false);
    expect(policy.canSeeInactive(user, true)).toBe(false);
  });
});
