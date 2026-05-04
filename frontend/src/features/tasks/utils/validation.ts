import { HttpError } from '../../../api/client';

export type FieldKey = 'title' | 'description' | 'dueDate' | 'tags' | 'other';

export interface ParsedErrors {
  banner: string;
  byField: Record<FieldKey, string[]>;
}

const FIELD_LABELS: Record<FieldKey, string> = {
  title: 'Title',
  description: 'Description',
  dueDate: 'Due date',
  tags: 'Tags',
  other: 'Form',
};

function bucketFor(rawKey: string): FieldKey {
  const key = rawKey.replace(/\[\d+\]/g, '').split('.')[0].toLowerCase();
  if (key.startsWith('title')) return 'title';
  if (key.startsWith('description')) return 'description';
  if (key.startsWith('duedate')) return 'dueDate';
  if (key.startsWith('tags') || key.startsWith('tag')) return 'tags';
  return 'other';
}

function humanize(message: string, field: FieldKey): string {
  const label = FIELD_LABELS[field];
  // FluentValidation default messages use quoted property names like "'Title' must not be empty.".
  // Replace the original property name with our friendlier label so the message reads cleanly.
  return message
    .replace(/'[A-Za-z][A-Za-z0-9_]*'/, `'${label}'`)
    .replace(/^['"]?[A-Za-z][A-Za-z0-9_]*['"]?\s+/, `${label} `);
}

export function emptyErrors(): ParsedErrors {
  return {
    banner: '',
    byField: { title: [], description: [], dueDate: [], tags: [], other: [] },
  };
}

export function parseSaveError(err: unknown): ParsedErrors {
  const result = emptyErrors();

  if (!(err instanceof HttpError)) {
    result.banner = 'Something went wrong while saving. Please try again.';
    return result;
  }

  const raw = err.details?.errors;
  if (err.status === 400 && raw && Object.keys(raw).length > 0) {
    for (const [key, msgs] of Object.entries(raw)) {
      const field = bucketFor(key);
      for (const m of msgs) result.byField[field].push(humanize(m, field));
    }
    const total = Object.values(result.byField).reduce((n, list) => n + list.length, 0);
    result.banner =
      total === 1
        ? "We couldn't save this task — please fix the issue below."
        : `We couldn't save this task — please fix the ${total} issues below.`;
    return result;
  }

  if (err.status === 401) {
    result.banner = 'Your session has expired. Please sign in again.';
  } else if (err.status === 404) {
    result.banner = 'This task no longer exists. Refresh the page to see the latest list.';
  } else if (err.status === 409) {
    result.banner = err.message || 'This change conflicts with the current data.';
  } else if (err.status >= 500) {
    result.banner = 'The server ran into a problem. Please try again in a moment.';
  } else {
    result.banner = err.message || 'Save failed.';
  }
  return result;
}
