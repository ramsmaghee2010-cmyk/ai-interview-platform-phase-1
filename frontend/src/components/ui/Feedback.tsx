import type { CSSProperties, ReactNode } from 'react';
import { AlertIcon, CheckIcon, InfoIcon, WarningIcon } from './Icons';
import { Button } from './Button';
import s from './ui.module.css';

export function Spinner({ size = 24, label = 'Loading' }: { size?: number; label?: string }) {
  return (
    <span role="status" style={{ display: 'inline-flex' }}>
      <svg className={s.spinner} width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="visually-hidden">{label}</span>
    </span>
  );
}

export function Skeleton({ width = '100%', height = 16 }: { width?: string | number; height?: number }) {
  const style: CSSProperties = { width, height };
  return <div className={s.skeleton} style={style} aria-hidden="true" />;
}

type Tone = 'neutral' | 'success' | 'warning' | 'info' | 'danger';

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`${s.badge} ${s[`badge-${tone}`]}`}>{children}</span>;
}

type BannerTone = 'info' | 'warning' | 'error' | 'success';

export function Banner({
  tone = 'info',
  title,
  children,
  actions,
  role,
  id,
}: {
  tone?: BannerTone;
  title?: string;
  children?: ReactNode;
  actions?: ReactNode;
  role?: 'status' | 'alert' | 'note';
  id?: string;
}) {
  const Icon = { info: InfoIcon, warning: WarningIcon, error: AlertIcon, success: CheckIcon }[tone];
  const r = role ?? (tone === 'error' ? 'alert' : tone === 'info' ? 'note' : 'status');
  return (
    <div id={id} className={`${s.banner} ${s[`banner-${tone}`]}`} role={r}>
      <span className={s.bannerIcon}><Icon size={20} /></span>
      <div className={s.bannerBody}>
        {title ? <p className={s.bannerTitle}>{title}</p> : null}
        {children ? <div>{children}</div> : null}
        {actions ? <div className={s.bannerActions}>{actions}</div> : null}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel = 2,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3;
}) {
  const H = `h${headingLevel}` as 'h1' | 'h2' | 'h3';
  return (
    <div className={s.state}>
      <span className={s.stateIcon}>{icon ?? <InfoIcon size={26} />}</span>
      <H>{title}</H>
      {description ? <p className={s.stateText}>{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  retrying = false,
  headingLevel = 2,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  headingLevel?: 1 | 2 | 3;
}) {
  const H = `h${headingLevel}` as 'h1' | 'h2' | 'h3';
  return (
    <div className={s.state} role="alert">
      <span className={`${s.stateIcon} ${s.stateIconError}`}><AlertIcon size={26} /></span>
      <H>{title}</H>
      <p className={s.stateText}>{message}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry} loading={retrying}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
