import {
  ContentCategory,
  DifficultyTier,
  ExamPaper,
  QuestionItem,
  RubricItem,
  UserAccount,
} from '../types';

function mapDifficulty(raw: unknown): DifficultyTier {
  const s = String(raw ?? '').toLowerCase();
  if (
    s.includes('cao') ||
    s.includes('phân loại') ||
    s.includes('khó') ||
    s.includes('vdc') ||
    s.includes('hard')
  ) {
    return 'Vận dụng cao / Phân loại HSG';
  }
  return 'Lấy điểm chắc chắn';
}

function extractPrimaryTopic(title: string, explicitTopic?: unknown): string {
  if (typeof explicitTopic === 'string' && explicitTopic.trim()) {
    return explicitTopic.trim();
  }
  const parts = title.split(':');
  if (parts.length > 1) {
    return parts.slice(1).join(':').trim();
  }
  return title.trim();
}

export function parseRubricFromSolution(
  solution: string,
  totalPoints: number
): RubricItem[] {
  const lines = solution
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const extracted: RubricItem[] = [];
  const scoreRegex = /\((\d+(?:[.,]\d+)?)\s*(?:điểm|đ)\)\s*[:.]?\s*$/i;
  const partHeadingRegex = /^[a-d]\)\s+/i;

  // First pass: mark parent heading lines like "a) Phương án ... (0,75 điểm):"
  // that are followed by scored sub-items before the next part heading.
  const isPartHeading = lines.map((line) => partHeadingRegex.test(line));
  const hasScoredChildren = new Array<boolean>(lines.length).fill(false);

  for (let i = 0; i < lines.length; i++) {
    if (!isPartHeading[i]) continue;
    for (let j = i + 1; j < lines.length; j++) {
      if (isPartHeading[j]) break;
      if (scoreRegex.test(lines[j])) {
        hasScoredChildren[i] = true;
        break;
      }
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(scoreRegex);
    if (!match) continue;

    // Skip section heading line if it has scored child criteria OR ends with ":"
    const endsWithColon = /:\s*$/.test(line);
    if (isPartHeading[i] && (hasScoredChildren[i] || endsWithColon)) {
      continue;
    }

    const pts = parseFloat(match[1].replace(',', '.'));
    const criterion = line
      .replace(scoreRegex, '')
      .trim()
      .replace(/^[-•+]\s*/, '')
      .replace(/[:.]\s*$/, '')
      .trim();

    if (!isNaN(pts) && pts > 0 && criterion) {
      extracted.push({ criterion, points: pts });
    }
  }

  if (extracted.length > 0) {
    return extracted;
  }

  return [
    {
      criterion:
        'Trình bày chính xác lập luận, biến đổi và kết luận đúng yêu cầu bài toán.',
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

export function validateAndNormalizeExamJson(
  rawText: string,
  targetCategory: ContentCategory = 'exam'
): ParseResult<ExamPaper> | ParseError {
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
    errors.push(
      targetCategory === 'practice'
        ? 'Thiếu trường bắt buộc "title" (tên bộ luyện tập).'
        : 'Thiếu trường bắt buộc "title" (tên đề thi).'
    );
  }

  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    errors.push('Thiếu trường "questions" hoặc danh sách câu hỏi đang rỗng.');
  }

  const titleStr = typeof parsed.title === 'string' ? parsed.title.trim() : '';
  const primaryTopic = extractPrimaryTopic(titleStr, parsed.primaryTopic ?? parsed.topic);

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
          : targetCategory === 'practice'
          ? 2.0
          : NaN;
      if (isNaN(points)) {
        errors.push(`${label}: Thiếu hoặc sai định dạng trường "points" (phải là số dương).`);
      }

      const topic =
        typeof q.topic === 'string' && q.topic.trim()
          ? q.topic.trim()
          : targetCategory === 'practice'
          ? primaryTopic || 'Chuyên đề tổng hợp'
          : '';
      if (!topic) {
        errors.push(`${label}: Thiếu trường bắt buộc "topic" (chuyên đề).`);
      }

      // Support both "content" (standard) and "stem" (de-11 / practice format)
      const content =
        typeof q.content === 'string' && q.content.trim()
          ? q.content.trim()
          : typeof q.stem === 'string' && q.stem.trim()
          ? q.stem.trim()
          : '';
      if (!content) {
        errors.push(`${label}: Thiếu trường nội dung đề bài ("content" hoặc "stem").`);
      }

      // Support both "solutionSteps" (array) and "solution" (newline-separated string),
      // keeping multiline <svg>...</svg>, $$...$$, and <img ...> blocks intact as a single step.
      let solutionSteps: string[] = [];
      if (Array.isArray(q.solutionSteps) && q.solutionSteps.length > 0) {
        solutionSteps = q.solutionSteps.map((s: any) => String(s).trim()).filter(Boolean);
      } else if (typeof q.solution === 'string' && q.solution.trim()) {
        const rawSol = q.solution;
        const intactBlockRegex = /<svg\b[^>]*>[\s\S]*?<\/svg>|\$\$[\s\S]*?\$\$|<img\b[^>]*\/?>/gi;
        let lastIdx = 0;
        let blockMatch: RegExpExecArray | null;
        while ((blockMatch = intactBlockRegex.exec(rawSol)) !== null) {
          const before = rawSol.slice(lastIdx, blockMatch.index);
          if (before.trim()) {
            solutionSteps.push(
              ...before
                .split('\n')
                .map((s: string) => s.replace(/^[-•]\s*/, '').trim())
                .filter(Boolean)
            );
          }
          solutionSteps.push(blockMatch[0].trim());
          lastIdx = intactBlockRegex.lastIndex;
        }
        const tail = rawSol.slice(lastIdx);
        if (tail.trim()) {
          solutionSteps.push(
            ...tail
              .split('\n')
              .map((s: string) => s.replace(/^[-•]\s*/, '').trim())
              .filter(Boolean)
          );
        }
      } else {
        errors.push(`${label}: Thiếu trường lời giải ("solutionSteps" hoặc "solution").`);
      }

      const finalAnswer =
        typeof q.finalAnswer === 'string' && q.finalAnswer.trim()
          ? q.finalAnswer.trim()
          : 'Xem lời giải chi tiết.';

      const method = typeof q.method === 'string' && q.method.trim() ? q.method.trim() : undefined;
      const idea = typeof q.idea === 'string' && q.idea.trim() ? q.idea.trim() : undefined;
      const strategy =
        typeof q.strategy === 'string' && q.strategy.trim()
          ? q.strategy.trim()
          : undefined;

      let hint = '';
      if (typeof q.hint === 'string' && q.hint.trim()) {
        hint = q.hint.trim();
      } else if (idea) {
        hint = idea;
      } else if (typeof q.skill === 'string' && q.skill.trim()) {
        hint = `Kỹ năng trọng tâm: ${q.skill.trim()}.`;
      } else {
        hint =
          'Đọc kỹ giả thiết, xác định điều kiện xác định (nếu có) và chọn phương pháp biến đổi phù hợp.';
      }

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

      const rawDifficulty =
        typeof q.difficulty === 'string' && q.difficulty.trim()
          ? q.difficulty.trim()
          : undefined;

      const stemImages: string[] | undefined = Array.isArray(q.stemImages)
        ? q.stemImages.filter(
            (src: unknown): src is string =>
              typeof src === 'string' &&
              (src.startsWith('data:image/') ||
                src.startsWith('https://') ||
                src.startsWith('http://'))
          )
        : undefined;

      const solutionImages: string[] | undefined = Array.isArray(q.solutionImages)
        ? q.solutionImages
            .filter(
              (src: unknown): src is string =>
                typeof src === 'string' &&
                (src.startsWith('data:image/') ||
                  src.startsWith('https://') ||
                  src.startsWith('http://'))
            )
        : undefined;

      questions.push({
        number: num,
        topic: topic || primaryTopic || 'Toán tổng hợp',
        skill: typeof q.skill === 'string' ? q.skill.trim() : undefined,
        method,
        idea,
        difficulty: mapDifficulty(q.difficulty),
        rawDifficulty,
        points: isNaN(points) ? 2.0 : points,
        content,
        imageUrl: typeof q.imageUrl === 'string' && q.imageUrl.trim() ? q.imageUrl.trim() : undefined,
        videoUrl: typeof q.videoUrl === 'string' && q.videoUrl.trim() ? q.videoUrl.trim() : undefined,
        stemImages: stemImages && stemImages.length > 0 ? stemImages : undefined,
        solutionImages: solutionImages && solutionImages.length > 0 ? solutionImages : undefined,
        hint,
        finalAnswer,
        solutionSteps,
        strategy,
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
  const topicNumber =
    typeof parsed.topicNumber === 'number' ? parsed.topicNumber : undefined;
  const codeNum =
    targetCategory === 'practice'
      ? topicNumber
        ? String(topicNumber).padStart(2, '0')
        : 'XX'
      : examNumber
      ? String(examNumber).padStart(2, '0')
      : 'XX';

  const hm = parsed.headerMeta && typeof parsed.headerMeta === 'object' ? parsed.headerMeta : {};

  const paper: ExamPaper = {
    id:
      typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : `${targetCategory}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: targetCategory,
    examNumber,
    topicNumber,
    primaryTopic: targetCategory === 'practice' ? primaryTopic : undefined,
    title: titleStr,
    subtitle:
      typeof parsed.subtitle === 'string' && parsed.subtitle.trim()
        ? parsed.subtitle.trim()
        : targetCategory === 'practice'
        ? `Luyện tập chuyên đề HSG Toán THPT · ${questions.length} câu tự luận · Thang điểm ${computedTotal.toFixed(1).replace('.', ',')}`
        : `Kỳ thi chọn HSG cấp THPT · Môn Toán · ${questions.length} câu tự luận · ${durationMinutes} phút`,
    durationMinutes,
    totalPoints:
      typeof parsed.totalPoints === 'number' && parsed.totalPoints > 0
        ? parsed.totalPoints
        : computedTotal,
    mode: parsed.mode === 'mock' ? 'mock' : 'practice',
    answersUnlocked: Boolean(parsed.answersUnlocked),
    autoUnlockAfterClose: Boolean(parsed.autoUnlockAfterClose),
    startTime:
      typeof parsed.startTime === 'string' && !Number.isNaN(Date.parse(parsed.startTime))
        ? new Date(parsed.startTime).toISOString()
        : undefined,
    endTime:
      typeof parsed.endTime === 'string' && !Number.isNaN(Date.parse(parsed.endTime))
        ? new Date(parsed.endTime).toISOString()
        : undefined,
    createdAt: new Date().toISOString().slice(0, 10),
    questionCount: questions.length,
    isLoaded: true,
    solutionsLoaded: true,
    headerMeta: {
      showOfficialHeader: hm.showOfficialHeader !== false,
      departmentLine1: String(
        hm.departmentLine1 ??
          (targetCategory === 'practice'
            ? 'TRƯỜNG TRUNG HỌC PHỔ THÔNG'
            : 'SỞ GIÁO DỤC VÀ ĐÀO TẠO')
      ),
      departmentLine2: String(
        hm.departmentLine2 ??
          (targetCategory === 'practice' ? 'NGUYỄN TRUNG TRỰC 1' : 'AN GIANG')
      ),
      examCodeLabel: String(
        hm.examCodeLabel ??
          (targetCategory === 'practice'
            ? `CHUYÊN ĐỀ ${codeNum}`
            : `ĐỀ MINH HỌA SỐ ${codeNum}`)
      ),
      pageCountLabel: String(
        hm.pageCountLabel ??
          (targetCategory === 'practice'
            ? `(Bộ đề gồm ${questions.length} câu tự luận)`
            : '(Đề thi gồm 03 trang)')
      ),
      contestTitle: String(
        hm.contestTitle ??
          (targetCategory === 'practice'
            ? 'LUYỆN TẬP CHUYÊN ĐỀ HSG THPT'
            : 'KỲ THI CHỌN HỌC SINH GIỎI CẤP THPT')
      ),
      examDate: String(
        hm.examDate ??
          (targetCategory === 'practice'
            ? primaryTopic
            : 'Khóa ngày .../.../2026')
      ),
      subjectLine: String(hm.subjectLine ?? 'Môn : TOÁN'),
      durationLine: String(
        hm.durationLine ??
          (targetCategory === 'practice'
            ? `Thang điểm ${computedTotal.toFixed(1).replace('.', ',')} · Bám sát cấu trúc tự luận`
            : `Thời gian làm bài ${durationMinutes} phút, không kể thời gian phát đề`)
      ),
    },
    questions,
  };

  return { ok: true, data: paper };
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

/** Check common LaTeX errors such as unbalanced \begin{cases}...\end{cases} or glued commands */
export function validateExamLatex(exam: ExamPaper): string[] {
  const warnings: string[] = [];

  for (const q of exam.questions) {
    const label = `Câu ${q.number}`;
    const fields: Array<{ name: string; text: string }> = [
      { name: 'đề bài', text: q.content ?? '' },
      { name: 'đáp án cuối', text: q.finalAnswer ?? '' },
      { name: 'lời giải', text: (q.solutionSteps ?? []).join('\n') },
    ];

    for (const field of fields) {
      const text = field.text;
      if (!text) continue;

      const beginCases = (text.match(/\\begin\{cases\}/g) || []).length;
      const endCases = (text.match(/\\end\{cases\}/g) || []).length;
      if (beginCases !== endCases) {
        warnings.push(
          `${label} (${field.name}): Số thẻ \\begin{cases} (${beginCases}) không khớp \\end{cases} (${endCases}).`
        );
      }

      // Check inside \begin{cases}...\end{cases} blocks for missing row breaks
      const casesBlocks = text.match(/\\begin\{cases\}[\s\S]*?\\end\{cases\}/g) || [];
      for (const block of casesBlocks) {
        const inner = block
          .replace(/\\begin\{cases\}/, '')
          .replace(/\\end\{cases\}/, '');
        if (/\s+và\s+/i.test(inner)) {
          warnings.push(
            `${label} (${field.name}): Trong \\begin{cases} còn chứa chữ "và" nối hai phương trình; hãy tách dòng bằng \\\\.`
          );
        }
        if ((inner.match(/=/g) || []).length >= 2 && !inner.includes('\\\\')) {
          warnings.push(
            `${label} (${field.name}): Hệ phương trình \\begin{cases} thiếu dấu xuống dòng \\\\ giữa các phương trình.`
          );
        }
      }

      // Check Vietnamese "và" inside display math blocks (common broken system equation pattern)
      const displayBlocks = text.match(/\$\$[\s\S]+?\$\$/g) || [];
      for (const d of displayBlocks) {
        if (/\s+và\s+/i.test(d)) {
          warnings.push(
            `${label} (${field.name}): Có chữ "và" nằm trong khối công thức $$...$$ — nên tách thành \\begin{cases} ... \\\\ ... \\end{cases}.`
          );
        }
      }

      // Check glued LaTeX commands without space/delimiter (e.g., \right\sqrt or } \sqrt missed newline)
      if (/\\[a-zA-Z]+\\(sqrt|frac|log|sin|cos|tan|cot|mathbb|left|right)\b/.test(text)) {
        const badMatch = text.match(
          /\\(?!begin|end|left|right|not|overline|underline|vec|hat|tilde|sqrt|frac|text|mathbb|mathcal|mathbf|mathrm|displaystyle|lim|sum|prod|int)[a-zA-Z]+\\(?:sqrt|frac|log|sin|cos|tan|cot|mathbb)\b/
        );
        if (badMatch) {
          warnings.push(
            `${label} (${field.name}): Phát hiện lệnh LaTeX có thể bị dính liền: "${badMatch[0]}".`
          );
        }
      }

      // Check unbalanced single "$" delimiters after removing "$$" and escaped "\$"
      const stripped = text.replace(/\\\$/g, '').replace(/\$\$/g, '');
      const dollarCount = (stripped.match(/\$/g) || []).length;
      if (dollarCount % 2 !== 0) {
        warnings.push(
          `${label} (${field.name}): Số dấu "$" không chẵn (${dollarCount}) — có công thức chưa đóng thẻ.`
        );
      }
    }
  }

  return Array.from(new Set(warnings));
}
