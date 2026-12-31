import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import {
  computeExamSelfScore,
  ExamHeaderMeta,
  ExamPaper,
  KsclExam,
  KsclStatus,
  KsclSubmissionRecord,
  KsclVideoItem,
  KsclVideoUnlockMode,
  QuestionItem,
  StudentExamProgress,
  UserAccount,
} from '../types';
import { normalizeProgress } from '../utils/storage';

const KSCL_COLS = {
  EXAMS: 'kscl_exams',
  SUBMISSIONS: 'kscl_submissions',
} as const;

const LOCAL_KEYS = {
  EXAMS: 'ltl_kscl_exams_v1',
  PROGRESS_PREFIX: 'ltl_kscl_progress_v1_',
} as const;

export function buildKsclHeaderMeta(opts: {
  examNumber?: number;
  questionCount: number;
  durationMinutes: number;
  examDate?: string;
}): ExamHeaderMeta {
  const num =
    opts.examNumber && opts.examNumber > 0
      ? String(opts.examNumber).padStart(2, '0')
      : '01';
  const duration = opts.durationMinutes > 0 ? opts.durationMinutes : 180;
  return {
    showOfficialHeader: true,
    departmentLine1: 'TRƯỜNG TRUNG HỌC PHỔ THÔNG',
    departmentLine2: 'NGUYỄN TRUNG TRỰC 1',
    examCodeLabel: `ĐỀ KHẢO SÁT CHẤT LƯỢNG SỐ ${num}`,
    pageCountLabel:
      opts.questionCount > 0
        ? `(Đề thi gồm ${opts.questionCount} câu tự luận)`
        : '(Đề thi gồm 03 trang)',
    contestTitle: 'KỲ THI KHẢO SÁT CHẤT LƯỢNG HSG THPT',
    examDate: opts.examDate?.trim() || 'Khóa ngày .../.../2026',
    subjectLine: 'Môn : TOÁN',
    durationLine: `Thời gian làm bài ${duration} phút, không kể thời gian phát đề`,
  };
}

export function sortKsclExams(items: KsclExam[]): KsclExam[] {
  return [...items].sort((a, b) => {
    const na = a.examNumber ?? 999;
    const nb = b.examNumber ?? 999;
    if (na !== nb) return na - nb;
    return a.title.localeCompare(b.title, 'vi');
  });
}

function toKsclPaper(exam: KsclExam): ExamPaper {
  return {
    ...exam,
    category: 'exam',
  };
}

