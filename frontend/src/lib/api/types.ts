export type LevelId = 'student_intern' | 'fresher' | 'junior' | 'mid' | 'senior';
export type CandidateType = 'student' | 'fresher' | 'experienced';

export interface PublicConfig {
  build_label: string;
  version: string;
  durations_minutes: number[];
  levels: { id: LevelId; label: string; range: string }[];
  modes: { role: boolean; jd: boolean; company_role: boolean };
  provider_mode: 'fake' | 'mixed' | string;
  providers: { stt: string; tts: string; llm: string };
  max_jd_mb: number;
  engine_config_version: string;
  audio_check: { no_input_window_ms: number };
}

export interface SessionCreated {
  session_id: string;
  session_token: string;
  expires_at: string;
  consent_required: boolean;
}

export interface ProfileOut {
  name: string;
  candidate_type: CandidateType;
  years_experience: number;
  target_roles: string[];
  key_skills: string[];
  selected_level: LevelId | null;
  updated_at: string;
}

export interface ProfileIn {
  name: string;
  candidate_type: CandidateType;
  years_experience: number;
  target_roles: string[];
  key_skills: string[];
  selected_level?: LevelId;
}

export interface ConsentState {
  status: 'not_asked' | 'accepted' | 'declined';
  notice_version: string | null;
  decided_at: string | null;
  interview_allowed: boolean;
}

export interface AudioCheckState {
  permission_granted: boolean;
  input_level_detected: boolean;
  speaker_test_played: boolean;
  passed: boolean;
  checked_at: string;
}

export interface SessionOut {
  session_id: string;
  created_at: string;
  expires_at: string | null;
  profile: ProfileOut | null;
  consent: ConsentState;
  audio_check: AudioCheckState | null;
  latest_interview_id: string | null;
}

export interface LevelSuggestion {
  years: number;
  bands: LevelId[];
  preselected: LevelId | null;
  must_choose: boolean;
}

export interface ConsentNotice {
  notice_version: string;
  status: string;
  title: string;
  ai_disclosure: string;
  sections: { id: string; heading: string; body: string }[];
  retention: { status: 'UNSET' | string; text: string; note: string };
}

export interface Role {
  id: string;
  label: string;
  description: string;
}

export interface InterviewCreate {
  mode: 'role';
  role_id: string;
  custom_role?: string;
  level: LevelId;
  duration_minutes: number;
}

export interface Phase {
  id: string;
  order: number;
  label: string;
}

export interface InterviewOut {
  interview_id: string;
  status: string;
  config_version: string;
  config_snapshot: {
    mode: string;
    role: { id: string; label: string };
    level: { id: LevelId; label: string };
    duration_minutes: number;
    phases: Phase[];
    config_version: string;
  };
  phases: Phase[];
  created_at: string;
}

export interface InterviewCreated {
  interview_id: string;
  config_version: string;
  phases: Phase[];
}
