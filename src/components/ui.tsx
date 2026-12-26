import type { ReactNode } from 'react';
import { CloseIcon, SearchIcon } from './icons';

export function Meter({
  value,
  total,
  color = 'var(--color-brass)',
  label,
  className = '',
}: {
  value: number;
  total: number;
  color?: string;
  label: string;
  className?: string;
}) {
  const pct = total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      aria-label={label}
      className={`h-[3px] w-full rounded-full bg-[#1f2835] ${className}`}
    >
      <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-10 shrink-0 rounded-[4px] border border-linestrong bg-panel p-[2px]">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`h-full whitespace-nowrap rounded-[3px] px-3 text-[12px] leading-none transition-colors ${
              selected ? 'bg-raised text-ivory' : 'text-mist hover:text-ivory'
            }`}
          >
            {option.label}
            {option.count != null && (
              <span className={`ml-1.5 font-mono text-[10.5px] tabular ${selected ? 'text-brass' : 'text-faint'}`}>
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input
        type="search"
        className="field pl-9 pr-10"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-faint transition-colors hover:text-brass"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  className = '',
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  className?: string;
}) {
  return (
    <label
      className={`-ml-1 -mt-1.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center ${className}`}
    >
      <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} />
    </label>
  );
}

export function ChipButton({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`chip ${active ? 'chip-on' : ''}`}>
      {children}
      {count != null && (
        <span className={`font-mono text-[10.5px] tabular ${active ? 'text-brass' : 'text-faint'}`}>{count}</span>
      )}
    </button>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  label,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  label: string;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`select ${className}`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value} className="bg-panel text-ivory">
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[6px] border border-line px-6 py-10 text-center">
      <p className="text-[16px] font-semibold text-ivory">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-[48ch] text-[13px] leading-relaxed text-mist">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Toolbar({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>{children}</div>;
}

export function DataLoading({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10" aria-busy="true" aria-live="polite">
      <p className="text-[12.5px] text-faint">{label}</p>
      <div className="mt-4 max-w-xl space-y-2.5" aria-hidden="true">
        <div className="skeleton h-7 w-2/3" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-5/6" />
        <div className="skeleton mt-5 h-10 w-48" />
      </div>
      <span className="sr-only">Loading data...</span>
    </div>
  );
}

export function DataError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10">
      <div className="max-w-[560px] rounded-[6px] border border-[#6B3F36] bg-[#1c1312] px-5 py-5">
        <p className="text-[18px] font-semibold text-ivory">The data did not load</p>
        <p className="mt-2 text-[13px] leading-relaxed text-mist">
          {message}. The maps and trackers need this file before they can load.
        </p>
        <button type="button" className="btn btn-outline btn-sm mt-4" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}
