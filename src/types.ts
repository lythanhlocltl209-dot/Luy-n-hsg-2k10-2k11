export type UserRole = 'student' | 'admin';

export type AccountStatus = 'active' | 'locked';

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
}

export type DifficultyTier =
  | 'Lấy điểm chắc chắn'
  | 'Vận dụng cao / Phân loại HSG';

export type ExamMode = 'practice' | 'mock';

export interface RubricItem {
  criterion: string;
  points: number;
}

export interface QuestionItem {
  number: number;
  topic: string;
  skill?: string;
  difficulty: DifficultyTier;
  points: number;
  content: string;
  imageUrl?: string;
  hint: string;
  finalAnswer: string;
  solutionSteps: string[];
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

export interface ExamPaper {
  id: string;
  examNumber?: number;
  title: string;
  subtitle?: string;
  durationMinutes: number;
  totalPoints: number;
  mode: ExamMode;
  answersUnlocked: boolean;
  headerMeta: ExamHeaderMeta;
  questions: QuestionItem[];
  createdAt: string;
}

export interface StudentNoteMap {
  [questionNumber: number]: string;
}

export interface StudentExamProgress {
  done: number[];
  flagged: number[];
  notes: StudentNoteMap;
  submitted: boolean;
  submittedAt?: string;
  remainingSeconds: number;
}

export type PrintLayoutMode = 'exam-with-answers' | 'lined-worksheet';

export type WatermarkConfig = {
  type: 'default-pisces' | 'custom' | 'monogram';
  customDataUrl?: string;
  opacity: number;
};

export const DEFAULT_WATERMARK_PATH = '/assets/aistudio/ltl_watermark_2bd38dc2.png';
export const BRAND_NAME = 'Lý Vân Phong – LTL';
