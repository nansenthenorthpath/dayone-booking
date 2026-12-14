import { Check, Circle } from 'lucide-react';
import { t } from '../i18n';
import { cn } from '../lib/cn';
import { passwordChecks, passwordStrength, type StrengthLevel } from '../lib/password';

const LABEL: Record<StrengthLevel, string> = { 0: 'Too short', 1: 'Weak', 2: 'Fair', 3: 'Good', 4: 'Strong' };
const BAR: Record<StrengthLevel, string> = { 0: 'bg-danger', 1: 'bg-danger', 2: 'bg-warning', 3: 'bg-success', 4: 'bg-success' };

export function PasswordHints({ password, email }: { password: string; email?: string }) {
  if (!password) return null;
  const level = passwordStrength(password, email);
  const checks = passwordChecks(password, email);

  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden>
          {[1, 2, 3, 4].map((step) => (
            <span
              key={step}
              className={cn('h-1 flex-1 rounded-full transition-colors', level >= step ? BAR[level] : 'bg-(--line-strong)')}
            />
          ))}
        </div>
        <span className="w-16 text-right text-xs font-medium">{t(LABEL[level])}</span>
      </div>
      <ul className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        {checks.map((check) => (
          <li key={check.id} className={cn('flex items-center gap-1.5', check.met ? 'text-success' : 'text-fg-muted')}>
            {check.met ? (
              <Check className="size-3.5" strokeWidth={2} aria-hidden />
            ) : (
              <Circle className="size-3.5" strokeWidth={1.75} aria-hidden />
            )}
            <span>
              {t(check.label)}
              <span className="sr-only">{check.met ? ` — ${t('done')}` : check.required ? ` — ${t('required')}` : ''}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
