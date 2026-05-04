import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginPage } from '../LoginPage';
import { renderWithProviders } from '../../test-utils/render';
import { server } from '../../test-utils/msw-server';
import { StatusCodes } from 'http-status-codes';
import { getLoginHandler } from '../../api/__mocks__/handlers';

describe('LoginPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('signs in with valid credentials and stores token', async () => {
    server.use(getLoginHandler({ token: 'test-token', email: 'a@b.com' }));
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'a@b.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await screen.findByRole('button', { name: /sign in/i });
    expect(localStorage.getItem('todo_token')).toBe('test-token');
  });

  it('shows an error on bad credentials', async () => {
    server.use(
      getLoginHandler({ message: 'Invalid credentials.' }, StatusCodes.UNAUTHORIZED)
    );
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'a@b.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid credentials/i);
    expect(localStorage.getItem('todo_token')).toBeNull();
  });
});