function stripFirestoreToKsclExam(raw: Record<string, unknown>): KsclExam {
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  const questions: QuestionItem[] = rawQuestions.map((q: any, idx: number) => ({
    number: typeof q.number === 'number' ? q.number : idx + 1,
    topic: String(q.topic ?? 'Tổng hợp'),
    skill: q.skill ? String(q.skill) : undefined,
    method: q.method ? String(q.method) : undefined,
    idea: q.idea ? String(q.idea) : undefined,
    difficulty:
      q.difficulty === 'Vận dụng cao / Phân loại HSG'
        ? 'Vận dụng cao / Phân loại HSG'
        : 'Lấy điểm chắc chắn',
    rawDifficulty: q.rawDifficulty ? String(q.rawDifficulty) : undefined,
    points: typeof q.points === 'number' ? q.points : 2,
    content: String(q.content ?? ''),
    imageUrl: q.imageUrl ? String(q.imageUrl) : undefined,
    videoUrl: q.videoUrl ? String(q.videoUrl) : undefined,
    solutionImages: Array.isArray(q.solutionImages) ? q.solutionImages : undefined,
    hint: String(q.hint ?? ''),
    finalAnswer: String(q.finalAnswer ?? ''),
    solutionSteps: Array.isArray(q.solutionSteps) ? q.solutionSteps : [],
    rubric: Array.isArray(q.rubric) ? q.rubric : [],
    extensionOrPitfall: String(q.extensionOrPitfall ?? ''),
  }));

  const rawVideos = Array.isArray(raw.videos) ? raw.videos : [];
  const videos: KsclVideoItem[] = rawVideos
    .filter((v: any) => v && typeof v.url === 'string' && v.url.trim())
    .map((v: any, idx: number) => ({
      id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : `vid-${idx + 1}`,
      title: String(v.title ?? `Video chữa bài #${idx + 1}`),
      url: String(v.url).trim(),
      description: v.description ? String(v.description) : undefined,
    }));

  const examNumber =
    typeof raw.examNumber === 'number' ? raw.examNumber : undefined;
  const durationMinutes =
    typeof raw.durationMinutes === 'number' && raw.durationMinutes > 0
      ? raw.durationMinutes
      : 180;
  const status: KsclStatus = raw.status === 'published' ? 'published' : 'draft';
  const videoUnlockMode: KsclVideoUnlockMode =
    raw.videoUnlockMode === 'after_submit' || raw.videoUnlockMode === 'after_end'
      ? raw.videoUnlockMode
      : 'always';

  const hm = raw.headerMeta as ExamHeaderMeta | undefined;
  const fallbackHeader = buildKsclHeaderMeta({
    examNumber,
    questionCount: questions.length,
    durationMinutes,
    examDate: hm?.examDate,
  });

  return {
    id: String(raw.id ?? ''),
    examNumber,
    title: String(raw.title ?? `Đề KSCL số ${String(examNumber ?? 1).padStart(2, '0')}`),
    subtitle: raw.subtitle ? String(raw.subtitle) : undefined,
    durationMinutes,
    totalPoints:
      typeof raw.totalPoints === 'number'
        ? raw.totalPoints
        : Number(questions.reduce((s, q) => s + q.points, 0).toFixed(2)) || 20,
    questionCount: questions.length,
    mode: raw.mode === 'practice' ? 'practice' : 'mock',
    answersUnlocked: Boolean(raw.answersUnlocked),
    autoUnlockAfterClose: Boolean(raw.autoUnlockAfterClose),
    startTime: typeof raw.startTime === 'string' ? raw.startTime : undefined,
    endTime: typeof raw.endTime === 'string' ? raw.endTime : undefined,
    status,
    videoUnlockMode,
    videos,
    headerMeta: hm && hm.departmentLine1 ? hm : fallbackHeader,
    questions,
    createdAt: String(raw.createdAt ?? new Date().toISOString().slice(0, 10)),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    isStatic: false,
    isLoaded: true,
    solutionsLoaded: true,
  };
}

function serializeKsclExam(exam: KsclExam): Record<string, unknown> {
  let endTimeTs: Timestamp | null = null;
  if (exam.endTime) {
    const ms = Date.parse(exam.endTime);
    if (!Number.isNaN(ms)) {
      endTimeTs = Timestamp.fromMillis(ms);
    }
  }

  return {
    id: exam.id,
    examNumber: exam.examNumber ?? 1,
    title: exam.title,
    subtitle: exam.subtitle ?? '',
    status: exam.status,
    durationMinutes: exam.durationMinutes,
    totalPoints: exam.totalPoints,
    mode: exam.mode,
    answersUnlocked: Boolean(exam.answersUnlocked),
    autoUnlockAfterClose: Boolean(exam.autoUnlockAfterClose),
    startTime: exam.startTime ?? null,
    endTime: exam.endTime ?? null,
    endTimeTs,
    videoUnlockMode: exam.videoUnlockMode,
    videos: exam.videos.map((v) => ({
      id: v.id,
      title: v.title,
      url: v.url,
      ...(v.description ? { description: v.description } : {}),
    })),
    headerMeta: exam.headerMeta,
    questions: exam.questions.map((q) => ({
      number: q.number,
      topic: q.topic,
      ...(q.skill ? { skill: q.skill } : {}),
      ...(q.method ? { method: q.method } : {}),
      ...(q.idea ? { idea: q.idea } : {}),
      difficulty: q.difficulty,
      ...(q.rawDifficulty ? { rawDifficulty: q.rawDifficulty } : {}),
      points: q.points,
      content: q.content,
      ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}),
      ...(q.videoUrl ? { videoUrl: q.videoUrl } : {}),
      ...(q.solutionImages ? { solutionImages: q.solutionImages } : {}),
      hint: q.hint,
      finalAnswer: q.finalAnswer,
      solutionSteps: q.solutionSteps,
      rubric: q.rubric,
      extensionOrPitfall: q.extensionOrPitfall,
    })),
    createdAt: exam.createdAt,
    updatedAt: new Date().toISOString(),
  };
}

