import {
  ContentCategory,
  ExamCommentary,
  ExamHeaderMeta,
  ExamPaper,
  ManifestEntry,
  resolveVersionedDataAsset,
} from '../types';
import { validateAndNormalizeExamJson } from '../utils/examParser';

const paperCache = new Map<string, ExamPaper>();
const commentaryCache = new Map<number, ExamCommentary | null>();
let manifestCache: ManifestEntry[] | null = null;

export function buildDefaultHeaderMeta(
  category: ContentCategory,
  opts: {
    number?: number;
    primaryTopic?: string;
    questionCount: number;
    totalPoints: number;
    durationMinutes: number;
  }
): ExamHeaderMeta {
  const codeNum =
    opts.number && opts.number > 0
      ? String(opts.number).padStart(2, '0')
      : 'XX';

  if (category === 'practice') {
    return {
      showOfficialHeader: true,
      departmentLine1: 'TRƯỜNG TRUNG HỌC PHỔ THÔNG',
      departmentLine2: 'NGUYỄN TRUNG TRỰC 1',
      examCodeLabel: `CHUYÊN ĐỀ ${codeNum}`,
      pageCountLabel: `(Bộ đề gồm ${opts.questionCount} câu tự luận)`,
      contestTitle: 'LUYỆN TẬP CHUYÊN ĐỀ HSG THPT',
      examDate: opts.primaryTopic || 'Chuyên đề trọng tâm',
      subjectLine: 'Môn : TOÁN',
      durationLine: `Thang điểm ${opts.totalPoints.toFixed(1).replace('.', ',')} · Bám sát cấu trúc tự luận`,
    };
  }

  return {
    showOfficialHeader: true,
    departmentLine1: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
    departmentLine2: 'AN GIANG',
    examCodeLabel: `ĐỀ MINH HỌA SỐ ${codeNum}`,
    pageCountLabel: '(Đề thi gồm 03 trang)',
    contestTitle: 'KỲ THI CHỌN HỌC SINH GIỎI CẤP THPT',
    examDate: 'Khóa ngày .../.../2026',
    subjectLine: 'Môn : TOÁN',
    durationLine: `Thời gian làm bài ${opts.durationMinutes} phút, không kể thời gian phát đề`,
  };
}

export function sortPapersStrict(
  items: ExamPaper[],
  category: ContentCategory
): ExamPaper[] {
  return [...items].sort((a, b) => {
    const numA =
      category === 'practice'
        ? a.topicNumber ?? parseLeadingNumber(a.title)
        : a.examNumber ?? parseLeadingNumber(a.title);
    const numB =
      category === 'practice'
        ? b.topicNumber ?? parseLeadingNumber(b.title)
        : b.examNumber ?? parseLeadingNumber(b.title);
    if (numA !== numB) return numA - numB;
    return a.title.localeCompare(b.title, 'vi');
  });
}

function parseLeadingNumber(title: string): number {
  const m = title.match(/\d+/);
  return m ? Number(m[0]) : 999;
}

export const TOTAL_EXAM_SLOTS = 40;

export interface ExamCatalogSlot {
  slotNumber: number;
  slotId: string;
  padded: string;
  title: string;
  codeLabel: string;
  exam: ExamPaper | null;
}

export function formatExamSlotId(slotNumber: number): string {
  return `exam-de-${String(slotNumber).padStart(2, '0')}`;
}

export function extractExamNumber(paper: ExamPaper): number | null {
  if (typeof paper.examNumber === 'number' && paper.examNumber > 0) {
    return paper.examNumber;
  }
  const fromId = paper.id.match(/de-(\d+)/i);
  if (fromId) return Number(fromId[1]);
  if (paper.file) {
    const fromFile = paper.file.match(/de-(\d+)/i);
    if (fromFile) return Number(fromFile[1]);
  }
  const fromTitle = paper.title.match(/\b(\d{1,2})\b/);
  if (fromTitle) return Number(fromTitle[1]);
  return null;
}

