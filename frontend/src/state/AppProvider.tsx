'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError } from '@/lib/api/client';
import type {
  InterviewCreate,
  ProfileIn,
  PublicConfig,
  SessionOut,
} from '@/lib/api/types';
import { clearCounter, exposeCounter, recordStep, startCounter } from './counter';
import { createSessionStore, type SessionStore } from './sessionStore';
import { EMPTY_DRAFT, type Draft, type ProfileDraft, type SessionRef, type SetupDraft } from './types';

const ENDED_MESSAGE =
  'Your previous session has ended or was deleted. You can start a new one whenever you are ready.';

export interface AppContextValue {
  status: 'loading' | 'ready';
  storageOk: boolean;
  config: PublicConfig | null;
  configError: ApiError | null;
  reloadConfig: () => void;
  session: SessionRef | null;
  server: SessionOut | null;
  bootError: ApiError | null;
  flash: string | null;
  clearFlash: () => void;
  draft: Draft;
  updateProfile: (patch: Partial<ProfileDraft>) => void;
  updateSetup: (patch: Partial<SetupDraft>) => void;
  startGuest: () => Promise<void>;
  refresh: () => Promise<void>;
  saveProfile: (body: ProfileIn) => Promise<void>;
  decideConsent: (accepted: boolean, noticeVersion: string) => Promise<void>;
  submitAudioCheck: (r: {
    permission_granted: boolean;
    input_level_detected: boolean;
    speaker_test_played: boolean;
  }) => Promise<void>;
  confirmSetup: (body: InterviewCreate) => Promise<string>;
  deleteMyData: () => Promise<void>;
  noteStep: (step: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<SessionStore | null>(null);
  const sessionRef = useRef<SessionRef | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [storageOk, setStorageOk] = useState(true);
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configError, setConfigError] = useState<ApiError | null>(null);
  const [session, setSessionState] = useState<SessionRef | null>(null);
  const [server, setServer] = useState<SessionOut | null>(null);
  const [bootError, setBootError] = useState<ApiError | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const draftRef = useRef<Draft>(EMPTY_DRAFT);

  const store = useCallback((): SessionStore => {
    if (!storeRef.current) storeRef.current = createSessionStore();
    return storeRef.current;
  }, []);

  const setSession = useCallback((ref: SessionRef | null) => {
    sessionRef.current = ref;
    setSessionState(ref);
  }, []);

  const loadConfig = useCallback(() => {
    setConfigError(null);
    api
      .getPublicConfig()
      .then(setConfig)
      .catch((e: unknown) => setConfigError(e instanceof ApiError ? e : null));
  }, []);

  const endSession = useCallback(
    (message: string | null) => {
      const s = store();
      s.clear();
      clearCounter(s.storage);
      draftRef.current = structuredClone(EMPTY_DRAFT);
      setDraft(draftRef.current);
      setSession(null);
      setServer(null);
      setBootError(null);
      setFlash(message);
      setStorageOk(s.storage.available);
    },
    [setSession, store],
  );

  /** Run an authenticated call; a vanished session resets state with a clear message. */
  const guarded = useCallback(
    async <T,>(fn: (ref: SessionRef) => Promise<T>): Promise<T> => {
      const ref = sessionRef.current;
      if (!ref) throw new ApiError({ code: 'UNAUTHENTICATED', message: 'Please start a session first.', status: 401, recoverable: false });
      try {
        return await fn(ref);
      } catch (e) {
        if (e instanceof ApiError && e.isSessionGone && e.code !== 'VALIDATION_FAILED') {
          endSession(ENDED_MESSAGE);
        }
        throw e;
      }
    },
    [endSession],
  );

  const refresh = useCallback(async () => {
    const out = await guarded((ref) => api.getSession(ref.id, ref.token));
    setServer(out);
    setBootError(null);
    // The server record is authoritative: fill an empty profile draft from it.
    if (out.profile && !draftRef.current.profile.name) {
      const p = out.profile;
      const next: Draft = {
        ...draftRef.current,
        profile: {
          name: p.name,
          candidateType: p.candidate_type,
          years: String(p.years_experience),
          targetRoles: p.target_roles,
          keySkills: p.key_skills,
          selectedLevel: p.selected_level ?? '',
        },
      };
      draftRef.current = next;
      setDraft(next);
      store().saveDraft(next);
    }
  }, [guarded, store]);

