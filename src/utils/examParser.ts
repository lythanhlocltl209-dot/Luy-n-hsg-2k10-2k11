import { DifficultyTier, ExamPaper, QuestionItem, RubricItem, UserAccount } from '../types';

function mapDifficulty(raw: unknown): DifficultyTier {
  const s = String(raw ?? '').toLowerCase();
  if (
    s.includes('cao') ||
    s.includes('phân loại') ||
    s.includes('khó') ||
    s.includes('hard')
  ) {
    return 'Vận dụng cao / Phân loại HSG';
  }
  return 'Lấy điểm chắc chắn';
}

function parseRubricFromSolution(solution: string, totalPoints: number): RubricItem[] {
  const lines = solution
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const extracted: RubricItem[] = [];
  const scoreRegex = /\((\d+(?:[.,]\d+)?)\s*điểm\)\s*\.?\s*$/i;

  for (const line of lines) {
    const match = line.match(scoreRegex);
    if (match) {
      const pts = parseFloat(match[1].replace(',', '.'));
      const criterion = line.replace(scoreRegex, '').trim().replace(/^-\s*/, '');
      if (!isNaN(pts) && pts > 0 && criterion) {
        extracted.push({ criterion, points: pts });
      }
    }
  }

  if (extracted.length > 0) {
    return extracted;
  }

  return [
    {
      criterion: 'Trình bày chính xác lập luận, biến đổi và kết luận đúng yêu cầu bài toán.',
      points: totalPoints,
    },
  ];
}

export interface ParseResult<T> {
  ok: true;
  data: T;
}

export interface ParseError {
  ok: false;
  errors: string[];
}

