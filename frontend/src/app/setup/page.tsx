import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SetupWizard } from '@/components/setup/SetupWizard';

export const metadata: Metadata = { title: 'Set-up' };

export default function SetupPage() {
  return (
    <Suspense fallback={<main id="main" tabIndex={-1} style={{ padding: 32 }}><h1 className="visually-hidden">Loading set-up</h1></main>}>
      <SetupWizard />
    </Suspense>
  );
}
