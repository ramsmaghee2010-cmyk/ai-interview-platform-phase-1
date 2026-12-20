'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { AI_DISCLOSURE, BRAND_NAME } from '@/lib/config';
import { useApp } from '@/state/AppProvider';
import { ApiError } from '@/lib/api/client';
import { Badge, Banner, Button, Dialog, MicIcon, TrashIcon } from '@/components/ui';
import s from './layout.module.css';

export function SkipLink() {
  return (
    <a className={s.skip} href="#main">
      Skip to main content
    </a>
  );
}

export function AppHeader() {
  return (
    <header className={s.header}>
      <div className={s.headerInner}>
        <Link href="/" className={s.brand}>
          <span className={s.brandMark} aria-hidden="true"><MicIcon size={18} /></span>
          <span className={s.brandText}>{BRAND_NAME}</span>
          <span className="visually-hidden">{BRAND_NAME}, home</span>
        </Link>
        <Badge tone="warning">Development build</Badge>
      </div>
    </header>
  );
}

export function PageShell({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <main id="main" tabIndex={-1} className={s.main}>
      <div className={`${s.container} ${narrow ? s.narrow : ''}`}>{children}</div>
    </main>
  );
}

/** Footer "Delete my data" (S7-06, DD-20): shown only while a session exists. */
export function DeleteDataButton() {
  const { session, deleteMyData } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!session) return null;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await deleteMyData();
      setOpen(false);
      router.push('/');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'We could not delete your data. Please try again.');
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <TrashIcon size={18} /> Delete my data
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        title="Delete my data?"
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirm} loading={busy}>
              Delete my data
            </Button>
          </>
        }
      >
        <p>
          This removes your profile, consent choice, audio-check result and set-up for this session.
          It can&apos;t be undone. We&apos;ll then check that it is gone.
        </p>
        {error ? (
          <div style={{ marginTop: 'var(--space-3)' }}>
            <Banner tone="error">{error}</Banner>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}

export function AppFooter() {
  const { config, configError, storageOk } = useApp();
  let buildLine: string;
  if (config) {
    const sim = config.provider_mode === 'fake' ? 'simulated (fake)' : 'configured';
    buildLine = `${config.build_label[0]?.toUpperCase()}${config.build_label.slice(1)} build · speech, voice and AI services: ${sim}`;
  } else if (configError) {
    buildLine = 'Build status unavailable: the server could not be reached.';
  } else {
    buildLine = 'Checking build status…';
  }
  return (
    <footer className={s.footer}>
      <div className={s.footerInner}>
        {!storageOk ? (
          <Banner tone="warning" title="Browser storage is unavailable">
            Your entries are kept in memory only and will be lost if you refresh this page.
          </Banner>
        ) : null}
        <div className={s.footerRow}>
          <p className={s.footerText}>{AI_DISCLOSURE}</p>
          <DeleteDataButton />
        </div>
        <p className={s.buildLine} data-testid="build-line">{buildLine}</p>
      </div>
    </footer>
  );
}
