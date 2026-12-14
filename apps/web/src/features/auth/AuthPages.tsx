import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../shared/api/auth.api';
import { toApiError } from '../../shared/api/errors';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { browserTimezone } from '../../shared/lib/time';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { type LoginValues, loginSchema, type RegisterValues, registerSchema } from './auth.schema';
import { useAuth } from './AuthContext';

function safeRedirect(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  const { state } = useAuth();
  const [params] = useSearchParams();
  if (state.status === 'authenticated') return <Navigate to={safeRedirect(params.get('redirect'))} replace />;

  return (
    <main className="auth-layout">
      <div className="auth-card">
        <div className="wordmark">
          <span className="wordmark-mark" aria-hidden="true">
            RB
          </span>
          Resource Booking
        </div>
        <div className="card stack">
          <div className="stack-sm">
            <h1>{title}</h1>
            <p className="muted">{subtitle}</p>
          </div>
          {children}
        </div>
        <p className="muted" style={{ textAlign: 'center' }}>
          {footer}
        </p>
      </div>
    </main>
  );
}

function useSwitchLink(path: string) {
  const [params] = useSearchParams();
  const redirect = params.get('redirect');
  return redirect ? `${path}?redirect=${encodeURIComponent(redirect)}` : path;
}

export function LoginPage() {
  const registerLink = useSwitchLink('/register');
  return (
    <AuthShell
      title="Sign in"
      subtitle="Book rooms, desks and equipment in 15-minute steps."
      footer={
        <>
          New here? <Link to={registerLink}>Create an account</Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}

export function RegisterPage() {
  const loginLink = useSwitchLink('/login');
  return (
    <AuthShell
      title="Create an account"
      subtitle="We show every time in your own time zone."
      footer={
        <>
          Already registered? <Link to={loginLink}>Sign in</Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}

function LoginForm() {
  const { signIn } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      signIn(await authApi.login(values));
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyServerErrors(apiError, form.setError)) setFormError(apiError.message);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="stack">
      <Field label="E-mail" error={errors.email?.message}>
        <input type="email" autoComplete="username" {...form.register('email')} />
      </Field>
      <Field label="Password" error={errors.password?.message}>
        <input type="password" autoComplete="current-password" {...form.register('password')} />
      </Field>
      {formError && (
        <p role="alert" className="form-error">
          {formError}
        </p>
      )}
      <Button type="submit" variant="primary" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}

function RegisterForm() {
  const { signIn } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', timezone: browserTimezone() },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      signIn(await authApi.register(values));
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'EMAIL_TAKEN') form.setError('email', { type: 'server', message: apiError.message });
      else if (!applyServerErrors(apiError, form.setError)) setFormError(apiError.message);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="stack">
      <Field label="E-mail" error={errors.email?.message}>
        <input type="email" autoComplete="username" {...form.register('email')} />
      </Field>
      <Field label="Password" hint="At least 8 characters" error={errors.password?.message}>
        <input type="password" autoComplete="new-password" {...form.register('password')} />
      </Field>
      <Field label="Time zone" hint="Detected from your browser" error={errors.timezone?.message}>
        <input type="text" {...form.register('timezone')} />
      </Field>
      {formError && (
        <p role="alert" className="form-error">
          {formError}
        </p>
      )}
      <Button type="submit" variant="primary" disabled={isSubmitting}>
        {isSubmitting ? 'Creating…' : 'Create account'}
      </Button>
    </form>
  );
}
