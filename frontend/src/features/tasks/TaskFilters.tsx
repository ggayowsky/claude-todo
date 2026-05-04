import { Controller, useFormContext } from 'react-hook-form';
import type { SortDirection, TaskSortBy, TaskStatusFilter } from '../../api/types';

import { MultiSelectDropdown } from '../../components/MultiSelectDropdown';

const STATUSES: TaskStatusFilter[] = ['All', 'Uncomplete', 'Overdue', 'Upcoming', 'Complete'];

export interface FiltersFormValues {
  search: string;
  status: TaskStatusFilter;
  selectedTags: string[];
  sortBy: TaskSortBy;
  sortDir: SortDirection;
}

export function TaskFilters() {
  const { register, control } = useFormContext<FiltersFormValues>();

  return (
    <div className="card filters-card">
      <div className="filters-row">
        <input
          aria-label="Search"
          placeholder="Search tasks…"
          className="filters-search"
          {...register('search')}
        />

        <div className="filters-controls">
          <select aria-label="Status" {...register('status')}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <Controller
            control={control}
            name="selectedTags"
            render={({ field }) => (
              <MultiSelectDropdown
                label="Tags"
                selected={field.value}
                onChange={field.onChange}
                placeholder="Search tags…"
              />
            )}
          />

          <select aria-label="Sort by" {...register('sortBy')}>
            <option value="CreatedAt">Sort: Created</option>
            <option value="Title">Sort: Name</option>
            <option value="DueDate">Sort: Due date</option>
          </select>

          <select aria-label="Sort direction" {...register('sortDir')}>
            <option value="Asc">↑ Asc</option>
            <option value="Desc">↓ Desc</option>
          </select>
        </div>
      </div>
    </div>
  );
}
