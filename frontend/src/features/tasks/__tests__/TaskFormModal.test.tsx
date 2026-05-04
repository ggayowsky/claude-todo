import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskFormModal } from '../TaskFormModal';
import { renderWithProviders } from '../../../test-utils/render';
import { server } from '../../../test-utils/msw-server';
import { emptyPage } from '../../../test-utils/fixtures';
import {
  getCreateTaskHandler,
  getListTagsHandler,
  getUpdateTaskHandler,
} from '../../../api/__mocks__/handlers';
import { setToken } from '../../../api/client';
import type { TaskResponse } from '../../../api/types';

function existingTask(overrides: Partial<TaskResponse> = {}): TaskResponse {
  return {
    id: 1,
    title: 'Old title',
    description: 'old desc',
    dueDate: null,
    isComplete: false,
    createdAt: '2026-05-01T00:00:00Z',
    updatedAt: '2026-05-01T00:00:00Z',
    tags: ['existing'],
    ...overrides,
  };
}

describe('TaskFormModal', () => {
  beforeEach(() => {
    localStorage.clear();
    setToken('test-token');
    // Every render of the modal mounts <TagInput> which queries /api/tags.
    server.use(getListTagsHandler(emptyPage()));
  });

  it('renders the create dialog with empty fields when task is null', () => {
    renderWithProviders(<TaskFormModal task={null} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: /create task/i });
    expect(within(dialog).getByRole('heading', { name: /new task/i })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^title$/i)).toHaveValue('');
    expect(within(dialog).getByLabelText(/description/i)).toHaveValue('');
    expect(within(dialog).getByRole('button', { name: /^save$/i })).toBeEnabled();
  });

  it('renders the edit dialog pre-filled from the task prop', () => {
    renderWithProviders(
      <TaskFormModal
        task={existingTask({ title: 'Buy milk', description: 'whole', tags: ['home'] })}
        onClose={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog', { name: /edit task/i });
    expect(within(dialog).getByRole('heading', { name: /edit task/i })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^title$/i)).toHaveValue('Buy milk');
    expect(within(dialog).getByLabelText(/description/i)).toHaveValue('whole');
    expect(within(dialog).getByText('home')).toBeInTheDocument();
  });

  it('creates a task and calls onClose on success', async () => {
    server.use(getCreateTaskHandler(existingTask({ id: 7, title: 'New task', description: 'desc' })));
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskFormModal task={null} onClose={onClose} />);
    const dialog = screen.getByRole('dialog');

    await user.type(within(dialog).getByLabelText(/^title$/i), 'New task');
    await user.type(within(dialog).getByLabelText(/description/i), 'desc');
    await user.click(within(dialog).getByRole('button', { name: /^save$/i }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('updates an existing task and calls onClose on success', async () => {
    const task = existingTask({ id: 1, title: 'Old' });
    server.use(getUpdateTaskHandler({ ...task, title: 'New title' }));
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskFormModal task={task} onClose={onClose} />);
    const dialog = screen.getByRole('dialog');

    const titleInput = within(dialog).getByLabelText(/^title$/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'New title');
    await user.click(within(dialog).getByRole('button', { name: /^save$/i }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('shows a client-side error and blocks submission when title is empty', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskFormModal task={null} onClose={onClose} />);
    const dialog = screen.getByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /^save$/i }));

    expect(await within(dialog).findByText(/title is required/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^title$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes when Cancel is clicked', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskFormModal task={null} onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape key press', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskFormModal task={null} onClose={onClose} />);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the backdrop is clicked', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskFormModal task={null} onClose={onClose} />);

    const backdrop = screen.getByRole('dialog');
    await user.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clicking inside the modal does not close it', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskFormModal task={null} onClose={onClose} />);

    await user.click(screen.getByRole('heading', { name: /new task/i }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
