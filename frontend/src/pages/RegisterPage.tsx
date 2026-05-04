import { useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useRegister } from '../features/auth/AuthContext';
import { HttpError } from '../api/client';

interface RegisterFormValues {
  email: string;
  password: string;
}

export function RegisterPage() {
  const register = useRegister();
  const { register: field, handleSubmit, formState: { errors } } = useForm<RegisterFormValues>({
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = useCallback(
    async (values: RegisterFormValues) => {
      try {
        await register.mutateAsync(values);
      } catch {
        // surface in register.error below
      }
    },
    [register]
  );

  const errorMessage =
    register.error instanceof HttpError ? register.error.message
    : register.error ? 'Registration failed' : null;

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Create account</h1>
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              {...field('email', { required: true })}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password (min 8 chars)</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              {...field('password', {
                required: true,
                minLength: { value: 8, message: 'Password must be at least 8 characters.' },
              })}
            />
            {errors.password?.message && (
              <p className="error" role="alert">{errors.password.message}</p>
            )}
          </div>
          {errorMessage && <div className="error" role="alert">{errorMessage}</div>}
          <button className="primary" type="submit" disabled={register.isPending}>
            {register.isPending ? 'Creating…' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
