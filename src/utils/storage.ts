import { DEFAULT_USERS } from '../data/defaultExam';
import {
  AccountStatus,
  computeExamSelfScore,
  ContentCategory,
  ExamMode,
  ExamPaper,
  StudentExamProgress,
  SubmissionRecord,
  ThemeMode,
  UserAccount,
  WatermarkConfig,
} from '../types';

const KEYS = {
  USERS: 'ltl_hsg_users_v1',
  SESSION: 'ltl_hsg_session_v1',
  EXAMS_LEGACY: 'ltl_hsg_exams_v1',
  PRACTICE_LEGACY: 'ltl_hsg_practice_v1',
  CUSTOM_EXAMS: 'ltl_hsg_custom_exams_v2',
  CUSTOM_PRACTICE: 'ltl_hsg_custom_practice_v2',
  META_OVERRIDES: 'ltl_hsg_meta_overrides_v2',
  DELETED_STATIC: 'ltl_hsg_deleted_static_v2',
  LEGACY_CLEANED: 'ltl_hsg_legacy_cleaned_v3',
  ACTIVE_EXAM_ID: 'ltl_hsg_active_exam_id_v1',
  WATERMARK: 'ltl_hsg_watermark_v1',
  THEME: 'ltl_hsg_theme_v1',
  SIGNUP_POLICY: 'ltl_hsg_signup_policy_v1',
  EXAM_PROGRESS_PREFIX: 'ltl_hsg_progress_v1_',
  PRACTICE_PROGRESS_PREFIX: 'ltl_hsg_practice_progress_v1_',
};

const LEGACY_HARDCODED_IDS = new Set([
  'exam-de-11-ltl',
  'exam-11-ltl-default',
  'practice-cd-01-luong-giac-ltl',
]);

export interface ExamMetaOverride {
  mode?: ExamMode;
  answersUnlocked?: boolean;
  autoUnlockAfterClose?: boolean;
  startTime?: string;
  endTime?: string;
}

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

/**
 * Frees bloated legacy v1 exam/practice blobs containing hardcoded duplicates
 * while keeping any admin-imported custom papers and all student progress keys.
 */
export function cleanupLegacyHardcodedStorage(): void {
  if (safeRead<boolean>(KEYS.LEGACY_CLEANED, false)) return;
  try {
    const oldExams = safeRead<ExamPaper[] | null>(KEYS.EXAMS_LEGACY, null);
    if (Array.isArray(oldExams)) {
      const kept = oldExams.filter((e) => e && !LEGACY_HARDCODED_IDS.has(e.id));
      if (kept.length > 0 && loadCustomExams().length === 0) {
        saveCustomExams(kept);
      }
      localStorage.removeItem(KEYS.EXAMS_LEGACY);
    }

    const oldPractice = safeRead<ExamPaper[] | null>(KEYS.PRACTICE_LEGACY, null);
    if (Array.isArray(oldPractice)) {
      const kept = oldPractice.filter((e) => e && !LEGACY_HARDCODED_IDS.has(e.id));
      if (kept.length > 0 && loadCustomPracticeSets().length === 0) {
        saveCustomPracticeSets(kept);
      }
      localStorage.removeItem(KEYS.PRACTICE_LEGACY);
    }
    localStorage.removeItem(KEYS.DELETED_STATIC);
    safeWrite(KEYS.LEGACY_CLEANED, true);
  } catch {
    // Ignore storage quota issues during cleanup
  }
}

export function normalizeExamCategory(
  item: ExamPaper,
  fallbackCategory: ContentCategory
): ExamPaper {
  const category: ContentCategory =
    item.category === 'practice' || item.category === 'exam'
      ? item.category
      : fallbackCategory;
  return {
    ...item,
    category,
    durationMinutes:
      typeof item.durationMinutes === 'number' && item.durationMinutes > 0
        ? item.durationMinutes
        : 180,
    questionCount: item.questionCount ?? item.questions.length,
    headerMeta: {
      ...item.headerMeta,
      showOfficialHeader: item.headerMeta?.showOfficialHeader !== false,
    },
  };
}

