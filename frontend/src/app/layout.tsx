import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@/styles/globals.css';
import { AppFooter, AppHeader, SkipLink } from '@/components/layout/Layout';
import { BRAND_NAME } from '@/lib/config';
import { AppProvider } from '@/state/AppProvider';

export const metadata: Metadata = {
  title: { default: BRAND_NAME, template: `%s · ${BRAND_NAME}` },
  description: `${BRAND_NAME} (development build): practice interviews with an AI interviewer. Live voice interviews are not available yet.`,
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppProvider>
          <SkipLink />
          <AppHeader />
          {children}
          <AppFooter />
        </AppProvider>
      </body>
    </html>
  );
}
