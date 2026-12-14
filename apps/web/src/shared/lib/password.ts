export interface PasswordCheck {
  id: 'length' | 'case' | 'digit' | 'symbol' | 'long' | 'common';
  label: string;
  met: boolean;
  required: boolean;
}

export type StrengthLevel = 0 | 1 | 2 | 3 | 4;

const COMMON = /^(password|passw0rd|qwerty|letmein|welcome|admin|iloveyou|12345678|123456789|11111111)/i;
const MIN = 8;
const MAX = 72;

export function passwordChecks(password: string, email = ''): PasswordCheck[] {
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  const common = COMMON.test(password) || (local.length >= 4 && password.toLowerCase().includes(local)) || /^(.)\1+$/.test(password);
  return [
    { id: 'length', label: '8–72 characters', met: password.length >= MIN && password.length <= MAX, required: true },
    { id: 'case', label: 'Upper and lower case letters', met: /[a-z]/.test(password) && /[A-Z]/.test(password), required: false },
    { id: 'digit', label: 'A number', met: /\d/.test(password), required: false },
    { id: 'symbol', label: 'A symbol', met: /[^\p{L}\d\s]/u.test(password), required: false },
    { id: 'long', label: '12 or more characters', met: password.length >= 12, required: false },
    { id: 'common', label: 'Not a common or guessable password', met: password.length > 0 && !common, required: false },
  ];
}

export function passwordStrength(password: string, email = ''): StrengthLevel {
  const checks = passwordChecks(password, email);
  if (!checks.find((c) => c.id === 'length')?.met) return 0;
  const extras = checks.filter((c) => c.id !== 'length' && c.id !== 'common' && c.met).length;
  if (!checks.find((c) => c.id === 'common')?.met) return 1;
  if (extras <= 1) return 1;
  if (extras === 2) return 2;
  if (extras === 3) return 3;
  return 4;
}
