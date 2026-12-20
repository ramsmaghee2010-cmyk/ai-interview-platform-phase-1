'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  classifyMicError,
  listInputDevices,
  meterValue,
  openMic,
  playTestTone,
  SIGNAL_THRESHOLD_RMS,
  type MicSession,
} from '@/lib/audio/audioCheck';

export type Permission = 'idle' | 'requesting' | 'granted' | 'denied' | 'no-device' | 'error';
export type Signal = 'idle' | 'detecting' | 'detected' | 'silent';
export type Speaker = 'idle' | 'playing' | 'played' | 'error';

/**
 * Local audio check. The microphone is opened only by enable()/selectDevice(), which the UI calls
 * from an explicit user action, and only after the consent gate has let this step mount.
 * Audio never leaves the browser: it feeds a level meter and is discarded.
 */
export function useAudioCheck(noInputWindowMs: number) {
  const [permission, setPermission] = useState<Permission>('idle');
  const [level, setLevel] = useState(0);
  const [signal, setSignal] = useState<Signal>('idle');
  const [devices, setDevices] = useState<{ id: string; label: string }[]>([]);
  const [deviceId, setDeviceId] = useState<string>('');
  const [speaker, setSpeaker] = useState<Speaker>('idle');
  const micRef = useRef<MicSession | null>(null);
  const detectedRef = useRef(false);
  const timers = useRef<{ poll?: ReturnType<typeof setInterval>; silent?: ReturnType<typeof setTimeout> }>({});

  const stop = useCallback(() => {
    clearInterval(timers.current.poll);
    clearTimeout(timers.current.silent);
    micRef.current?.stop();
    micRef.current = null;
    setLevel(0);
  }, []);

  const begin = useCallback(
    async (id?: string) => {
      stop();
      detectedRef.current = false;
      setSignal('idle');
      setPermission('requesting');
      try {
        const mic = await openMic(id);
        micRef.current = mic;
        setPermission('granted');
        setSignal('detecting');
        const list = await listInputDevices();
        setDevices(list);
        const active = mic.stream.getAudioTracks()[0]?.getSettings().deviceId;
        setDeviceId(id ?? active ?? list[0]?.id ?? '');
        timers.current.poll = setInterval(() => {
          const rms = micRef.current?.read() ?? 0;
          setLevel(meterValue(rms));
          if (rms > SIGNAL_THRESHOLD_RMS && !detectedRef.current) {
            detectedRef.current = true;
            clearTimeout(timers.current.silent);
            setSignal('detected');
          }
        }, 60);
        timers.current.silent = setTimeout(() => {
          if (!detectedRef.current) setSignal('silent');
        }, noInputWindowMs);
      } catch (err) {
        setPermission(classifyMicError(err));
      }
    },
    [noInputWindowMs, stop],
  );

  const playTone = useCallback(async () => {
    setSpeaker('playing');
    try {
      await playTestTone();
      setSpeaker('played');
    } catch {
      setSpeaker('error');
    }
  }, []);

  // Stop all tracks when leaving the step.
  useEffect(() => stop, [stop]);

  return {
    permission,
    level,
    signal,
    devices,
    deviceId,
    speaker,
    enable: () => begin(),
    selectDevice: (id: string) => begin(id),
    playTone,
    stop,
    passed: permission === 'granted' && signal === 'detected' && speaker === 'played',
  };
}
