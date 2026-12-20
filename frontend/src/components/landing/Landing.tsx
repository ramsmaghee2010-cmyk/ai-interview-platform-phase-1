'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageShell } from '@/components/layout/Layout';
import {
  ArrowRightIcon, Badge, Banner, BuildingIcon, Button, ButtonLink, Card, DocumentIcon,
  InfoIcon, ReportIcon, ShieldIcon, TargetIcon, TrashIcon, LockIcon,
} from '@/components/ui';
import { ApiError } from '@/lib/api/client';
import { AI_DISCLOSURE, BRAND_NAME, DEV_BUILD_NOTICE } from '@/lib/config';
import { useApp } from '@/state/AppProvider';
import { HeroIllustration } from './HeroIllustration';
import s from './landing.module.css';

const HOW_IT_WORKS = [
  { title: 'Start as a guest', body: 'No sign-up. Your session lives in this browser tab.' },
  { title: 'Tell us about you', body: 'Name, experience, target roles and key skills.' },
  { title: 'Review the notice', body: 'Read the AI disclosure and choose whether to continue.' },
  { title: 'Check your audio', body: 'Test your microphone and speakers. Nothing is recorded.' },
  { title: 'Set up and confirm', body: 'Pick a role, level and duration, then review your set-up.' },
];

const EXPERIENCES = [
  { id: 'jd', title: 'JD interview', icon: <DocumentIcon size={22} />, body: 'Practise against a specific job description.', available: false },
  { id: 'role', title: 'Role and level', icon: <TargetIcon size={22} />, body: 'Choose a role and an experience level, then set a duration.', available: true },
  { id: 'company', title: 'Company + role', icon: <BuildingIcon size={22} />, body: 'Practise for a specific company and role.', available: false },
  { id: 'report', title: 'Report and coaching', icon: <ReportIcon size={22} />, body: 'Review your practice session and get coaching.', available: false },
];

const PRINCIPLES = [
  { icon: <ShieldIcon size={20} />, title: 'Practice only', body: 'This is an AI interviewer for practice. It is not used for hiring decisions.' },
  { icon: <LockIcon size={20} />, title: 'No audio stored by default', body: 'The platform does not store your audio by default.' },
  { icon: <TrashIcon size={20} />, title: 'Delete my data', body: 'You can delete your session data whenever you want.' },
];

export function Landing() {
  const app = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      await app.startGuest();
      router.push('/setup?step=profile');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'We could not start a session. Please try again.');
      setBusy(false);
    }
  }

  const hasSession = app.status === 'ready' && app.session !== null;

  return (
    <PageShell>
      {app.flash ? (
        <div className={s.flash}>
          <Banner tone="info" role="status">{app.flash}</Banner>
        </div>
      ) : null}
      <section className={s.hero} aria-labelledby="hero-heading">
        <div className={s.heroCopy}>
          <div className={s.eyebrow}>
            <Badge tone="warning">Development build</Badge>
            <Badge tone="neutral">Practice only</Badge>
          </div>
          <h1 id="hero-heading">Practise interviews with an AI interviewer</h1>
          <p className={s.subhead}>
            {BRAND_NAME} is designed to help you rehearse out loud, at your own pace. {DEV_BUILD_NOTICE}
          </p>
          <div className={s.ctaRow}>
            <Button large onClick={start} loading={busy} disabled={app.status !== 'ready'}>
              {hasSession ? 'Start again as guest' : 'Start as guest'} <ArrowRightIcon size={20} />
            </Button>
            {hasSession ? (
              <Button large variant="secondary" onClick={() => router.push('/setup?step=profile')}>
                Continue set-up
              </Button>
            ) : null}
            <ButtonLink href="#how-it-works" large variant="ghost">How it works</ButtonLink>
          </div>
          {error ? (
            <Banner tone="error" title="Could not start">
              {error}
            </Banner>
          ) : null}
          <p className={s.disclosure}>
            <InfoIcon size={18} className={s.disclosureIcon} />
            <span>{AI_DISCLOSURE}</span>
          </p>
        </div>
        <HeroIllustration />
      </section>

      <section id="how-it-works" className={s.section} aria-labelledby="how-heading">
        <div className={s.sectionHead}>
          <h2 id="how-heading">How it works</h2>
          <p className={s.sectionLead}>The set-up you can complete in this build, in the order you will see it.</p>
        </div>
        <ol className={s.steps}>
          {HOW_IT_WORKS.map((st, i) => (
            <li key={st.title}>
              <Card className={s.stepCard} padding="sm">
                <span className={s.stepNo} aria-hidden="true">{i + 1}</span>
                <h3>{st.title}</h3>
                <p>{st.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className={s.section} aria-labelledby="exp-heading">
        <div className={s.sectionHead}>
          <h2 id="exp-heading">Four ways to practise</h2>
          <p className={s.sectionLead}>Only one is available in this build.</p>
        </div>
        <ul className={s.experiences} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {EXPERIENCES.map((e) => (
            <li key={e.id}>
              <Card className={`${s.expCard} ${e.available ? s.expAvail : ''}`}>
                <span className={s.expIcon}>{e.icon}</span>
                <h3>{e.title}</h3>
                <p>{e.body}</p>
                <div>
                  {e.available ? (
                    <Badge tone="success">Available: set-up only</Badge>
                  ) : (
                    <Badge tone="neutral">Not available in this build</Badge>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className={s.section} aria-labelledby="privacy-heading">
        <div className={s.sectionHead}>
          <h2 id="privacy-heading">Privacy principles</h2>
        </div>
        <ul className={s.principles}>
          {PRINCIPLES.map((p) => (
            <li key={p.title} className={s.principle}>
              <span className={s.principleIcon}>{p.icon}</span>
              <div>
                <h3 style={{ fontSize: 'var(--text-md)' }}>{p.title}</h3>
                <p>{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
