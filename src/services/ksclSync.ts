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
  resolveVersionedDataAsset,
  StudentExamProgress,
  UserAccount,
} from '../types';
import { getDriveEmbedUrls } from '../utils/driveUrl';
import {
  validateAndNormalizeExamJson,
  validateExamLatex,
} from '../utils/examParser';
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
    stemImages: Array.isArray(q.stemImages) ? q.stemImages : undefined,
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
      ...(q.stemImages ? { stemImages: q.stemImages } : {}),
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

// ===== Static public/data/kscl/ Auto-Loader & Merger =====
export interface KsclManifestEntry {
  id: string;
  examNumber?: number;
  title: string;
  subtitle?: string;
  questionCount?: number;
  totalPoints?: number;
  durationMinutes?: number;
  file: string;
}

function normalizeVideosArray(rawVideos: unknown): {
  videos: KsclVideoItem[];
  errors: string[];
} {
  const videos: KsclVideoItem[] = [];
  const errors: string[] = [];
  if (rawVideos === undefined || rawVideos === null) {
    return { videos, errors };
  }
  if (!Array.isArray(rawVideos)) {
    return {
      videos,
      errors: ['Trường "videos" phải là một mảng JSON ([ { title, url }, ... ]).'],
    };
  }
  rawVideos.forEach((v: any, idx: number) => {
    const label = `Video #${idx + 1}`;
    if (!v || typeof v !== 'object') {
      errors.push(`${label}: Phải là đối tượng JSON có trường "url".`);
      return;
    }
    const url = typeof v.url === 'string' ? v.url.trim() : '';
    if (!url) {
      errors.push(`${label}: Thiếu đường dẫn "url" Google Drive.`);
      return;
    }
    if (!getDriveEmbedUrls(url)) {
      errors.push(
        `${label}: Link Google Drive không hợp lệ ("${url}"). Hãy dán /file/d/<ID>/view, /open?id=<ID>, uc?id=<ID> hoặc ID tệp.`
      );
      return;
    }
    videos.push({
      id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : `vid-${idx + 1}`,
      title:
        typeof v.title === 'string' && v.title.trim()
          ? v.title.trim()
          : `Video chữa đề #${idx + 1}`,
      url,
      description:
        typeof v.description === 'string' && v.description.trim()
          ? v.description.trim()
          : undefined,
    });
  });
  return { videos, errors };
}

function resolveJsonSyntaxErrorDetails(
  rawText: string,
  err: unknown
): string {
  const message =
    err instanceof Error ? err.message : 'Cú pháp JSON không hợp lệ.';

  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  const posMatch = message.match(/position\s+(\d+)/i);

  let line = 0;
  let col = 0;
  if (lineColMatch) {
    line = Number(lineColMatch[1]);
    col = Number(lineColMatch[2]);
  } else if (posMatch) {
    const pos = Math.max(0, Math.min(rawText.length, Number(posMatch[1])));
    const before = rawText.slice(0, pos);
    const lines = before.split(/\r\n|\r|\n/);
    line = lines.length;
    col = (lines[lines.length - 1]?.length ?? 0) + 1;
  }

  if (line > 0) {
    const allLines = rawText.split(/\r\n|\r|\n/);
    const snippet = (allLines[line - 1] ?? '').trim().slice(0, 120);
    return `Lỗi cú pháp JSON tại dòng ${line}, cột ${col}: ${message}${
      snippet ? ` | Đoạn lỗi: "${snippet}"` : ''
    }`;
  }

  return `Lỗi cú pháp JSON: ${message}`;
}

export interface KsclJsonValidationSuccess {
  ok: true;
  exam: KsclExam;
  warnings: string[];
  questionCount: number;
  totalPoints: number;
  sizeBytes: number;
}

export interface KsclJsonValidationFailure {
  ok: false;
  errors: string[];
}

export type KsclJsonValidationResult =
  | KsclJsonValidationSuccess
  | KsclJsonValidationFailure;

/**
 * Parse and validate an imported KSCL JSON document.
 * - Reports exact line/column for JSON syntax errors.
 * - Validates essay questions (warns if count !== 10 rather than rejecting valid 8-question exams).
 * - Validates scoring points, solutions, optional `videos` / per-question `videoUrl`,
 *   `videoUnlockMode`, `status`, schedule timestamps, LaTeX balance, and Firestore size (< 950 KB).
 */
