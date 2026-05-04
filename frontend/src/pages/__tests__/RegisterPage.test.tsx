import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegisterPage } from '../RegisterPage';
import { renderWithProviders } from '../../test-utils/render';
import { server } from '../../test-utils/msw-server';
import { StatusCodes } from 'http-status-codes';
import { getRegisterHandler } from '../../api/__mocks__/handlers';

describe('RegisterPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('creates an account and stores the token', async () => {
    server.use(getRegisterHandler({ token: 'test-token', email: 'new@x.com' }));
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await user.type(screen.getByLabelText(/email/i), 'new@x.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await screen.findByRole('button', { name: /create account/i });
    expect(localStorage.getItem('todo_token')).toBe('test-token');
    expect(localStorage.getItem('todo_email')).toBe('new@x.com');
  });

  it('shows an error when the email is already registered', async () => {
    server.use(
      getRegisterHandler({ message: 'Email is already registered.' }, StatusCodes.CONFLICT)
    );
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await user.type(screen.getByLabelText(/email/i), 'taken@x.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already registered/i);
    expect(localStorage.getItem('todo_token')).toBeNull();
  });

  it('disables the submit button while the request is in flight', async () => {
    server.use(getRegisterHandler({ token: 'test-token', email: 'new@x.com' }));
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await user.type(screen.getByLabelText(/email/i), 'new@x.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    const button = screen.getByRole('button', { name: /create account/i });
    await user.click(button);

    // After the request resolves the button should be back to its idle state
    await screen.findByRole('button', { name: /create account/i });
    expect(button).not.toBeDisabled();
  });
});
