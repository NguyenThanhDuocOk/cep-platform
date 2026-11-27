import { ChevronDown } from 'lucide-react';
import type { ReactNode, SelectHTMLAttributes } from 'react';

type Option = { value: string; label: string };

export function SelectField({ label, options, compact = false, leadingIcon, ...props }: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string; options: Option[]; compact?: boolean; leadingIcon?: ReactNode;
}) {
  return (
    <label className={compact ? 'field field-compact' : 'field'}>
      <span>{label}</span>
      <span className="select-wrap">
        {leadingIcon && <span className="select-icon" aria-hidden="true">{leadingIcon}</span>}
        <select aria-label={label} {...props}>{options.map(({ value, label: text }) => <option key={value} value={value}>{text}</option>)}</select>
        <ChevronDown size={16} aria-hidden="true" />
      </span>
    </label>
  );
}
