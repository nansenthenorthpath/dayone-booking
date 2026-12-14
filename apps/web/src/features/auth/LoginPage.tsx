import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../shared/api/auth.api';
import { toApiError } from '../../shared/api/errors';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { browserTimezone } from '../../shared/lib/time';
import { FormField } from '../../shared/ui/FormField';
import { type LoginValues, loginSchema, type RegisterValues, registerSchema } from './auth.schema';
import { useAuth } from './AuthContext';

type Mode = 'login' | 'register';

export function LoginPage() {
  const { state } = useAuth();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<Mode>('login');
  const redirect = params.get('redirect');
  const target = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';

  if (state.status === 'authenticated') return <Navigate to={target} replace />;

  return (
    <div className="card narrow">
      <h1>{mode === 'login' ? 'Sign in' : 'Create account'}</h1>
      {mode === 'login' ? <LoginForm /> : <RegisterForm />}
      <p>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'No account? Register' : 'Have an account? Sign in'}
        </button>
      </p>
    </div>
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
    <form onSubmit={onSubmit} noValidate>
      <FormField label="E-mail" error={errors.email?.message}>
        <input type="email" autoComplete="username" {...form.register('email')} />
      </FormField>
      <FormField label="Password" error={errors.password?.message}>
        <input type="password" autoComplete="current-password" {...form.register('password')} />
      </FormField>
      {formError && (
        <p role="alert" className="field-error">
          {formError}
        </p>
      )}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </button>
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
    <form onSubmit={onSubmit} noValidate>
      <FormField label="E-mail" error={errors.email?.message}>
        <input type="email" autoComplete="username" {...form.register('email')} />
      </FormField>
      <FormField label="Password" error={errors.password?.message}>
        <input type="password" autoComplete="new-password" {...form.register('password')} />
      </FormField>
      <FormField label="Time zone" error={errors.timezone?.message}>
        <input type="text" {...form.register('timezone')} />
      </FormField>
      {formError && (
        <p role="alert" className="field-error">
          {formError}
        </p>
      )}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Creating…' : 'Create account'}
      </button>
    </form>
  );
}
