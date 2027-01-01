export type UserRole = 'student' | 'admin';

export type AccountStatus = 'active' | 'locked';

export interface UserAccount {
  id: string;
  uid?: string;
  username: string;
  password: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  pendingApproval?: boolean;
  createdAt: string;
}

export type DifficultyTier =
  | 'Lấy điểm chắc chắn'
  | 'Vận dụng cao / Phân loại HSG';

export type ExamMode = 'practice' | 'mock';

export type ContentCategory = 'exam' | 'practice';

export type UnderstandingLevel = 'unfamiliar' | 'practicing' | 'mastered';

export type ThemeMode = 'light' | 'dark';

export interface RubricItem {
  criterion: string;
  points: number;
}

export interface QuestionItem {
  number: number;
  topic: string;
  skill?: string;
  method?: string;
  idea?: string;
  difficulty: DifficultyTier;
  rawDifficulty?: string;
  points: number;
  content: string;
  imageUrl?: string;
  videoUrl?: string;
  stemImages?: string[];
  solutionImages?: string[];
  hint: string;
  finalAnswer: string;
  solutionSteps: string[];
  strategy?: string;
  rubric: RubricItem[];
  extensionOrPitfall: string;
}

export interface ExamHeaderMeta {
  showOfficialHeader: boolean;
  departmentLine1: string;
  departmentLine2: string;
  examCodeLabel: string;
  pageCountLabel: string;
  contestTitle: string;
  examDate: string;
  subjectLine: string;
  durationLine: string;
}

export interface ManifestEntry {
  id: string;
  category: ContentCategory;
  number: number;
  primaryTopic?: string;
  title: string;
  subtitle: string;
  questionCount: number;
  totalPoints: number;
  durationMinutes: number;
  file: string;
}

export interface ExamPaper {
  id: string;
  category: ContentCategory;
  examNumber?: number;
  topicNumber?: number;
  primaryTopic?: string;
  title: string;
  subtitle?: string;
  durationMinutes: number;
  totalPoints: number;
  questionCount?: number;
  mode: ExamMode;
  answersUnlocked: boolean;
  autoUnlockAfterClose?: boolean;
  startTime?: string;
  endTime?: string;
  headerMeta: ExamHeaderMeta;
  questions: QuestionItem[];
  createdAt: string;
  file?: string;
  isStatic?: boolean;
  isLoaded?: boolean;
  solutionsLoaded?: boolean;
}

export interface QuestionCommentaryItem {
  number: number;
  topic: string;
  theories: string[];
  points: string[];
}

export interface ExamCommentary {
  examNumber: number;
  title: string;
  subtitle: string;
  tag: string;
  type: 'commentary';
  author?: string;
  questionCount: number;
  overview: string[];
  commentaries: QuestionCommentaryItem[];
}

export interface SubmissionRecord {
  key: string;
  examId: string;
  uid: string;
  username: string;
  fullName: string;
  progress: StudentExamProgress;
  selfScore: number;
  totalPoints: number;
  updatedAt?: string;
}

export interface StudentNoteMap {
  [questionNumber: number]: string;
}

export interface SelfGradeMap {
  [questionNumber: number]: number[];
}

export interface UnderstandingMap {
  [questionNumber: number]: UnderstandingLevel;
}

export interface StudentExamProgress {
  done: number[];
  flagged: number[];
  notes: StudentNoteMap;
  selfGrade: SelfGradeMap;
  understanding: UnderstandingMap;
  tabSwitchCount: number;
  submitted: boolean;
  submittedAt?: string;
  remainingSeconds: number;
  elapsedSeconds: number;
}

export type PrintLayoutMode = 'exam-with-answers' | 'lined-worksheet';

export type WatermarkConfig = {
  type: 'default-pisces' | 'custom' | 'monogram';
  customDataUrl?: string;
  opacity: number;
};

export function resolvePublicAsset(relativePath: string): string {
  const rawBase = (import.meta.env.BASE_URL ?? '/').trim();
  let base = '/';
  if (rawBase && rawBase !== '/') {
    if (rawBase === '.' || rawBase === './') {
      base = './';
    } else {
      const withLeading = rawBase.startsWith('/') ? rawBase : `/${rawBase}`;
      base = withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
    }
  }
  const cleanPath = relativePath.replace(/^(\.\/|\/)+/, '');
  return `${base}${cleanPath}`;
}

export const APP_BUILD_ID =
  typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';

export const DATA_CACHE_VERSION = '20270101-exams-cleared-v3';

export function resolveVersionedDataAsset(relativePath: string): string {
  const url = resolvePublicAsset(relativePath);
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}v=${encodeURIComponent(`${APP_BUILD_ID}-${DATA_CACHE_VERSION}`)}`;
}

export const DEFAULT_LOGO_PATH = resolvePublicAsset('ltl-logo.webp');
export const DEFAULT_WATERMARK_PATH = resolvePublicAsset('ltl-watermark.webp');
export const BRAND_NAME = 'Lý Thành Lộc – LTL';

export function computeQuestionSelfScore(
  question: QuestionItem,
  checkedIndices: number[] | undefined
): number {
  if (!checkedIndices || checkedIndices.length === 0) return 0;
  const sum = checkedIndices.reduce((acc, idx) => {
    const item = question.rubric[idx];
    return item ? acc + item.points : acc;
  }, 0);
  return Number(Math.min(sum, question.points).toFixed(2));
}

export function computeExamSelfScore(
  exam: ExamPaper,
  selfGrade: SelfGradeMap | undefined
): number {
  if (!selfGrade) return 0;
  const total = exam.questions.reduce(
    (sum, q) => sum + computeQuestionSelfScore(q, selfGrade[q.number]),
    0
  );
  return Number(total.toFixed(2));
}

export function computeQuestionRubricMax(question: QuestionItem): number {
  const sum = question.rubric.reduce((s, r) => s + r.points, 0);
  return Number(Math.min(sum > 0 ? sum : question.points, question.points).toFixed(2));
}

// ===== Independent Room 3: Khảo sát chất lượng (KSCL) =====
export type KsclStatus = 'draft' | 'published';

export type KsclVideoUnlockMode = 'always' | 'after_submit' | 'after_end';

export interface KsclVideoItem {
  id: string;
  title: string;
  url: string;
  description?: string;
}

export interface KsclExam extends Omit<ExamPaper, 'category'> {
  status: KsclStatus;
  videoUnlockMode: KsclVideoUnlockMode;
  videos: KsclVideoItem[];
  updatedAt?: string;
}

export interface KsclSubmissionRecord {
  key: string;
  ksclExamId: string;
  uid: string;
  username: string;
  fullName: string;
  progress: StudentExamProgress;
  selfScore: number;
  totalPoints: number;
  updatedAt?: string;
}
