import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  /** Short text shown on the right, such as a price. */
  hint?: string;
  description?: string;
}

export interface SelectProps {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
}

/** Dropdown with keyboard support, used instead of the browser's native <select>. */
export function Select({ label, value, options, onChange, placeholder = 'Select', required, error }: SelectProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const show = () => {
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  };
  const pick = (index: number) => {
    if (options[index]) onChange(options[index].value);
    setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    if (event.key === 'Escape' || event.key === 'Tab') setOpen(false);
    else if (event.key === 'ArrowDown') setActive((i) => Math.min(options.length - 1, i + 1));
    else if (event.key === 'ArrowUp') setActive((i) => Math.max(0, i - 1));
    else if (event.key === 'Enter' || event.key === ' ') pick(active);
    else return;
    if (event.key !== 'Tab') event.preventDefault();
  };

  return (
    <div ref={rootRef} className="relative w-full">
      <label id={`${id}-label`} className="mb-1.5 block text-sm font-medium text-slate-800">
        {label}
        {required && <span className="ml-1 text-red-700" aria-hidden="true">*</span>}
      </label>
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={[
          'flex w-full min-h-[48px] items-center gap-3 rounded-xl border bg-white px-4 py-2.5 text-left shadow-sm transition',
          'focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25 hover:border-[#0E8492]',
          error ? 'border-red-600' : open ? 'border-[#0E8492] ring-2 ring-[#0E8492]/25' : 'border-slate-300',
        ].join(' ')}
      >
        <span className={['flex-1 truncate text-sm', selected ? 'font-medium text-slate-900' : 'text-slate-400'].join(' ')}>
          {selected?.label ?? placeholder}
        </span>
        {selected?.hint && <span className="shrink-0 text-xs font-medium text-slate-500">{selected.hint}</span>}
        <ChevronDown className={['h-4 w-4 shrink-0 text-slate-500 transition-transform', open ? 'rotate-180' : ''].join(' ')} aria-hidden="true" />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="absolute z-30 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={option.value === value}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(index)}
              className={['flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5', index === active ? 'bg-[#EFFCFC]' : ''].join(' ')}
            >
              <Check className={['mt-0.5 h-4 w-4 shrink-0 text-[#0E8492]', option.value === value ? '' : 'invisible'].join(' ')} aria-hidden="true" />
              <span className="flex-1">
                <span className="block text-sm font-medium text-slate-900">{option.label}</span>
                {option.description && <span className="mt-0.5 block text-xs text-slate-500 line-clamp-2">{option.description}</span>}
              </span>
              {option.hint && <span className="shrink-0 text-xs font-semibold text-[#1E3C66]">{option.hint}</span>}
            </li>
          ))}
        </ul>
      )}

      {error && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}
