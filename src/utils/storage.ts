import { DEFAULT_EXAM_11, DEFAULT_USERS } from '../data/defaultExam';
import { ExamPaper, StudentExamProgress, UserAccount, WatermarkConfig } from '../types';

const KEYS = {
  USERS: 'ltl_hsg_users_v1',
  SESSION: 'ltl_hsg_session_v1',
  EXAMS: 'ltl_hsg_exams_v1',
  ACTIVE_EXAM_ID: 'ltl_hsg_active_exam_id_v1',
  WATERMARK: 'ltl_hsg_watermark_v1',
  PROGRESS_PREFIX: 'ltl_hsg_progress_v1_',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadUsers(): UserAccount[] {
  const stored = safeRead<UserAccount[] | null>(KEYS.USERS, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    safeWrite(KEYS.USERS, DEFAULT_USERS);
    return DEFAULT_USERS;
  }
  return stored;
}

export function saveUsers(users: UserAccount[]): void {
  safeWrite(KEYS.USERS, users);
}

export function loadSessionUserId(): string | null {
  return safeRead<string | null>(KEYS.SESSION, null);
}

export function saveSessionUserId(userId: string | null): void {
  if (!userId) {
    localStorage.removeItem(KEYS.SESSION);
  } else {
    safeWrite(KEYS.SESSION, userId);
  }
}

export function loadExams(): ExamPaper[] {
  const stored = safeRead<ExamPaper[] | null>(KEYS.EXAMS, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    safeWrite(KEYS.EXAMS, [DEFAULT_EXAM_11]);
    return [DEFAULT_EXAM_11];
  }
  return stored;
}

export function saveExams(exams: ExamPaper[]): void {
  safeWrite(KEYS.EXAMS, exams);
}

export function loadActiveExamId(exams: ExamPaper[]): string {
  const id = safeRead<string | null>(KEYS.ACTIVE_EXAM_ID, null);
  if (id && exams.some((e) => e.id === id)) return id;
  return exams[0]?.id ?? DEFAULT_EXAM_11.id;
}

export function saveActiveExamId(id: string): void {
  safeWrite(KEYS.ACTIVE_EXAM_ID, id);
}

export function loadWatermark(): WatermarkConfig {
  return safeRead<WatermarkConfig>(KEYS.WATERMARK, {
    type: 'default-pisces',
    opacity: 0.15,
  });
}

export function saveWatermark(config: WatermarkConfig): boolean {
  return safeWrite(KEYS.WATERMARK, config);
}

export function loadStudentProgress(
  username: string,
  examId: string,
  defaultMinutes: number
): StudentExamProgress {
  const key = `${KEYS.PROGRESS_PREFIX}${username}_${examId}`;
  return safeRead<StudentExamProgress>(key, {
    done: [],
    flagged: [],
    notes: {},
    submitted: false,
    remainingSeconds: defaultMinutes * 60,
  });
}

export function saveStudentProgress(
  username: string,
  examId: string,
  progress: StudentExamProgress
): void {
  const key = `${KEYS.PROGRESS_PREFIX}${username}_${examId}`;
  safeWrite(key, progress);
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
