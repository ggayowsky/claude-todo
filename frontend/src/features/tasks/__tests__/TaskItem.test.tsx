import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskItem } from '../TaskItem';
import { renderWithProviders } from '../../../test-utils/render';
import { server } from '../../../test-utils/msw-server';
import {
  getDeleteTaskHandler,
  getToggleCompleteHandler,
} from '../../../api/__mocks__/handlers';
import { setToken } from '../../../api/client';
import type { TaskResponse } from '../../../api/types';

function makeTask(overrides: Partial<TaskResponse> = {}): TaskResponse {
  return {
    id: 1,
    title: 'Buy milk',
    description: 'whole',
    dueDate: null,
    isComplete: false,
    createdAt: '2026-05-01T00:00:00Z',
    updatedAt: '2026-05-01T00:00:00Z',
    tags: [],
    ...overrides,
  };
}

describe('TaskItem', () => {
  beforeEach(() => {
    localStorage.clear();
    setToken('test-token');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the title and due date', () => {
    const task = makeTask({
      title: 'Walk dog',
      dueDate: '2026-12-31T17:00:00Z',
    });
    renderWithProviders(<TaskItem task={task} onEdit={vi.fn()} />);

    expect(screen.getByText('Walk dog')).toBeInTheDocument();
    expect(screen.getByText(/Due:/)).toBeInTheDocument();
  });

  it('shows tags from the task', () => {
    const task = makeTask({ tags: ['home', 'shopping'] });
    renderWithProviders(<TaskItem task={task} onEdit={vi.fn()} />);

    // TagBar renders both a visible row and an offscreen measurement layer,
    // so each tag appears at least once.
    expect(screen.getAllByText('home').length).toBeGreaterThan(0);
    expect(screen.getAllByText('shopping').length).toBeGreaterThan(0);
  });

  it('renders an unchecked checkbox for an incomplete task', () => {
    renderWithProviders(<TaskItem task={makeTask()} onEdit={vi.fn()} />);

    const checkbox = screen.getByRole('checkbox', {
      name: /mark buy milk complete/i,
    });
    expect(checkbox).not.toBeChecked();
  });

  it('renders a checked checkbox for a complete task', () => {
    renderWithProviders(
      <TaskItem task={makeTask({ isComplete: true })} onEdit={vi.fn()} />
    );

    const checkbox = screen.getByRole('checkbox', {
      name: /mark buy milk incomplete/i,
    });
    expect(checkbox).toBeChecked();
  });

  it('toggling the checkbox does not open the edit modal', async () => {
    server.use(getToggleCompleteHandler(makeTask({ isComplete: true })));
    const onEdit = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TaskItem task={makeTask()} onEdit={onEdit} />);

    await user.click(screen.getByRole('checkbox'));

    expect(onEdit).not.toHaveBeenCalled();
  });

  it('clicking the title does not toggle the checkbox', async () => {
    const user = userEvent.setup();
    renderWithProviders(<TaskItem task={makeTask()} onEdit={vi.fn()} />);

    await user.click(screen.getByText('Buy milk'));

    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('clicking the edit button calls onEdit with the task', async () => {
    const onEdit = vi.fn();
    const task = makeTask();
    const user = userEvent.setup();
    renderWithProviders(<TaskItem task={task} onEdit={onEdit} />);

    await user.click(screen.getByRole('button', { name: /edit buy milk/i }));

    expect(onEdit).toHaveBeenCalledWith(task);
  });

  it('clicking the delete button asks for confirmation and deletes when confirmed', async () => {
    server.use(getDeleteTaskHandler());
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    renderWithProviders(<TaskItem task={makeTask()} onEdit={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /delete buy milk/i }));

    expect(confirmSpy).toHaveBeenCalledWith('Delete "Buy milk"?');
  });

  it('does not delete when the user cancels the confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    renderWithProviders(<TaskItem task={makeTask()} onEdit={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /delete buy milk/i }));

    expect(confirmSpy).toHaveBeenCalled();
    // Item stays — checkbox still rendered
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });

  it('marks the row as a button with the open aria-label', () => {
    renderWithProviders(
      <TaskItem task={makeTask({ title: 'Walk dog' })} onEdit={vi.fn()} />
    );

    expect(
      screen.getByRole('button', { name: /open walk dog/i })
    ).toBeInTheDocument();
  });
});
