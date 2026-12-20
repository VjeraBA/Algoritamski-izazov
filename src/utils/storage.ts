import {
  ClassroomState,
  PollState,
  StudentRecord,
  StudentSession,
} from '../types';
import { CHALLENGES, DIFFICULTY_INFO, PRESET_POLLS } from '../data/challenges';
import { ERROR_CATEGORY_LABELS } from './engine';

export const STORAGE_KEYS = {
  CLASSROOM: 'algoizazov_classroom_v1',
  RECORDS: 'algoizazov_records_v1',
  POLL_VOTES: 'algoizazov_poll_votes_v1',
  SOUND_MUTED: 'algoizazov_muted_v1',
  SESSION_STUDENT: 'algoizazov_student_session_v1',
  SESSION_TEACHER_DEMO: 'algoizazov_teacher_demo_v1',
};

export function createDefaultClassroomState(): ClassroomState {
  return {
    activityStatus: 'running',
    timerDuration: 180,
    timerRemaining: 180,
    timerUpdatedAt: Date.now(),
    activeChallengeId: CHALLENGES[0].id,
    customChallenge: null,
    mode: 'competitive',
    demoMode: false,
    activePoll: { ...PRESET_POLLS[0], votes: {}, demoVotes: {} },
    awards: [],
    updatedAt: Date.now(),
  };
}

export function isApiramaInboxAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.apirama?.inbox);
}

export function isApiramaAIAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.apirama?.ai?.chat);
}

export async function checkTeacherIsOwner(): Promise<{ isOwner: boolean; available: boolean }> {
  try {
    if (window.apirama?.inbox?.isOwner) {
      const owner = await window.apirama.inbox.isOwner();
      return { isOwner: Boolean(owner), available: true };
    }
  } catch {
    // Graceful local fallback
  }
  return { isOwner: false, available: false };
}

export async function submitToInbox(topic: string, payload: Record<string, unknown>): Promise<boolean> {
  try {
    if (window.apirama?.inbox?.submit) {
      await window.apirama.inbox.submit(topic, payload);
      return true;
    }
  } catch {
    // Local mode fallback
  }
  return false;
}

export async function countInboxTopic(topic: string): Promise<number | null> {
  try {
    if (window.apirama?.inbox?.count) {
      return await window.apirama.inbox.count(topic);
    }
  } catch {
    // Local mode fallback
  }
  return null;
}

export async function listInboxTopic(
  topic: string
): Promise<Array<{ id?: string; payload?: Record<string, unknown>; data?: Record<string, unknown>; createdAt?: string }>> {
  try {
    if (window.apirama?.inbox?.list) {
      const rows = await window.apirama.inbox.list(topic);
      return Array.isArray(rows) ? rows : [];
    }
  } catch {
    // Local mode fallback
  }
  return [];
}

// LocalStorage (public classroom state)
export function loadClassroomState(): ClassroomState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CLASSROOM);
    if (!raw) return createDefaultClassroomState();
    const parsed = JSON.parse(raw) as Partial<ClassroomState>;
    return {
      ...createDefaultClassroomState(),
      ...parsed,
    };
  } catch {
    return createDefaultClassroomState();
  }
}

export function saveClassroomState(state: ClassroomState): void {
  try {
    const next = { ...state, updatedAt: Date.now() };
    localStorage.setItem(STORAGE_KEYS.CLASSROOM, JSON.stringify(next));
  } catch {
    // Quota or privacy mode
  }
}

export function loadStudentRecords(): StudentRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECORDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStudentRecords(records: StudentRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function upsertStudentRecord(record: StudentRecord): StudentRecord[] {
  const existing = loadStudentRecords();
  const idx = existing.findIndex((r) => r.studentId === record.studentId);
  const next =
    idx >= 0
      ? existing.map((r, i) => (i === idx ? record : r))
      : [...existing, record];
  saveStudentRecords(next);
  return next;
}

export function clearAllClassroomResults(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.RECORDS);
    localStorage.removeItem(STORAGE_KEYS.POLL_VOTES);
  } catch {
    // Ignore
  }
}

export function loadSoundMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.SOUND_MUTED) === 'true';
  } catch {
    return false;
  }
}

export function saveSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SOUND_MUTED, String(muted));
  } catch {
    // Ignore
  }
}

// SessionStorage (individual student identity & teacher demo flag)
export function loadStudentSession(): StudentSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION_STUDENT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentSession;
    if (!parsed?.id || !parsed?.name || !parsed?.grade) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStudentSession(session: StudentSession): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.SESSION_STUDENT, JSON.stringify(session));
  } catch {
    // Ignore
  }
}

export function clearStudentSession(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.SESSION_STUDENT);
  } catch {
    // Ignore
  }
}

export function loadTeacherDemoSession(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEYS.SESSION_TEACHER_DEMO) === 'true';
  } catch {
    return false;
  }
}

export function saveTeacherDemoSession(enabled: boolean): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.SESSION_TEACHER_DEMO, String(enabled));
  } catch {
    // Ignore
  }
}

export function computeLiveTimerRemaining(state: ClassroomState): number {
  if (state.activityStatus !== 'running') {
    return Math.max(0, Math.round(state.timerRemaining));
  }
  const elapsedSec = (Date.now() - state.timerUpdatedAt) / 1000;
  return Math.max(0, Math.round(state.timerRemaining - elapsedSec));
}

export function getPollTotals(poll: PollState): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const opt of poll.options) {
    totals[opt.id] = poll.demoVotes?.[opt.id] ?? 0;
  }
  for (const voteOptionId of Object.values(poll.votes ?? {})) {
    if (totals[voteOptionId] !== undefined) {
      totals[voteOptionId] += 1;
    }
  }
  return totals;
}

export function exportResultsCSV(records: StudentRecord[]): void {
  const headers = [
    'Ime učenika',
    'Razred',
    'Zadatak',
    'Razina težine',
    'Pokušaji',
    'Broj naredbi',
    'Izvršeni koraci',
    'Najbolje vrijeme (s)',
    'Bodovi',
    'Status završetka',
    'Posljednja pogreška',
    'Podaci su demo',
  ];

  const escapeCsv = (val: string | number | null): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",;\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) => [
    r.name,
    `${r.grade}. razred`,
    r.currentChallengeTitle,
    `${r.difficulty} – ${DIFFICULTY_INFO[r.difficulty]?.title ?? ''}`,
    r.attempts,
    r.commandCount,
    r.executedSteps,
    r.bestTimeSec ?? '',
    r.score,
    r.status === 'završio' ? 'Završeno' : r.status === 'treba_pomoć' ? 'Traži pomoć' : 'U tijeku',
    ERROR_CATEGORY_LABELS[r.lastError] ?? '',
    r.isDemo ? 'Da' : 'Ne',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((line) => line.map((cell) => escapeCsv(cell)).join(';'))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateTag = new Date().toISOString().slice(0, 10);
  link.download = `algoritamski-izazov-rezultati-${dateTag}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