export function parseAndValidateKsclJson(
  rawText: string
): KsclJsonValidationResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      errors: ['Nội dung JSON đang trống. Hãy chọn file .json hoặc dán dữ liệu JSON.'],
    };
  }

  let parsedRaw: Record<string, unknown>;
  try {
    const maybeObj = JSON.parse(rawText);
    if (!maybeObj || typeof maybeObj !== 'object' || Array.isArray(maybeObj)) {
      return {
        ok: false,
        errors: ['Dữ liệu gốc của file KSCL phải là một đối tượng JSON ({ ... }).'],
      };
    }
    parsedRaw = maybeObj as Record<string, unknown>;
  } catch (err) {
    return {
      ok: false,
      errors: [resolveJsonSyntaxErrorDetails(rawText, err)],
    };
  }

  const baseResult = validateAndNormalizeExamJson(rawText, 'exam');
  if (!baseResult.ok) {
    return { ok: false, errors: baseResult.errors };
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const paper = baseResult.data;

  // Validate optional videos array
  const { videos, errors: videoErrors } = normalizeVideosArray(parsedRaw.videos);
  errors.push(...videoErrors);

  // Validate optional per-question videoUrl
  paper.questions.forEach((q) => {
    if (q.videoUrl && q.videoUrl.trim() && !getDriveEmbedUrls(q.videoUrl)) {
      errors.push(
        `Câu ${q.number}: Link video Google Drive ("${q.videoUrl}") chưa hợp lệ.`
      );
    }
  });

  // Validate optional videoUnlockMode
  let videoUnlockMode: KsclVideoUnlockMode = 'after_submit';
  if (parsedRaw.videoUnlockMode !== undefined && parsedRaw.videoUnlockMode !== null) {
    if (
      parsedRaw.videoUnlockMode === 'always' ||
      parsedRaw.videoUnlockMode === 'after_submit' ||
      parsedRaw.videoUnlockMode === 'after_end'
    ) {
      videoUnlockMode = parsedRaw.videoUnlockMode;
    } else {
      errors.push(
        `Trường "videoUnlockMode" không hợp lệ ("${String(
          parsedRaw.videoUnlockMode
        )}"). Chỉ nhận: "always", "after_submit", hoặc "after_end".`
      );
    }
  }

  // Validate optional status
  let status: KsclStatus = 'published';
  if (parsedRaw.status !== undefined && parsedRaw.status !== null) {
    if (parsedRaw.status === 'draft' || parsedRaw.status === 'published') {
      status = parsedRaw.status;
    } else {
      errors.push(
        `Trường "status" không hợp lệ ("${String(
          parsedRaw.status
        )}"). Chỉ nhận: "draft" hoặc "published".`
      );
    }
  }

  // Validate schedule timestamps if supplied
  if (
    parsedRaw.startTime !== undefined &&
    parsedRaw.startTime !== null &&
    String(parsedRaw.startTime).trim() !== '' &&
    Number.isNaN(Date.parse(String(parsedRaw.startTime)))
  ) {
    errors.push(
      `Trường "startTime" không đúng định dạng ngày giờ ISO ("${String(
        parsedRaw.startTime
      )}").`
    );
  }
  if (
    parsedRaw.endTime !== undefined &&
    parsedRaw.endTime !== null &&
    String(parsedRaw.endTime).trim() !== '' &&
    Number.isNaN(Date.parse(String(parsedRaw.endTime)))
  ) {
    errors.push(
      `Trường "endTime" không đúng định dạng ngày giờ ISO ("${String(
        parsedRaw.endTime
      )}").`
    );
  }
  if (paper.startTime && paper.endTime && Date.parse(paper.endTime) <= Date.parse(paper.startTime)) {
    errors.push('Thời gian đóng đề ("endTime") phải sau thời gian mở đề ("startTime").');
  }

  // Firestore document size guard (1 MiB limit, warn > 800 KB, reject > 950 KB)
  const sizeBytes = new TextEncoder().encode(JSON.stringify(parsedRaw)).length;
  if (sizeBytes > 950 * 1024) {
    errors.push(
      `Dung lượng JSON quá lớn (${(sizeBytes / 1024).toFixed(
        0
      )} KB) — vượt ngưỡng an toàn 950 KB của một document Firestore (1 MB). Hãy nén ảnh base64 trong "solutionImages".`
    );
  } else if (sizeBytes > 800 * 1024) {
    warnings.push(
      `Dung lượng JSON khá lớn (${(sizeBytes / 1024).toFixed(
        0
      )} KB) — gần chạm giới hạn 1 MB của Firestore.`
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  // Informational warning if not the standard 10-question format (still allowed!)
  if (paper.questions.length !== 10) {
    warnings.push(
      `Đề gồm ${paper.questions.length} câu tự luận (khác chuẩn 10 câu thường lệ) — vẫn có thể nhập nếu đúng đề gốc.`
    );
  }

  // Check LaTeX consistency
  warnings.push(...validateExamLatex(paper));

  const examNumber =
    typeof parsedRaw.examNumber === 'number' && parsedRaw.examNumber > 0
      ? Math.floor(parsedRaw.examNumber)
      : 1;
  const padded = String(examNumber).padStart(2, '0');
  const idFromJson =
    typeof parsedRaw.id === 'string' && parsedRaw.id.trim()
      ? parsedRaw.id.trim()
      : '';
  const id = idFromJson || `kscl-${padded}-${Date.now().toString(36)}`;

  const totalPoints = Number(
    paper.questions.reduce((sum, q) => sum + q.points, 0).toFixed(2)
  );
  const rawHeader =
    parsedRaw.headerMeta && typeof parsedRaw.headerMeta === 'object'
      ? (parsedRaw.headerMeta as Record<string, unknown>)
      : undefined;
  const examDate =
    rawHeader && typeof rawHeader.examDate === 'string'
      ? rawHeader.examDate
      : undefined;

  const exam: KsclExam = {
    id,
    examNumber,
    title: paper.title,
    subtitle:
      paper.subtitle ||
      `Kỳ thi khảo sát chất lượng HSG THPT · Môn Toán · ${paper.questions.length} câu tự luận · ${paper.durationMinutes} phút`,
    status,
    durationMinutes: paper.durationMinutes,
    totalPoints,
    questionCount: paper.questions.length,
    mode: 'mock',
    answersUnlocked: Boolean(parsedRaw.answersUnlocked),
    autoUnlockAfterClose: Boolean(parsedRaw.autoUnlockAfterClose),
    startTime: paper.startTime,
    endTime: paper.endTime,
    videoUnlockMode,
    videos,
    headerMeta: buildKsclHeaderMeta({
      examNumber,
      questionCount: paper.questions.length,
      durationMinutes: paper.durationMinutes,
      examDate,
    }),
    questions: paper.questions,
    createdAt: new Date().toISOString().slice(0, 10),
    updatedAt: new Date().toISOString(),
    isStatic: false,
    isLoaded: true,
    solutionsLoaded: true,
  };

  return {
    ok: true,
    exam,
    warnings,
    questionCount: paper.questions.length,
    totalPoints,
    sizeBytes,
  };
}

/** Auto-load bundled KSCL exams from public/data/kscl/manifest.json */
export async function fetchStaticKsclExams(): Promise<KsclExam[]> {
  try {
    const manifestUrl = resolveVersionedDataAsset('data/kscl/manifest.json');
    const res = await fetch(manifestUrl, { cache: 'no-store' });
    if (!res.ok) return [];
    const entries = (await res.json()) as KsclManifestEntry[];
    if (!Array.isArray(entries) || entries.length === 0) return [];

    const loaded = await Promise.all(
      entries.map(async (entry): Promise<KsclExam | null> => {
        if (!entry?.file) return null;
        try {
          const dataRes = await fetch(resolveVersionedDataAsset(entry.file), {
            cache: 'no-store',
          });
          if (!dataRes.ok) return null;
          const rawText = await dataRes.text();
          const parsed = parseAndValidateKsclJson(rawText);
          if (!parsed.ok) {
            console.warn(
              `Bỏ qua file KSCL tĩnh không hợp lệ (${entry.file}):`,
              parsed.errors
            );
            return null;
          }
          const exam = parsed.exam;
          const examNumber =
            entry.examNumber ?? exam.examNumber ?? 1;
          return {
            ...exam,
            id: entry.id || exam.id,
            examNumber,
            title: entry.title || exam.title,
            subtitle: entry.subtitle || exam.subtitle,
            durationMinutes: entry.durationMinutes ?? exam.durationMinutes,
            status: 'published',
            headerMeta: buildKsclHeaderMeta({
              examNumber,
              questionCount: exam.questions.length,
              durationMinutes: entry.durationMinutes ?? exam.durationMinutes,
              examDate: exam.headerMeta?.examDate,
            }),
            file: entry.file,
            isStatic: true,
            isLoaded: true,
            solutionsLoaded: true,
          };
        } catch (err) {
          console.warn(`Lỗi tải file KSCL tĩnh ${entry.file}:`, err);
          return null;
        }
      })
    );

    return sortKsclExams(loaded.filter((x): x is KsclExam => Boolean(x)));
  } catch {
    return [];
  }
}

/** Merge static public/data/kscl exams with Firestore/local overrides (cloud/local wins by id) */
export function mergeKsclExams(
  staticItems: KsclExam[],
  cloudOrLocalItems: KsclExam[]
): KsclExam[] {
  const map = new Map<string, KsclExam>();
  for (const item of staticItems) {
    map.set(item.id, item);
  }
  for (const item of cloudOrLocalItems) {
    map.set(item.id, item);
  }
  return sortKsclExams(Array.from(map.values()));
}
