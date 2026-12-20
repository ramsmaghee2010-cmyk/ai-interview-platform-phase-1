'use client';

import { useState } from 'react';
import {
  ArrowLeftIcon, ArrowRightIcon, Badge, Banner, Button, Card, LevelMeter, MicIcon, SelectField, SpeakerIcon,
} from '@/components/ui';
import { ApiError } from '@/lib/api/client';
import { useApp } from '@/state/AppProvider';
import { StepHeading } from './shared';
import { useAudioCheck } from './useAudioCheck';
import s from './setup.module.css';

export function AudioStep({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const app = useApp();
  const check = useAudioCheck(app.config?.audio_check.no_input_window_ms ?? 4000);
  const alreadyPassed = app.server?.audio_check?.passed === true;
  const [rerun, setRerun] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const usingExisting = alreadyPassed && !rerun;
  const canContinue = usingExisting || check.passed;

  async function cont() {
    setError(null);
    setBusy(true);
    check.stop(); // stop all tracks before leaving
    try {
      if (!usingExisting) {
        await app.submitAudioCheck({
          permission_granted: check.permission === 'granted',
          input_level_detected: check.signal === 'detected',
          speaker_test_played: check.speaker === 'played',
        });
      }
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'We could not save the audio check.');
      setBusy(false);
    }
  }

  const micLabel =
    check.permission === 'granted'
      ? check.signal === 'detected'
        ? 'Microphone working: we can hear you'
        : check.signal === 'silent'
          ? 'Microphone on, but no sound detected'
          : 'Microphone on: say a few words'
      : check.permission === 'requesting'
        ? 'Waiting for your browser…'
        : check.permission === 'idle'
          ? 'Microphone not started'
          : 'Microphone unavailable';

  return (
    <div className={s.panel}>
      <StepHeading
        title="Check your audio"
        lead="Test your microphone and speakers. Everything stays in your browser: nothing is recorded or sent anywhere."
      />
      {usingExisting ? (
        <Banner tone="success" title="Audio check already passed" role="status">
          You can continue, or run the check again.
          <div style={{ marginTop: 'var(--space-2)' }}>
            <Button variant="secondary" onClick={() => setRerun(true)}>Run the check again</Button>
          </div>
        </Banner>
      ) : (
        <div className={s.audioGrid}>
          <Card>
            <div className={s.meterBox}>
              <h2 style={{ fontSize: 'var(--text-lg)' }}>1. Microphone</h2>
              <p className={s.statusRow}>
                <Badge tone={check.permission === 'granted' ? (check.signal === 'detected' ? 'success' : 'info') : check.permission === 'idle' || check.permission === 'requesting' ? 'neutral' : 'danger'}>
                  {micLabel}
                </Badge>
              </p>
              {check.permission === 'idle' || check.permission === 'requesting' ? (
                <Button onClick={check.enable} loading={check.permission === 'requesting'}>
                  <MicIcon size={18} /> Turn on microphone
                </Button>
              ) : null}
              {check.permission === 'granted' ? (
                <>
                  <LevelMeter value={check.level} label="Microphone input level" />
                  {check.devices.length > 0 ? (
                    <SelectField
                      label="Input device"
                      value={check.deviceId}
                      onChange={(v) => check.selectDevice(v)}
                      options={check.devices.map((d) => ({ value: d.id, label: d.label }))}
                      placeholder="Default device"
                    />
                  ) : null}
                </>
              ) : null}
              <div aria-live="polite">
                {check.permission === 'denied' ? (
                  <Banner tone="error" title="Microphone access was blocked" role="alert">
                    <span data-testid="mic-denied">
                      Your browser is blocking the microphone. Click the lock icon next to the address,
                      set Microphone to Allow, then try again.
                    </span>
                    <div style={{ marginTop: 'var(--space-2)' }}><Button variant="secondary" onClick={check.enable}>Try again</Button></div>
                  </Banner>
                ) : null}
                {check.permission === 'no-device' ? (
                  <Banner tone="error" title="No microphone found" role="alert">
                    <span data-testid="mic-no-device">
                      We couldn&apos;t find a microphone. Plug one in or connect a headset, then try again.
                    </span>
                    <div style={{ marginTop: 'var(--space-2)' }}><Button variant="secondary" onClick={check.enable}>Try again</Button></div>
                  </Banner>
                ) : null}
                {check.permission === 'error' ? (
                  <Banner tone="error" title="The microphone check couldn't start" role="alert">
                    Something stopped the check. Close other apps that use the microphone, then try again.
                    <div style={{ marginTop: 'var(--space-2)' }}><Button variant="secondary" onClick={check.enable}>Try again</Button></div>
                  </Banner>
                ) : null}
                {check.permission === 'granted' && check.signal === 'silent' ? (
                  <Banner tone="warning" title="We can't hear anything yet" role="status">
                    <span data-testid="mic-silent">
                      Check that your microphone isn&apos;t muted (look for a mute switch on your headset or in your
                      system sound settings) and say a few words.
                    </span>
                  </Banner>
                ) : null}
                {check.permission === 'granted' && check.signal === 'silent' && check.devices.length > 1 ? (
                  <div style={{ marginTop: 'var(--space-3)' }}>
                    <Banner tone="info" title="Maybe the wrong microphone?" role="note">
                      <span data-testid="mic-wrong-device">
                        If you have more than one microphone, you may be using the wrong one. Choose a different
                        input device above.
                      </span>
                    </Banner>
                  </div>
                ) : null}
              </div>
            </div>
          </Card>
          <Card>
            <div className={s.meterBox}>
              <h2 style={{ fontSize: 'var(--text-lg)' }}>2. Speakers</h2>
              <p className={s.lead}>Play a short tone and make sure you can hear it. It&apos;s generated in your browser.</p>
              <Button variant="secondary" onClick={check.playTone} loading={check.speaker === 'playing'}>
                <SpeakerIcon size={18} /> Play test tone
              </Button>
              <p role="status" aria-live="polite" className={s.lead}>
                {check.speaker === 'played'
                  ? 'Tone played. If you did not hear it, check your volume and output device, then play it again.'
                  : check.speaker === 'error'
                    ? "We couldn't play the tone. Check your volume and output device, then try again."
                    : ''}
              </p>
            </div>
          </Card>
        </div>
      )}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {!canContinue ? (
        <p className={s.lead} role="status">
          To continue: turn on the microphone, speak until the meter moves, and play the test tone.
        </p>
      ) : null}
      <div className={s.actions}>
        <Button variant="ghost" onClick={() => { check.stop(); onBack(); }}><ArrowLeftIcon size={18} /> Back</Button>
        <Button onClick={cont} disabled={!canContinue} loading={busy} large>
          Continue <ArrowRightIcon size={20} />
        </Button>
      </div>
    </div>
  );
}
