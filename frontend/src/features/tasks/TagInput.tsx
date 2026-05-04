import { useCallback, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { useTags } from '../../data/queries';

interface Props {
  value: string[];
  onChange: (tags: string[]) => void;
}

const SUGGESTION_PAGE_SIZE = 8;

export function TagInput({ value, onChange }: Props) {
  const [input, setInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const { data } = useTags({
    pageSize: SUGGESTION_PAGE_SIZE,
    search: input.trim() || undefined,
  });
  const items = data?.items ?? [];
  const totalItems = data?.totalItems ?? 0;
  const suggestions = items.filter((t) => !value.includes(t.name));
  const remaining = Math.max(0, totalItems - items.length);

  const add = useCallback(
    (tag: string) => {
      const trimmed = tag.trim();
      if (!trimmed) return;
      if (value.some((t) => t.toLowerCase() === trimmed.toLowerCase())) return;
      onChange([...value, trimmed]);
      setInput('');
    },
    [value, onChange]
  );

  const remove = useCallback(
    (tag: string) => onChange(value.filter((t) => t !== tag)),
    [value, onChange]
  );

  const onInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setInput(e.target.value),
    []
  );

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        add(input);
      } else if (e.key === 'Backspace' && !input && value.length) {
        remove(value[value.length - 1]);
      }
    },
    [add, remove, input, value]
  );

  const onFocus = useCallback(() => setShowSuggestions(true), []);
  const onBlur = useCallback(
    () => window.setTimeout(() => setShowSuggestions(false), 150),
    []
  );

  return (
    <div className="tag-input-wrap">
      <div className="row tag-input-row">
        {value.map((t) => (
          <TagChip key={t} name={t} onRemove={remove} />
        ))}
        <input
          aria-label="Add tag"
          value={input}
          onChange={onInputChange}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          onBlur={onBlur}
          placeholder="Add tag…"
          className="tag-input-text"
        />
      </div>
      {showSuggestions && (suggestions.length > 0 || remaining > 0) && (
        <div className="tag-suggestions" role="listbox">
          {suggestions.map((s) => (
            <SuggestionButton key={s.id} name={s.name} onPick={add} />
          ))}
          {remaining > 0 && (
            <div className="tag-suggestions-more">
              + {remaining} more — keep typing to filter
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface TagChipProps {
  name: string;
  onRemove: (name: string) => void;
}

function TagChip({ name, onRemove }: TagChipProps) {
  const handleClick = useCallback(() => onRemove(name), [onRemove, name]);
  return (
    <span className="tag">
      {name}
      <button
        type="button"
        aria-label={`Remove ${name}`}
        onClick={handleClick}
        className="tag-chip-remove"
      >
        ×
      </button>
    </span>
  );
}

interface SuggestionButtonProps {
  name: string;
  onPick: (name: string) => void;
}

function SuggestionButton({ name, onPick }: SuggestionButtonProps) {
  const handleClick = useCallback(() => onPick(name), [onPick, name]);
  return (
    <button type="button" role="option" aria-selected="false" onClick={handleClick}>
      {name}
    </button>
  );
}
