import { useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useLogin } from '../features/auth/AuthContext';
import { HttpError } from '../api/client';

interface LoginFormValues {
  email: string;
  password: string;
}

export function LoginPage() {
  const login = useLogin();
  const { register, handleSubmit } = useForm<LoginFormValues>({
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = useCallback(
    async (values: LoginFormValues) => {
      try {
        await login.mutateAsync(values);
      } catch {
        // surface in login.error below
      }
    },
    [login]
  );

  const errorMessage =
    login.error instanceof HttpError ? login.error.message
    : login.error ? 'Login failed' : null;

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Sign in</h1>
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              {...register('email', { required: true })}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              {...register('password', { required: true })}
            />
          </div>
          {errorMessage && <div className="error" role="alert">{errorMessage}</div>}
          <button className="primary" type="submit" disabled={login.isPending}>
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          Need an account? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  );
}