export function validateAndNormalizeExamJson(rawText: string): ParseResult<ExamPaper> | ParseError {
  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch (err: any) {
    return {
      ok: false,
      errors: [
        `Cú pháp JSON không hợp lệ: ${err?.message ?? 'Kiểm tra dấu phẩy, ngoặc nhọn hoặc dấu ngoặc kép.'}`,
      ],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errors: ['Dữ liệu gốc phải là một đối tượng JSON ({ ... }).'],
    };
  }

  const errors: string[] = [];

  if (!parsed.title || typeof parsed.title !== 'string' || !parsed.title.trim()) {
    errors.push('Thiếu trường bắt buộc "title" (tên đề thi).');
  }

  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    errors.push('Thiếu trường "questions" hoặc danh sách câu hỏi đang rỗng.');
  }

  const durationMinutes =
    typeof parsed.durationMinutes === 'number' && parsed.durationMinutes > 0
      ? parsed.durationMinutes
      : 180;

  const questions: QuestionItem[] = [];
  if (Array.isArray(parsed.questions)) {
    parsed.questions.forEach((q: any, idx: number) => {
      const label = `Câu #${idx + 1}`;
      if (!q || typeof q !== 'object') {
        errors.push(`${label}: Dữ liệu câu hỏi không phải đối tượng JSON hợp lệ.`);
        return;
      }

      const num = typeof q.number === 'number' ? q.number : idx + 1;
      const points =
        typeof q.points === 'number' && q.points > 0
          ? q.points
          : NaN;
      if (isNaN(points)) {
        errors.push(`${label}: Thiếu hoặc sai định dạng trường "points" (phải là số dương).`);
      }

      const topic = typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim() : '';
      if (!topic) {
        errors.push(`${label}: Thiếu trường bắt buộc "topic" (chuyên đề).`);
      }

      // Support both "content" (standard) and "stem" (de-11 format)
      const content =
        typeof q.content === 'string' && q.content.trim()
          ? q.content.trim()
          : typeof q.stem === 'string' && q.stem.trim()
          ? q.stem.trim()
          : '';
      if (!content) {
        errors.push(`${label}: Thiếu trường nội dung đề bài ("content" hoặc "stem").`);
      }

      // Support both "solutionSteps" (array) and "solution" (newline-separated string)
      let solutionSteps: string[] = [];
      if (Array.isArray(q.solutionSteps) && q.solutionSteps.length > 0) {
        solutionSteps = q.solutionSteps.map((s: any) => String(s).trim()).filter(Boolean);
      } else if (typeof q.solution === 'string' && q.solution.trim()) {
        solutionSteps = q.solution
          .split('\n')
          .map((s: string) => s.trim())
          .filter(Boolean);
      } else {
        errors.push(`${label}: Thiếu trường lời giải ("solutionSteps" hoặc "solution").`);
      }

      const finalAnswer =
        typeof q.finalAnswer === 'string' && q.finalAnswer.trim()
          ? q.finalAnswer.trim()
          : 'Xem lời giải chi tiết.';

      const hint =
        typeof q.hint === 'string' && q.hint.trim()
          ? q.hint.trim()
          : typeof q.skill === 'string' && q.skill.trim()
          ? `Kỹ năng trọng tâm: ${q.skill.trim()}.`
          : 'Đọc kỹ giả thiết, xác định điều kiện xác định (nếu có) và chọn phương pháp biến đổi phù hợp.';

      let rubric: RubricItem[] = [];
      if (Array.isArray(q.rubric) && q.rubric.length > 0) {
        rubric = q.rubric
          .map((r: any) => {
            if (typeof r === 'string') {
              return { criterion: r, points: 0.25 };
            }
            return {
              criterion: String(r?.criterion ?? r?.label ?? '').trim(),
              points: Number(r?.points ?? r?.score ?? 0.25),
            };
          })
          .filter((r: RubricItem) => r.criterion.length > 0 && !isNaN(r.points) && r.points >= 0);
      } else if (typeof q.solution === 'string' && q.solution.trim()) {
        rubric = parseRubricFromSolution(q.solution, isNaN(points) ? 2.0 : points);
      } else {
        rubric = [
          {
            criterion: 'Hoàn thành đúng toàn bộ lập luận và kết quả.',
            points: isNaN(points) ? 2.0 : points,
          },
        ];
      }

      const extensionOrPitfall =
        typeof q.extensionOrPitfall === 'string' && q.extensionOrPitfall.trim()
          ? q.extensionOrPitfall.trim()
          : 'Kiểm tra kỹ điều kiện xác định, các trường hợp suy biến và đối chiếu kết luận cuối cùng.';

      questions.push({
        number: num,
        topic: topic || 'Toán tổng hợp',
        skill: typeof q.skill === 'string' ? q.skill.trim() : undefined,
        difficulty: mapDifficulty(q.difficulty),
        points: isNaN(points) ? 2.0 : points,
        content,
        imageUrl: typeof q.imageUrl === 'string' && q.imageUrl.trim() ? q.imageUrl.trim() : undefined,
        hint,
        finalAnswer,
        solutionSteps,
        rubric,
        extensionOrPitfall,
      });
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  questions.sort((a, b) => a.number - b.number);
  const computedTotal = Number(
    questions.reduce((sum, q) => sum + q.points, 0).toFixed(2)
  );
  const examNumber =
    typeof parsed.examNumber === 'number' ? parsed.examNumber : undefined;
  const codeNum = examNumber ? String(examNumber).padStart(2, '0') : 'XX';

  const hm = parsed.headerMeta && typeof parsed.headerMeta === 'object' ? parsed.headerMeta : {};

  const exam: ExamPaper = {
    id:
      typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : `exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    examNumber,
    title: parsed.title.trim(),
    subtitle:
      typeof parsed.subtitle === 'string' && parsed.subtitle.trim()
        ? parsed.subtitle.trim()
        : `Kỳ thi chọn HSG cấp THPT · Môn Toán · ${questions.length} câu tự luận · ${durationMinutes} phút`,
    durationMinutes,
    totalPoints:
      typeof parsed.totalPoints === 'number' && parsed.totalPoints > 0
        ? parsed.totalPoints
        : computedTotal,
    mode: parsed.mode === 'mock' ? 'mock' : 'practice',
    answersUnlocked: Boolean(parsed.answersUnlocked),
    createdAt: new Date().toISOString().slice(0, 10),
    headerMeta: {
      showOfficialHeader: hm.showOfficialHeader !== false,
      departmentLine1: String(hm.departmentLine1 ?? 'SỞ GIÁO DỤC VÀ ĐÀO TẠO'),
      departmentLine2: String(hm.departmentLine2 ?? 'AN GIANG'),
      examCodeLabel: String(hm.examCodeLabel ?? `ĐỀ MINH HỌA SỐ ${codeNum}`),
      pageCountLabel: String(hm.pageCountLabel ?? '(Đề thi gồm 03 trang)'),
      contestTitle: String(hm.contestTitle ?? 'KỲ THI CHỌN HỌC SINH GIỎI CẤP THPT'),
      examDate: String(hm.examDate ?? 'Khóa ngày .../.../2026'),
      subjectLine: String(hm.subjectLine ?? 'Môn : TOÁN'),
      durationLine: String(
        hm.durationLine ??
          `Thời gian làm bài ${durationMinutes} phút, không kể thời gian phát đề`
      ),
    },
    questions,
  };

  return { ok: true, data: exam };
}

export function validateUsersJson(rawText: string): ParseResult<UserAccount[]> | ParseError {
  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch (err: any) {
    return {
      ok: false,
      errors: [`Cú pháp JSON danh sách tài khoản không hợp lệ: ${err?.message ?? ''}`],
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      errors: ['Danh sách tài khoản phải là một mảng JSON ([ ... ]).'],
    };
  }

  const errors: string[] = [];
  const users: UserAccount[] = [];
  const seen = new Set<string>();

  parsed.forEach((u, idx) => {
    const label = `Tài khoản #${idx + 1}`;
    if (!u || typeof u !== 'object') {
      errors.push(`${label}: Dữ liệu không hợp lệ.`);
      return;
    }
    const username = String(u.username ?? '').trim();
    const password = String(u.password ?? '').trim();
    if (!username) {
      errors.push(`${label}: Thiếu "username".`);
      return;
    }
    if (seen.has(username.toLowerCase())) {
      errors.push(`${label}: Tên đăng nhập "${username}" bị trùng lặp trong file.`);
      return;
    }
    seen.add(username.toLowerCase());

    if (!password) {
      errors.push(`${label} (${username}): Thiếu "password".`);
      return;
    }

    users.push({
      id: typeof u.id === 'string' && u.id.trim() ? u.id.trim() : `u-${Date.now()}-${idx}`,
      username,
      password,
      fullName: String(u.fullName ?? username).trim(),
      role: u.role === 'admin' ? 'admin' : 'student',
      status: u.status === 'locked' ? 'locked' : 'active',
      createdAt:
        typeof u.createdAt === 'string' && u.createdAt.trim()
          ? u.createdAt.trim()
          : new Date().toISOString().slice(0, 10),
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, data: users };
}

export function formatVnScore(points: number): string {
  const formatted = Number.isInteger(points)
    ? `${points},0`
    : points.toFixed(2).replace(/0$/, '').replace('.', ',');
  return `(${formatted} điểm)`;
}
