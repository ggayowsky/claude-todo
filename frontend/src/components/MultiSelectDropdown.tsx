import { useCallback, useEffect, useRef, useState } from 'react';
import { useTags } from '../data/queries';

interface Props {
  label: string;
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  pageSize?: number;
}

export function MultiSelectDropdown({
  label,
  selected,
  onChange,
  placeholder = 'Search…',
  pageSize = 20,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useTags({
    pageSize,
    search: search.trim() || undefined,
  });
  const items = data?.items ?? [];
  const totalItems = data?.totalItems ?? 0;
  const remaining = Math.max(0, totalItems - items.length);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggle = useCallback(
    (name: string) => {
      onChange(
        selected.includes(name) ? selected.filter((s) => s !== name) : [...selected, name]
      );
    },
    [selected, onChange]
  );

  const toggleOpen = useCallback(() => setOpen((o) => !o), []);
  const onSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value),
    []
  );
  const clearAll = useCallback(() => onChange([]), [onChange]);

  const summary =
    selected.length === 0
      ? label
      : selected.length === 1
        ? selected[0]
        : `${label} (${selected.length})`;

  return (
    <div ref={wrapRef} className="multiselect">
      <button
        type="button"
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={selected.length > 0 ? 'active' : ''}
      >
        {summary} ▾
      </button>
      {open && (
        <div role="listbox" aria-label={label} className="multiselect-panel">
          <input
            value={search}
            onChange={onSearchChange}
            placeholder={placeholder}
            aria-label={`Search ${label}`}
            className="multiselect-search"
          />
          <div className="multiselect-list">
            {isLoading && <div className="multiselect-status">Loading…</div>}
            {!isLoading && items.length === 0 && (
              <div className="multiselect-status">No matches</div>
            )}
            {items.map((o) => (
              <Option
                key={o.id}
                name={o.name}
                checked={selected.includes(o.name)}
                onToggle={toggle}
              />
            ))}
            {remaining > 0 && (
              <div className="multiselect-more">
                + {remaining} more — type to search
              </div>
            )}
          </div>
          {selected.length > 0 && (
            <button type="button" onClick={clearAll} className="multiselect-clear">
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface OptionProps {
  name: string;
  checked: boolean;
  onToggle: (name: string) => void;
}

function Option({ name, checked, onToggle }: OptionProps) {
  const handleChange = useCallback(() => onToggle(name), [onToggle, name]);
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLLabelElement>) => e.preventDefault(),
    []
  );
  return (
    <label
      role="option"
      aria-selected={checked}
      className="multiselect-option"
      onMouseDown={handleMouseDown}
    >
      <input type="checkbox" checked={checked} onChange={handleChange} />
      {name}
    </label>
  );
}