export function buildExamCatalogSlots(
  exams: ExamPaper[],
  totalSlots: number = TOTAL_EXAM_SLOTS
): ExamCatalogSlot[] {
  const byNumber = new Map<number, ExamPaper>();
  const extras: ExamPaper[] = [];

  for (const ex of exams) {
    const num = extractExamNumber(ex);
    if (num !== null && num >= 1 && num <= totalSlots && !byNumber.has(num)) {
      byNumber.set(num, ex);
    } else {
      extras.push(ex);
    }
  }

  const slots: ExamCatalogSlot[] = [];
  for (let n = 1; n <= totalSlots; n++) {
    const padded = String(n).padStart(2, '0');
    const found = byNumber.get(n) ?? null;
    slots.push({
      slotNumber: n,
      slotId: formatExamSlotId(n),
      padded,
      title: found?.title || `Đề minh họa số ${padded}`,
      codeLabel: found?.headerMeta.examCodeLabel || `ĐỀ MINH HỌA SỐ ${padded}`,
      exam: found,
    });
  }

  extras.forEach((ex, idx) => {
    const num = extractExamNumber(ex) ?? totalSlots + idx + 1;
    const padded = String(num).padStart(2, '0');
    slots.push({
      slotNumber: num,
      slotId: ex.id,
      padded,
      title: ex.title,
      codeLabel: ex.headerMeta.examCodeLabel || `ĐỀ THI HSG`,
      exam: ex,
    });
  });

  return slots;
}