export function normalizeProgress(
  raw: Partial<StudentExamProgress> | null | undefined,
  defaultMinutes: number
): StudentExamProgress {
  const safe = raw && typeof raw === 'object' ? raw : {};
  return {
    done: Array.isArray(safe.done) ? safe.done : [],
    flagged: Array.isArray(safe.flagged) ? safe.flagged : [],
    notes: safe.notes && typeof safe.notes === 'object' ? safe.notes : {},
    selfGrade:
      safe.selfGrade && typeof safe.selfGrade === 'object'
        ? safe.selfGrade
        : {},
    understanding:
      safe.understanding && typeof safe.understanding === 'object'
        ? safe.understanding
        : {},
    tabSwitchCount:
      typeof safe.tabSwitchCount === 'number' && safe.tabSwitchCount >= 0
        ? safe.tabSwitchCount
        : 0,
    submitted: Boolean(safe.submitted),
    submittedAt:
      typeof safe.submittedAt === 'string' ? safe.submittedAt : undefined,
    remainingSeconds:
      typeof safe.remainingSeconds === 'number' &&
      (safe.remainingSeconds > 0 || safe.submitted)
        ? safe.remainingSeconds
        : Math.max(0, defaultMinutes) * 60,
    elapsedSeconds:
      typeof safe.elapsedSeconds === 'number' && safe.elapsedSeconds >= 0
        ? safe.elapsedSeconds
        : 0,
  };
}

export function loadUsers(): UserAccount[] {
  const stored = safeRead<UserAccount[] | null>(KEYS.USERS, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    safeWrite(KEYS.USERS, DEFAULT_USERS);
    return DEFAULT_USERS;
  }
  let migrated = false;
  const updated = stored.map((user) => {
    if (user && typeof user.fullName === 'string' && user.fullName.includes('Lý Vân Phong')) {
      migrated = true;
      return { ...user, fullName: user.fullName.replace(/Lý Vân Phong/g, 'Lý Thành Lộc') };
    }
    return user;
  });
  if (migrated) {
    safeWrite(KEYS.USERS, updated);
  }
  return updated;
}

export function saveUsers(users: UserAccount[]): void {
  safeWrite(KEYS.USERS, users);
}

export function loadSignupDefaultStatus(): AccountStatus {
  const saved = safeRead<AccountStatus | null>(KEYS.SIGNUP_POLICY, null);
  return saved === 'active' ? 'active' : 'locked';
}

