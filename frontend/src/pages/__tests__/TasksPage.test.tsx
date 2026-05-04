import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TasksPage } from '../TasksPage';
import { renderWithProviders } from '../../test-utils/render';
import { server } from '../../test-utils/msw-server';
import { emptyPage, pageOf } from '../../test-utils/fixtures';
import {
  getCreateTaskHandler,
  getListTagsHandler,
  getListTasksHandler,
  getToggleCompleteHandler,
} from '../../api/__mocks__/handlers';
import type { TaskResponse } from '../../api/types';

function makeTask(overrides: Partial<TaskResponse> = {}): TaskResponse {
  const now = '2026-05-04T00:00:00Z';
  return {
    id: 1,
    title: 'Task',
    description: null,
    dueDate: null,
    isComplete: false,
    createdAt: now,
    updatedAt: now,
    tags: [],
    ...overrides,
  };
}

function seedAuth() {
  localStorage.setItem('todo_token', 'test-token');
  localStorage.setItem('todo_email', 'a@b.com');
}

describe('TasksPage', () => {
  beforeEach(() => {
    localStorage.clear();
    seedAuth();
    // The form modal mounts <TagInput>, which queries /api/tags.
    server.use(getListTagsHandler(emptyPage()));
  });

  it('shows empty state when no tasks', async () => {
    server.use(getListTasksHandler(emptyPage(10)));
    renderWithProviders(<TasksPage />);
    expect(await screen.findByText(/no tasks match/i)).toBeInTheDocument();
  });

  it('creates a task and shows it in the list', async () => {
    server.use(getListTasksHandler(emptyPage(10)));
    const user = userEvent.setup();
    renderWithProviders(<TasksPage />);

    await screen.findByText(/no tasks match/i);
    await user.click(screen.getByRole('button', { name: /\+ new task/i }));

    const dialog = screen.getByRole('dialog', { name: /create task/i });
    await user.type(within(dialog).getByLabelText(/^title$/i), 'Buy milk');
    await user.type(within(dialog).getByLabelText(/description/i), 'whole');

    const created = makeTask({ id: 1, title: 'Buy milk', description: 'whole' });
    server.use(getCreateTaskHandler(created));
    server.use(getListTasksHandler(pageOf([created], 10)));

    await user.click(within(dialog).getByRole('button', { name: /save/i }));

    expect(await screen.findByText('Buy milk')).toBeInTheDocument();
    expect(screen.queryByText('whole')).not.toBeInTheDocument();
  });

  it('toggles complete via checkbox', async () => {
    const initial = makeTask({ id: 5, title: 'Walk dog' });
    server.use(getListTasksHandler(pageOf([initial], 10)));
    const user = userEvent.setup();
    renderWithProviders(<TasksPage />);
    await screen.findByText('Walk dog');

    server.use(getToggleCompleteHandler({ ...initial, isComplete: true }));

    const checkbox = await screen.findByRole('checkbox', {
      name: /mark walk dog complete/i,
    });
    await user.click(checkbox);

    await screen.findByRole('checkbox', { name: /mark walk dog incomplete/i });
  });

  it('filters by status', async () => {
    const taskA = makeTask({ id: 1, title: 'Task A', isComplete: true });
    const taskB = makeTask({ id: 2, title: 'Task B', isComplete: false });

    server.use(getListTasksHandler(pageOf([taskA, taskB], 10)));
    const user = userEvent.setup();
    renderWithProviders(<TasksPage />);
    await screen.findByText('Task A');
    await screen.findByText('Task B');

    server.use(getListTasksHandler(pageOf([taskA], 10)));
    await user.selectOptions(screen.getByLabelText(/^status$/i), 'Complete');
    expect(await screen.findByText('Task A')).toBeInTheDocument();
    expect(screen.queryByText('Task B')).not.toBeInTheDocument();

    server.use(getListTasksHandler(pageOf([taskB], 10)));
    await user.selectOptions(screen.getByLabelText(/^status$/i), 'Uncomplete');
    expect(await screen.findByText('Task B')).toBeInTheDocument();
    expect(screen.queryByText('Task A')).not.toBeInTheDocument();
  });

  it('shows a per-field error when required title is missing', async () => {
    server.use(getListTasksHandler(emptyPage(10)));
    const user = userEvent.setup();
    renderWithProviders(<TasksPage />);
    await screen.findByText(/no tasks match/i);

    await user.click(screen.getByRole('button', { name: /\+ new task/i }));
    const dialog = screen.getByRole('dialog', { name: /create task/i });
    await user.click(within(dialog).getByRole('button', { name: /save/i }));

    expect(await within(dialog).findByText(/title is required/i)).toBeInTheDocument();
    const titleInput = within(dialog).getByLabelText(/^title$/i);
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('searches by title', async () => {
    const buyMilk = makeTask({ id: 1, title: 'Buy milk' });
    const walkDog = makeTask({ id: 2, title: 'Walk dog' });

    server.use(getListTasksHandler(pageOf([buyMilk, walkDog], 10)));
    const user = userEvent.setup();
    renderWithProviders(<TasksPage />);
    await screen.findByText('Buy milk');
    await screen.findByText('Walk dog');

    server.use(getListTasksHandler(pageOf([buyMilk], 10)));
    await user.type(screen.getByLabelText(/^search$/i, { selector: 'input' }), 'milk');
    await waitFor(() => {
      expect(screen.queryByText('Walk dog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Buy milk')).toBeInTheDocument();
  });
});
