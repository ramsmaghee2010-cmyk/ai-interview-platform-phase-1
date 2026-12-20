'use client';

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { AlertIcon, CheckIcon, CloseIcon, PlusIcon } from './Icons';
import { Button } from './Button';
import s from './ui.module.css';

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
}

function FieldShell({ id, label, hint, error, required, children }: FieldShellProps) {
  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.label}>
        {label}
        {required ? <span className={s.required} aria-hidden="true"> *</span> : null}
      </label>
      {hint ? <p id={`${id}-hint`} className={s.hint}>{hint}</p> : null}
      {children}
      {error ? (
        <p id={`${id}-error`} className={s.error}>
          <AlertIcon size={16} style={{ flex: 'none', marginTop: 3 }} />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string | null) {
  const ids = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return ids || undefined;
}

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string | null;
  id?: string;
  inputRef?: Ref<HTMLInputElement>;
}

export function TextField({ label, value, onChange, hint, error, id, inputRef, required, ...rest }: TextFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} required={required}>
      <input
        id={fid}
        ref={inputRef}
        className={s.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, hint, error)}
        aria-required={required || undefined}
        {...rest}
      />
    </FieldShell>
  );
}

/** Decimal number entry as text (exact decimals, no float quirks of type=number). */
export function NumberField(props: Omit<TextFieldProps, 'type' | 'inputMode'>) {
  return <TextField {...props} type="text" inputMode="decimal" autoComplete="off" />;
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder = 'Choose one',
  hint,
  error,
  id,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  error?: string | null;
  id?: string;
  required?: boolean;
}) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} required={required}>
      <select
        id={fid}
        className={s.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, hint, error)}
        aria-required={required || undefined}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}

export function ChipInput({
  label,
  values,
  onChange,
  max,
  maxLen,
  hint,
  error,
  addLabel,
  id,
  required,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  max: number;
  maxLen: number;
  hint?: string;
  error?: string | null;
  addLabel: string;
  id?: string;
  required?: boolean;
}) {
  const auto = useId();
  const fid = id ?? auto;
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  function commit() {
    const t = text.trim();
    if (!t) return;
    if (t.length > maxLen) {
      setLocalError(`Keep each entry to ${maxLen} characters or fewer.`);
      return;
    }
    if (values.some((v) => v.toLowerCase() === t.toLowerCase())) {
      setLocalError(`“${t}” is already added.`);
      return;
    }
    if (values.length >= max) {
      setLocalError(`You can add up to ${max}.`);
      return;
    }
    setLocalError(null);
    onChange([...values, t]);
    setNote(`Added ${t}.`);
    setText('');
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Backspace' && text === '' && values.length > 0) {
      const last = values[values.length - 1];
      onChange(values.slice(0, -1));
      setNote(`Removed ${last}.`);
    }
  }

  const shownError = localError ?? error ?? null;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={shownError} required={required}>
      <div className={s.chipRow}>
        <input
          id={fid}
          className={s.input}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setLocalError(null);
          }}
          onKeyDown={onKey}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={describedBy(fid, hint, shownError)}
          aria-required={required || undefined}
          autoComplete="off"
        />
        <Button variant="secondary" onClick={commit} aria-label={addLabel}>
          <PlusIcon size={18} /> Add
        </Button>
      </div>
      {values.length > 0 ? (
        <ul className={s.chips} aria-label={`${label}, added`}>
          {values.map((v) => (
            <li key={v} className={s.chip}>
              {v}
              <button
                type="button"
                className={s.chipRemove}
                aria-label={`Remove ${v}`}
                onClick={() => {
                  onChange(values.filter((x) => x !== v));
                  setNote(`Removed ${v}.`);
                }}
              >
                <CloseIcon size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <span className="visually-hidden" role="status" aria-live="polite">{note}</span>
    </FieldShell>
  );
}

export interface RadioCardOption<T extends string | number> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
  badge?: ReactNode;
}

export function RadioCardGroup<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  columns = 2,
  hint,
  error,
  required,
}: {
  legend: string;
  name: string;
  options: RadioCardOption<T>[];
  value: T | '';
  onChange: (value: T) => void;
  columns?: 1 | 2 | 3;
  hint?: string;
  error?: string | null;
  required?: boolean;
}) {
  const id = useId();
  const described = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return (
    <fieldset className={s.fieldset} aria-describedby={described || undefined}>
      <legend className={s.legend}>
        {legend}
        {required ? <span className={s.required} aria-hidden="true"> *</span> : null}
      </legend>
      {hint ? <p id={`${id}-hint`} className={s.hint}>{hint}</p> : null}
      <div className={`${s.cards} ${columns === 3 ? s.cols3 : columns === 2 ? s.cols2 : ''}`}>
        {options.map((o) => {
          const selected = value === o.value;
          const cid = `${id}-${String(o.value)}`;
          return (
            <label
              key={String(o.value)}
              htmlFor={cid}
              className={[s.card, selected ? s.cardSelected : '', o.disabled ? s.cardDisabled : ''].join(' ')}
            >
              <input
                id={cid}
                className={s.cardInput}
                type="radio"
                name={name}
                value={String(o.value)}
                checked={selected}
                disabled={o.disabled}
                aria-disabled={o.disabled || undefined}
                onChange={() => onChange(o.value)}
              />
              <span className={s.radioDot} aria-hidden="true">
                {selected ? <CheckIcon size={14} strokeWidth={3} /> : null}
              </span>
              <span className={s.cardBody}>
                <span className={s.cardTitle}>
                  {o.label}
                  {o.badge}
                </span>
                {o.description ? <span className={s.cardDesc}>{o.description}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={`${id}-error`} className={s.error}>
          <AlertIcon size={16} style={{ flex: 'none', marginTop: 3 }} />
          <span>{error}</span>
        </p>
      ) : null}
    </fieldset>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  id,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  id?: string;
}) {
  const auto = useId();
  const cid = id ?? auto;
  return (
    <div className={s.checkRow}>
      <input id={cid} className={s.checkInput} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={cid}>{label}</label>
    </div>
  );
}
