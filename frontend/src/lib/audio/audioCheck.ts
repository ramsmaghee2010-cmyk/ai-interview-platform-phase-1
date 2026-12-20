/**
 * Local-only audio check helpers (S0-03). NOTHING here sends audio anywhere, stores it, or
 * logs it: the microphone stream feeds a Web Audio AnalyserNode for a level meter only.
 * Called only after consent, and only from an explicit user action.
 */
export type MicErrorKind = 'denied' | 'no-device' | 'error';

export function classifyMicError(err: unknown): MicErrorKind {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-device';
  return 'error';
}

export function rmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / samples.length);
}

/** Map RMS (0..~0.5) to a 0..1 meter value. */
export function meterValue(rms: number): number {
  return Math.max(0, Math.min(1, rms * 4));
}

export const SIGNAL_THRESHOLD_RMS = 0.01;

export interface MicSession {
  stream: MediaStream;
  stop(): void;
  read(): number; // current RMS
}

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export async function openMic(deviceId?: string): Promise<MicSession> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new DOMException('No media devices', 'NotFoundError');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: deviceId ? { deviceId: { exact: deviceId } } : true,
  });
  const Ctor = audioContextCtor();
  if (!Ctor) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Web Audio is not supported');
  }
  const ctx = new Ctor();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser); // not connected to destination: no playback, no loopback
  const buf = new Float32Array(analyser.fftSize);
  return {
    stream,
    read() {
      analyser.getFloatTimeDomainData(buf);
      return rmsLevel(buf);
    },
    stop() {
      stream.getTracks().forEach((t) => t.stop());
      source.disconnect();
      void ctx.close();
    },
  };
}

/** Speaker test: a short generated tone (Web Audio oscillator). No TTS provider. */
export async function playTestTone(): Promise<void> {
  const Ctor = audioContextCtor();
  if (!Ctor) throw new Error('Web Audio is not supported');
  const ctx = new Ctor();
  if (ctx.state === 'suspended') await ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 440;
  gain.gain.value = 0.12;
  osc.connect(gain).connect(ctx.destination);
  await new Promise<void>((resolve) => {
    osc.onended = () => resolve();
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  });
  await ctx.close();
}

export async function listInputDevices(): Promise<{ id: string; label: string }[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const all = await navigator.mediaDevices.enumerateDevices();
  return all
    .filter((d) => d.kind === 'audioinput')
    .map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
}
