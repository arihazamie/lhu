import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { X } from 'lucide-react';

interface OfficerNameInputProps {
  label: string;
  placeholder: string;
  value: string;
  registration: UseFormRegisterReturn;
  suggestions: string[];
  onSelect: (name: string) => void;
  onRemoveSuggestion: (name: string) => void;
  error?: string;
}

export function OfficerNameInput({
  label,
  placeholder,
  value,
  registration,
  suggestions,
  onSelect,
  onRemoveSuggestion,
  error,
}: OfficerNameInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);

  const query = value.trim().toLowerCase();
  const matches = suggestions.filter((name) => {
    const lower = name.toLowerCase();
    if (query && lower === query) return false;
    return !query || lower.includes(query);
  });

  const showMenu = open && matches.length > 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showMenu) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? matches.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIdx >= 0 && matches[activeIdx]) {
      e.preventDefault();
      onSelect(matches[activeIdx]);
      setOpen(false);
      setActiveIdx(-1);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
    }
  };

  return (
    <div className="relative">
      <label className="lhu-label">{label}</label>
      <input
        type="text"
        autoComplete="off"
        placeholder={placeholder}
        {...registration}
        onFocus={() => {
          setOpen(true);
          setActiveIdx(-1);
        }}
        onBlur={(e) => {
          void registration.onBlur(e);
          setOpen(false);
          setActiveIdx(-1);
        }}
        onChange={(e) => {
          void registration.onChange(e);
          setOpen(true);
          setActiveIdx(-1);
        }}
        onKeyDown={handleKeyDown}
        className={`lhu-input ${error ? 'is-error' : ''}`}
      />

      {showMenu && (
        <ul
          role="listbox"
          aria-label="Histori nama petugas"
          className="absolute right-0 left-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-lg border border-[var(--line)] bg-[var(--panel)] py-1 shadow-lg"
        >
          {matches.map((name, idx) => (
            <li
              key={name}
              role="option"
              aria-selected={idx === activeIdx}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-[13.5px] ${
                idx === activeIdx
                  ? 'bg-[var(--bg)] text-[var(--brand)]'
                  : 'text-[var(--ink)] hover:bg-[var(--bg)]'
              }`}
            >
              <button
                type="button"
                onMouseDown={(e) => {
                  // Prevent input blur before value is applied
                  e.preventDefault();
                  onSelect(name);
                  setOpen(false);
                  setActiveIdx(-1);
                }}
                className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left font-medium text-inherit cursor-pointer"
              >
                {name}
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onRemoveSuggestion(name);
                }}
                aria-label={`Hapus ${name} dari histori`}
                title="Hapus dari histori"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--mute)] hover:text-[var(--bad-ink)] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="lhu-error">{error}</p>}
    </div>
  );
}