export function saveSignupDefaultStatus(status: AccountStatus): void {
  safeWrite(KEYS.SIGNUP_POLICY, status === 'active' ? 'active' : 'locked');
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

export function loadCustomExams(): ExamPaper[] {
  const stored = safeRead<ExamPaper[]>(KEYS.CUSTOM_EXAMS, []);
  return Array.isArray(stored)
    ? stored
        .filter((e) => e && !LEGACY_HARDCODED_IDS.has(e.id))
        .map((item) => normalizeExamCategory({ ...item, isStatic: false, isLoaded: true }, 'exam'))
    : [];
}

export function saveCustomExams(exams: ExamPaper[]): boolean {
  const customOnly = exams.filter((e) => !e.isStatic);
  return safeWrite(
    KEYS.CUSTOM_EXAMS,
    customOnly.map((item) => ({ ...item, category: 'exam' as const, isStatic: false }))
  );
}

export function loadCustomPracticeSets(): ExamPaper[] {
  const stored = safeRead<ExamPaper[]>(KEYS.CUSTOM_PRACTICE, []);
  return Array.isArray(stored)
    ? stored
        .filter((e) => e && !LEGACY_HARDCODED_IDS.has(e.id))
        .map((item) =>
          normalizeExamCategory({ ...item, isStatic: false, isLoaded: true }, 'practice')
        )
    : [];
}

export function saveCustomPracticeSets(items: ExamPaper[]): boolean {
  const customOnly = items.filter((e) => !e.isStatic);
  return safeWrite(
    KEYS.CUSTOM_PRACTICE,
    customOnly.map((item) => ({ ...item, category: 'practice' as const, isStatic: false }))
  );
}

export function loadMetaOverrides(): Record<string, ExamMetaOverride> {
  const raw = safeRead<Record<string, ExamMetaOverride>>(KEYS.META_OVERRIDES, {});
  return raw && typeof raw === 'object' ? raw : {};
}

export function saveMetaOverride(examId: string, patch: ExamMetaOverride): void {
  const current = loadMetaOverrides();
  current[examId] = { ...(current[examId] ?? {}), ...patch };
  safeWrite(KEYS.META_OVERRIDES, current);
}

export function loadDeletedStaticIds(): string[] {
  const raw = safeRead<string[]>(KEYS.DELETED_STATIC, []);
  return Array.isArray(raw) ? raw : [];
}

export function markStaticDeleted(examId: string): void {
  const ids = new Set(loadDeletedStaticIds());
  ids.add(examId);
  safeWrite(KEYS.DELETED_STATIC, Array.from(ids));
}

export function clearDeletedStaticIds(): void {
  localStorage.removeItem(KEYS.DELETED_STATIC);
}

export function loadActiveExamId(exams: ExamPaper[]): string {
  const id = safeRead<string | null>(KEYS.ACTIVE_EXAM_ID, null);
  if (id && exams.some((e) => e.id === id)) return id;
  return exams[0]?.id ?? '';
}

export function saveActiveExamId(id: string): void {
  if (!id) {
    localStorage.removeItem(KEYS.ACTIVE_EXAM_ID);
  } else {
    safeWrite(KEYS.ACTIVE_EXAM_ID, id);
  }
}

export function loadWatermark(): WatermarkConfig {
  return safeRead<WatermarkConfig>(KEYS.WATERMARK, {
    type: 'default-pisces',
    opacity: 0.13,
  });
}

export function saveWatermark(config: WatermarkConfig): boolean {
  return safeWrite(KEYS.WATERMARK, config);
}

export function loadTheme(): ThemeMode {
  const saved = safeRead<ThemeMode | null>(KEYS.THEME, null);
  return saved === 'dark' ? 'dark' : 'light';
}

export function saveTheme(theme: ThemeMode): void {
  safeWrite(KEYS.THEME, theme);
}

function getProgressPrefix(category: ContentCategory): string {
  return category === 'practice'
    ? KEYS.PRACTICE_PROGRESS_PREFIX
    : KEYS.EXAM_PROGRESS_PREFIX;
}

export function loadStudentProgress(
  username: string,
  itemId: string,
  defaultMinutes: number,
  category: ContentCategory = 'exam'
): StudentExamProgress {
  const key = `${getProgressPrefix(category)}${username}_${itemId}`;
  const raw = safeRead<Partial<StudentExamProgress> | null>(key, null);
  return normalizeProgress(raw, defaultMinutes);
}

export function loadAllProgressForUser(
  username: string,
  items: ExamPaper[],
  category: ContentCategory = 'exam'
): Record<string, StudentExamProgress> {
  const map: Record<string, StudentExamProgress> = {};
  for (const ex of items) {
    map[ex.id] = loadStudentProgress(username, ex.id, ex.durationMinutes, category);
  }
  return map;
}

export function saveStudentProgress(
  username: string,
  itemId: string,
  progress: StudentExamProgress,
  category: ContentCategory = 'exam'
): void {
  const key = `${getProgressPrefix(category)}${username}_${itemId}`;
  safeWrite(key, progress);
}

export function loadAllLocalSubmissions(
  users: UserAccount[],
  exams: ExamPaper[],
  practiceSets: ExamPaper[]
): SubmissionRecord[] {
  const allItems = [...exams, ...practiceSets];
  const records: SubmissionRecord[] = [];
  for (const user of users) {
    for (const item of allItems) {
      const key = `${getProgressPrefix(item.category)}${user.username}_${item.id}`;
      const raw = safeRead<Partial<StudentExamProgress> | null>(key, null);
      if (!raw) continue;
      const prog = normalizeProgress(raw, item.durationMinutes);
      const qTotal =
        item.questions.length > 0
          ? item.questions.reduce((s, q) => s + q.points, 0)
          : item.totalPoints;
      records.push({
        key: `${item.id}_${user.id}`,
        examId: item.id,
        uid: user.uid ?? user.id,
        username: user.username,
        fullName: user.fullName,
        progress: prog,
        selfScore:
          item.questions.length > 0 ? computeExamSelfScore(item, prog.selfGrade) : 0,
        totalPoints: qTotal,
        updatedAt: prog.submittedAt,
      });
    }
  }
  return records;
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
