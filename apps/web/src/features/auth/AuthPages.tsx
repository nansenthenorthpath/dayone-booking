import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { forwardRef, type ReactNode, useState } from 'react';
import { type UseFormRegisterReturn, useForm } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../shared/api/auth.api';
import { toApiError } from '../../shared/api/errors';
import { t } from '../../shared/i18n';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { cn } from '../../shared/lib/cn';
import { browserTimezone } from '../../shared/lib/time';
import { Button } from '../../shared/ui/Button';
import { Field, inputClass } from '../../shared/ui/Field';
import { Logo } from '../../shared/ui/Logo';
import { PasswordHints } from '../../shared/ui/PasswordHints';
import { TimezoneSelect } from '../../shared/ui/TimezoneSelect';
import { useToast } from '../../shared/ui/Toast';
import { type LoginValues, loginSchema, type RegisterValues, registerSchema } from './auth.schema';
import { useAuth } from './AuthContext';

function safeRedirect(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

function useSwitchLink(path: string) {
  const [params] = useSearchParams();
  const redirect = params.get('redirect');
  return redirect ? `${path}?redirect=${encodeURIComponent(redirect)}` : path;
}

function AuthShell({ mode, title, children }: { mode: 'login' | 'register'; title: string; children: ReactNode }) {
  const { state } = useAuth();
  const [params] = useSearchParams();
  const loginLink = useSwitchLink('/login');
  const registerLink = useSwitchLink('/register');
  if (state.status === 'authenticated') return <Navigate to={safeRedirect(params.get('redirect'))} replace />;

  const tab = (active: boolean) =>
    cn(
      'flex-1 border-b-2 py-2 text-center text-sm',
      active ? 'border-accent font-medium text-fg' : 'border-transparent text-fg-muted hover:text-fg',
    );

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="flex w-full max-w-[400px] flex-col gap-5">
        <Logo className="text-lg" />
        <div className="flex flex-col gap-5 glass rounded-xl p-5">
          <nav aria-label="Account" className="flex border-b border-line">
            <Link to={loginLink} className={tab(mode === 'login')} aria-current={mode === 'login' ? 'page' : undefined}>
              {t('Sign in')}
            </Link>
            <Link to={registerLink} className={tab(mode === 'register')} aria-current={mode === 'register' ? 'page' : undefined}>
              {t('Create account')}
            </Link>
          </nav>
          <h1 className="text-lg font-semibold">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}

export function LoginPage() {
  return (
    <AuthShell mode="login" title={t('Sign in to book a resource')}>
      <LoginForm />
    </AuthShell>
  );
}

export function RegisterPage() {
  return (
    <AuthShell mode="register" title={t('Create your account')}>
      <RegisterForm />
    </AuthShell>
  );
}

const PasswordInput = forwardRef<HTMLInputElement, { autoComplete: string } & Omit<UseFormRegisterReturn, 'ref'>>(function PasswordInput(
  { autoComplete, ...rest },
  ref,
) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <input ref={ref} type={visible ? 'text' : 'password'} autoComplete={autoComplete} className={cn(inputClass, 'pr-9')} {...rest} />
      <button
        type="button"
        aria-label={visible ? t('Hide password') : t('Show password')}
        className="absolute top-1 right-1 grid size-6 place-items-center rounded-sm text-fg-muted hover:bg-muted"
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff className="size-4" strokeWidth={1.75} aria-hidden /> : <Eye className="size-4" strokeWidth={1.75} aria-hidden />}
      </button>
    </span>
  );
});

function LoginForm() {
  const { signIn } = useAuth();
  const toast = useToast();
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      signIn(await authApi.login(values));
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyServerErrors(apiError, form.setError)) toast.show(apiError.message, 'error');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label={t('E-mail')} error={errors.email?.message}>
        <input className={inputClass} type="email" autoComplete="username" {...form.register('email')} />
      </Field>
      <Field label={t('Password')} error={errors.password?.message && t(errors.password.message)}>
        <PasswordInput autoComplete="current-password" {...form.register('password')} />
      </Field>
      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
        {isSubmitting ? t('Signing in…') : t('Sign in')}
      </Button>
    </form>
  );
}

function RegisterForm() {
  const { signIn } = useAuth();
  const toast = useToast();
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', timezone: browserTimezone() },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      signIn(await authApi.register(values));
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'EMAIL_TAKEN') form.setError('email', { type: 'server', message: apiError.message });
      else if (!applyServerErrors(apiError, form.setError)) toast.show(apiError.message, 'error');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label={t('E-mail')} error={errors.email?.message}>
        <input className={inputClass} type="email" autoComplete="username" {...form.register('email')} />
      </Field>
      <Field label={t('Password')} error={errors.password?.message && t(errors.password.message)}>
        <PasswordInput autoComplete="new-password" {...form.register('password')} />
      </Field>
      <PasswordHints password={form.watch('password')} email={form.watch('email')} />
      <Field label={t('Time zone')} hint={t('Detected from your browser')} error={errors.timezone?.message}>
        <TimezoneSelect {...form.register('timezone')} />
      </Field>
      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
        {isSubmitting ? t('Creating…') : t('Create account')}
      </Button>
    </form>
  );
}