  // Boot: read storage, validate any stored session with the server (FND-A4).
  useEffect(() => {
    const s = store();
    exposeCounter(s.storage);
    const d = s.loadDraft();
    draftRef.current = d;
    setDraft(d);
    const ref = s.loadSession();
    setStorageOk(s.storage.available);
    loadConfig();
    if (!ref) {
      setStatus('ready');
      return;
    }
    setSession(ref);
    api
      .getSession(ref.id, ref.token)
      .then((out) => {
        setServer(out);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.isSessionGone) {
          endSession(ENDED_MESSAGE);
        } else if (e instanceof ApiError) {
          setBootError(e);
        }
        setStatus('ready');
      });
  }, [endSession, loadConfig, setSession, store]);

  const persistDraft = useCallback(
    (next: Draft) => {
      draftRef.current = next;
      setDraft(next);
      store().saveDraft(next);
      setStorageOk(store().storage.available);
    },
    [store],
  );

  const updateProfile = useCallback(
    (patch: Partial<ProfileDraft>) =>
      persistDraft({ ...draftRef.current, profile: { ...draftRef.current.profile, ...patch } }),
    [persistDraft],
  );
  const updateSetup = useCallback(
    (patch: Partial<SetupDraft>) =>
      persistDraft({ ...draftRef.current, setup: { ...draftRef.current.setup, ...patch } }),
    [persistDraft],
  );

  const startGuest = useCallback(async () => {
    const created = await api.createSession();
    const ref = { id: created.session_id, token: created.session_token };
    const s = store();
    s.clear();
    s.saveSession(ref);
    startCounter(s.storage);
    draftRef.current = structuredClone(EMPTY_DRAFT);
    setDraft(draftRef.current);
    setFlash(null);
    setSession(ref);
    setStorageOk(s.storage.available);
    const out = await api.getSession(ref.id, ref.token);
    setServer(out);
  }, [setSession, store]);

  const saveProfile = useCallback(
    async (body: ProfileIn) => {
      await guarded((ref) => api.putProfile(ref.id, ref.token, body));
      await refresh();
    },
    [guarded, refresh],
  );

  const decideConsent = useCallback(
    async (accepted: boolean, noticeVersion: string) => {
      await guarded((ref) => api.postConsent(ref.id, ref.token, accepted, noticeVersion));
      await refresh();
    },
    [guarded, refresh],
  );

  const submitAudioCheck = useCallback(
    async (r: Parameters<AppContextValue['submitAudioCheck']>[0]) => {
      await guarded((ref) => api.postAudioCheck(ref.id, ref.token, r));
      await refresh();
    },
    [guarded, refresh],
  );

  const confirmSetup = useCallback(
    async (body: InterviewCreate) => {
      const created = await guarded((ref) => api.createInterview(ref.id, ref.token, body));
      await refresh();
      return created.interview_id;
    },
    [guarded, refresh],
  );

  const deleteMyData = useCallback(async () => {
    const ref = sessionRef.current;
    if (!ref) return;
    try {
      await api.deleteData(ref.id, ref.token);
    } catch (e) {
      // A retry after a lost response: already gone is fine; we still verify below.
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    // Delete-then-verify: the session must now be gone (404).
    try {
      await api.getSession(ref.id, ref.token);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        endSession('Your data was deleted and we checked: the session no longer exists.');
        return;
      }
      throw e;
    }
    throw new ApiError({
      code: 'UNKNOWN',
      message: 'We asked to delete your data but could not confirm it. Please try again.',
      status: 0,
      recoverable: true,
    });
  }, [endSession]);

  const noteStep = useCallback((step: string) => recordStep(store().storage, step), [store]);

  const value = useMemo<AppContextValue>(
    () => ({
      status,
      storageOk,
      config,
      configError,
      reloadConfig: loadConfig,
      session,
      server,
      bootError,
      flash,
      clearFlash: () => setFlash(null),
      draft,
      updateProfile,
      updateSetup,
      startGuest,
      refresh,
      saveProfile,
      decideConsent,
      submitAudioCheck,
      confirmSetup,
      deleteMyData,
      noteStep,
    }),
    [
      status, storageOk, config, configError, loadConfig, session, server, bootError, flash, draft,
      updateProfile, updateSetup, startGuest, refresh, saveProfile, decideConsent,
      submitAudioCheck, confirmSetup, deleteMyData, noteStep,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