export async function fetchManifest(): Promise<ManifestEntry[]> {
  if (manifestCache) return manifestCache;
  const res = await fetch(resolveVersionedDataAsset('data/manifest.json'), {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Không tải được manifest.json (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as ManifestEntry[];
  manifestCache = Array.isArray(data) ? data : [];
  return manifestCache;
}

export function entryToStubPaper(entry: ManifestEntry): ExamPaper {
  return {
    id: entry.id,
    category: entry.category,
    examNumber: entry.category === 'exam' ? entry.number : undefined,
    topicNumber: entry.category === 'practice' ? entry.number : undefined,
    primaryTopic: entry.primaryTopic,
    title: entry.title,
    subtitle: entry.subtitle,
    durationMinutes: entry.durationMinutes || 180,
    totalPoints: entry.totalPoints || 20,
    questionCount: entry.questionCount || 10,
    mode: 'practice',
    answersUnlocked: false,
    autoUnlockAfterClose: false,
    createdAt: '2026-03-20',
    file: entry.file,
    isStatic: true,
    isLoaded: false,
    solutionsLoaded: false,
    headerMeta: buildDefaultHeaderMeta(entry.category, {
      number: entry.number,
      primaryTopic: entry.primaryTopic,
      questionCount: entry.questionCount || 10,
      totalPoints: entry.totalPoints || 20,
      durationMinutes: entry.durationMinutes || 180,
    }),
    questions: [],
  };
}

export function getCachedPaper(id: string): ExamPaper | undefined {
  return paperCache.get(id);
}

export function setCachedPaper(paper: ExamPaper): void {
  paperCache.set(paper.id, paper);
}

export async function loadStaticPaper(stub: ExamPaper): Promise<ExamPaper> {
  if (stub.isLoaded && stub.questions.length > 0) {
    return stub;
  }
  const cached = paperCache.get(stub.id);
  if (cached && cached.questions.length > 0) {
    return {
      ...cached,
      mode: stub.mode,
      answersUnlocked: stub.answersUnlocked,
      autoUnlockAfterClose: stub.autoUnlockAfterClose,
      startTime: stub.startTime,
      endTime: stub.endTime,
      headerMeta: stub.headerMeta ?? cached.headerMeta,
      solutionsLoaded: true,
    };
  }

  if (!stub.file) {
    throw new Error(`Không tìm thấy đường dẫn dữ liệu cho "${stub.title}".`);
  }

  const res = await fetch(resolveVersionedDataAsset(stub.file), {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Không tải được "${stub.title}" (HTTP ${res.status}).`);
  }
  const rawText = await res.text();
  const parsed = validateAndNormalizeExamJson(rawText, stub.category);
  if (!parsed.ok) {
    throw new Error(parsed.errors.join(' '));
  }

  const fullPaper: ExamPaper = {
    ...parsed.data,
    id: stub.id,
    category: stub.category,
    examNumber: stub.examNumber ?? parsed.data.examNumber,
    topicNumber: stub.topicNumber ?? parsed.data.topicNumber,
    primaryTopic: stub.primaryTopic ?? parsed.data.primaryTopic,
    title: stub.title || parsed.data.title,
    subtitle: stub.subtitle || parsed.data.subtitle,
    mode: stub.mode,
    answersUnlocked: stub.answersUnlocked,
    autoUnlockAfterClose: stub.autoUnlockAfterClose,
    startTime: stub.startTime,
    endTime: stub.endTime,
    file: stub.file,
    isStatic: true,
    isLoaded: true,
    solutionsLoaded: true,
    questionCount: parsed.data.questions.length,
    headerMeta: buildDefaultHeaderMeta(stub.category, {
      number:
        stub.category === 'practice'
          ? stub.topicNumber ?? parsed.data.topicNumber
          : stub.examNumber ?? parsed.data.examNumber,
      primaryTopic: stub.primaryTopic ?? parsed.data.primaryTopic,
      questionCount: parsed.data.questions.length,
      totalPoints: parsed.data.totalPoints,
      durationMinutes: parsed.data.durationMinutes,
    }),
  };

  paperCache.set(stub.id, fullPaper);
  return fullPaper;
}

export interface CommentaryFetchResult {
  data: ExamCommentary | null;
  error?: string;
}

export async function fetchExamCommentary(
  examNumber: number
): Promise<CommentaryFetchResult> {
  if (!Number.isFinite(examNumber) || examNumber <= 0) {
    return { data: null, error: 'Chưa xác định được số thứ tự đề.' };
  }

  if (commentaryCache.has(examNumber)) {
    const cached = commentaryCache.get(examNumber) ?? null;
    return cached
      ? { data: cached }
      : { data: null, error: `Chưa có file bình luận cho Đề ${String(examNumber).padStart(2, '0')}.` };
  }

  const padded = String(examNumber).padStart(2, '0');
  const relativePath = `data/commentaries/binh-luan-${padded}.json`;

  try {
    const res = await fetch(resolveVersionedDataAsset(relativePath), {
      cache: 'no-store',
    });
    if (!res.ok) {
      commentaryCache.set(examNumber, null);
      return {
        data: null,
        error:
          res.status === 404
            ? `Chưa có bình luận cho Đề số ${padded}.`
            : `Không thể tải bình luận cho Đề số ${padded} (HTTP ${res.status}).`,
      };
    }
    const raw = (await res.json()) as Partial<ExamCommentary>;
    if (!raw || !Array.isArray(raw.commentaries)) {
      commentaryCache.set(examNumber, null);
      return {
        data: null,
        error: `Dữ liệu bình luận của Đề số ${padded} chưa đúng định dạng.`,
      };
    }
    const normalized: ExamCommentary = {
      examNumber: typeof raw.examNumber === 'number' ? raw.examNumber : examNumber,
      title: typeof raw.title === 'string' ? raw.title : `Đề minh họa số ${padded}`,
      subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : '',
      tag: typeof raw.tag === 'string' ? raw.tag : `LTL-${padded}`,
      type: 'commentary',
      author: typeof raw.author === 'string' ? raw.author : undefined,
      questionCount:
        typeof raw.questionCount === 'number'
          ? raw.questionCount
          : raw.commentaries.length,
      overview: Array.isArray(raw.overview)
        ? raw.overview.filter((item): item is string => typeof item === 'string')
        : [],
      commentaries: raw.commentaries.map((item) => ({
        number: Number(item?.number ?? 0),
        topic: typeof item?.topic === 'string' ? item.topic : '',
        theories: Array.isArray(item?.theories)
          ? item.theories.filter((t): t is string => typeof t === 'string')
          : [],
        points: Array.isArray(item?.points)
          ? item.points.filter((p): p is string => typeof p === 'string')
          : [],
      })),
    };
    commentaryCache.set(examNumber, normalized);
    return { data: normalized };
  } catch {
    return {
      data: null,
      error: `Không kết nối được để tải bình luận Đề số ${padded}.`,
    };
  }
}