// ===== Firestore Real-time Subscriptions =====
export function subscribeKsclExamsCloud(
  isAdmin: boolean,
  onData: (items: KsclExam[]) => void,
  onError?: (msg: string) => void
): () => void {
  if (!db || !isFirebaseConfigured) return () => {};
  const colRef = collection(db, KSCL_COLS.EXAMS);
  const q = isAdmin ? colRef : query(colRef, where('status', '==', 'published'));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        stripFirestoreToKsclExam({ id: d.id, ...d.data() })
      );
      onData(sortKsclExams(list));
    },
    (err) => {
      console.error('Lỗi đồng bộ kscl_exams:', err);
      onError?.('Không thể tải danh sách đề Khảo sát chất lượng.');
    }
  );
}

export async function saveKsclExamCloud(exam: KsclExam): Promise<void> {
  if (!db || !isFirebaseConfigured) {
    saveKsclExamLocal(exam);
    return;
  }
  await setDoc(doc(db, KSCL_COLS.EXAMS, exam.id), serializeKsclExam(exam));
}

export async function deleteKsclExamCloud(ksclExamId: string): Promise<void> {
  if (!db || !isFirebaseConfigured) {
    deleteKsclExamLocal(ksclExamId);
    return;
  }
  await deleteDoc(doc(db, KSCL_COLS.EXAMS, ksclExamId));
}

export async function saveKsclSubmissionCloud(
  exam: KsclExam,
  user: UserAccount,
  progress: StudentExamProgress
): Promise<void> {
  if (!db || !isFirebaseConfigured || !user.uid) return;
  const subId = `${exam.id}_${user.uid}`;
  const selfScore = computeExamSelfScore(toKsclPaper(exam), progress.selfGrade);
  const totalPoints =
    exam.questions.length > 0
      ? Number(exam.questions.reduce((s, q) => s + q.points, 0).toFixed(2))
      : exam.totalPoints || 20;

  await setDoc(
    doc(db, KSCL_COLS.SUBMISSIONS, subId),
    {
      ksclExamId: exam.id,
      uid: user.uid,
      username: user.username,
      fullName: user.fullName,
      submitted: Boolean(progress.submitted),
      submittedAt: progress.submittedAt ?? null,
      done: progress.done,
      flagged: progress.flagged,
      notes: progress.notes,
      selfGrade: progress.selfGrade,
      understanding: progress.understanding ?? {},
      tabSwitchCount: progress.tabSwitchCount ?? 0,
      remainingSeconds: progress.remainingSeconds,
      elapsedSeconds: progress.elapsedSeconds ?? 0,
      selfScore,
      totalPoints,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export function subscribeUserKsclSubmissionsCloud(
  uid: string,
  examsById: Map<string, KsclExam>,
  onData: (map: Record<string, StudentExamProgress>) => void
): () => void {
  if (!db || !isFirebaseConfigured) return () => {};
  const q = query(collection(db, KSCL_COLS.SUBMISSIONS), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, StudentExamProgress> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        const examId = String(data.ksclExamId ?? '');
        const item = examsById.get(examId);
        map[examId] = normalizeProgress(
          data as Partial<StudentExamProgress>,
          item?.durationMinutes ?? 180
        );
      });
      onData(map);
    },
    (err) => console.error('Lỗi đồng bộ bài làm KSCL:', err)
  );
}

