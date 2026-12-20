import type { ButtonHTMLAttributes, ReactNode } from 'react';
import s from './ui.module.css';
import { Spinner } from './Feedback';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  large?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  loading = false,
  large = false,
  fullWidth = false,
  disabled,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [s.btn, s[variant], large ? s.lg : '', fullWidth ? s.full : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size={18} label="Working" /> : null}
      {children}
    </button>
  );
}

/** Anchor styled as a button (in-page links only; never a dead control). */
export function ButtonLink({
  href,
  variant = 'secondary',
  large = false,
  children,
}: {
  href: string;
  variant?: Variant;
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <a href={href} className={[s.btn, s[variant], large ? s.lg : ''].filter(Boolean).join(' ')}>
      {children}
    </a>
  );
}