export function subscribeAllKsclSubmissionsCloud(
  onData: (records: KsclSubmissionRecord[]) => void
): () => void {
  if (!db || !isFirebaseConfigured) return () => {};
  return onSnapshot(
    collection(db, KSCL_COLS.SUBMISSIONS),
    (snap) => {
      const list: KsclSubmissionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          key: d.id,
          ksclExamId: String(data.ksclExamId ?? ''),
          uid: String(data.uid ?? ''),
          username: String(data.username ?? ''),
          fullName: String(data.fullName ?? ''),
          progress: normalizeProgress(
            data as Partial<StudentExamProgress>,
            180
          ),
          selfScore: typeof data.selfScore === 'number' ? data.selfScore : 0,
          totalPoints:
            typeof data.totalPoints === 'number' ? data.totalPoints : 20,
          updatedAt:
            typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
        };
      });
      onData(list);
    },
    (err) => console.error('Lỗi tải bảng theo dõi KSCL:', err)
  );
}

// ===== Safe localStorage Fallback =====
export function loadKsclExamsLocal(): KsclExam[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEYS.EXAMS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortKsclExams(
      parsed.map((item) => stripFirestoreToKsclExam(item as Record<string, unknown>))
    );
  } catch {
    return [];
  }
}

export function saveKsclExamLocal(exam: KsclExam): void {
  const existing = loadKsclExamsLocal().filter((e) => e.id !== exam.id);
  const next = sortKsclExams([exam, ...existing]);
  try {
    localStorage.setItem(LOCAL_KEYS.EXAMS, JSON.stringify(next));
  } catch (err) {
    throw new Error('Không đủ bộ nhớ trình duyệt (localStorage) để lưu đề KSCL.');
  }
}

export function deleteKsclExamLocal(id: string): void {
  const next = loadKsclExamsLocal().filter((e) => e.id !== id);
  try {
    localStorage.setItem(LOCAL_KEYS.EXAMS, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
}

function progressStorageKey(username: string, ksclExamId: string): string {
  return `${LOCAL_KEYS.PROGRESS_PREFIX}${username.toLowerCase()}_${ksclExamId}`;
}

export function loadKsclProgressLocal(
  username: string,
  ksclExamId: string,
  durationMinutes: number
): StudentExamProgress {
  try {
    const raw = localStorage.getItem(progressStorageKey(username, ksclExamId));
    if (!raw) return normalizeProgress(null, durationMinutes);
    return normalizeProgress(JSON.parse(raw), durationMinutes);
  } catch {
    return normalizeProgress(null, durationMinutes);
  }
}

export function saveKsclProgressLocal(
  username: string,
  ksclExamId: string,
  progress: StudentExamProgress
): void {
  try {
    localStorage.setItem(
      progressStorageKey(username, ksclExamId),
      JSON.stringify(progress)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAllKsclProgressLocal(
  username: string,
  exams: KsclExam[]
): Record<string, StudentExamProgress> {
  const map: Record<string, StudentExamProgress> = {};
  for (const ex of exams) {
    map[ex.id] = loadKsclProgressLocal(username, ex.id, ex.durationMinutes);
  }
  return map;
}

export function loadAllKsclSubmissionsLocal(
  users: UserAccount[],
  exams: KsclExam[]
): KsclSubmissionRecord[] {
  const records: KsclSubmissionRecord[] = [];
  for (const user of users) {
    if (user.role !== 'student') continue;
    for (const exam of exams) {
      const key = progressStorageKey(user.username, exam.id);
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const progress = normalizeProgress(JSON.parse(raw), exam.durationMinutes);
        const selfScore = computeExamSelfScore(toKsclPaper(exam), progress.selfGrade);
        const totalPoints =
          exam.questions.length > 0
            ? Number(exam.questions.reduce((s, q) => s + q.points, 0).toFixed(2))
            : exam.totalPoints || 20;
        records.push({
          key: `${exam.id}_${user.id}`,
          ksclExamId: exam.id,
          uid: user.uid ?? user.id,
          username: user.username,
          fullName: user.fullName,
          progress,
          selfScore,
          totalPoints,
          updatedAt: progress.submittedAt,
        });
      } catch {
        // Ignore malformed item
      }
    }
  }
  return records;
}
