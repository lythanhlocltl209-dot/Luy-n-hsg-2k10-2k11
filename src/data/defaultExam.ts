import { UserAccount } from '../types';

export const DEFAULT_USERS: UserAccount[] = [
  {
    id: 'u-admin',
    username: 'admin',
    password: 'admin123',
    fullName: 'Lý Vân Phong – Giáo viên',
    role: 'admin',
    status: 'active',
    createdAt: '2026-01-01',
  },
  {
    id: 'u-hs01',
    username: 'hs01',
    password: '123456',
    fullName: 'Nguyễn Minh An',
    role: 'student',
    status: 'active',
    createdAt: '2026-01-05',
  },
  {
    id: 'u-hs02',
    username: 'hs02',
    password: '123456',
    fullName: 'Trần Hoàng Khải',
    role: 'student',
    status: 'locked',
    createdAt: '2026-01-06',
  },
];

export const STANDARD_JSON_TEMPLATE = {
  title: 'Đề minh họa Học sinh giỏi tỉnh An Giang – Đề số 26',
  subtitle: 'Kỳ thi chọn HSG cấp THPT · Môn Toán · 10 câu tự luận · 180 phút',
  examNumber: 26,
  durationMinutes: 180,
  totalPoints: 20.0,
  mode: 'practice',
  headerMeta: {
    showOfficialHeader: true,
    departmentLine1: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
    departmentLine2: 'AN GIANG',
    examCodeLabel: 'ĐỀ MINH HỌA SỐ 26',
    pageCountLabel: '(Đề thi gồm 03 trang)',
    contestTitle: 'KỲ THI CHỌN HỌC SINH GIỎI CẤP THPT',
    examDate: 'Khóa ngày 20/03/2026',
    subjectLine: 'Môn : TOÁN',
    durationLine: 'Thời gian làm bài 180 phút, không kể thời gian phát đề',
  },
  questions: [
    {
      number: 1,
      topic: 'Lượng giác',
      difficulty: 'Thông hiểu',
      points: 2.0,
      content:
        'Giải phương trình lượng giác trên $\\mathbb{R}$:\n$$2\\cos^2 x - 3\\cos x + 1 = 0.$$',
      imageUrl: '',
      hint: 'Đặt ẩn phụ $t = \\cos x$ với điều kiện $-1 \\le t \\le 1$.',
      finalAnswer: '$x = k2\\pi$ và $x = \\pm\\frac{\\pi}{3} + k2\\pi$ ($k \\in \\mathbb{Z}$)',
      solutionSteps: [
        'Đặt $t = \\cos x$, điều kiện $-1 \\le t \\le 1$.',
        'Phương trình trở thành $2t^2 - 3t + 1 = 0 \\Leftrightarrow t = 1$ hoặc $t = \\frac{1}{2}$ (đều thỏa điều kiện).',
        'Với $\\cos x = 1 \\Leftrightarrow x = k2\\pi$; với $\\cos x = \\frac{1}{2} \\Leftrightarrow x = \\pm\\frac{\\pi}{3} + k2\\pi$ ($k \\in \\mathbb{Z}$).',
      ],
      rubric: [
        { criterion: 'Đặt ẩn phụ đúng điều kiện $-1 \\le t \\le 1$.', points: 0.5 },
        { criterion: 'Giải đúng $t = 1$ hoặc $t = \\frac{1}{2}$.', points: 0.75 },
        { criterion: 'Giải và kết luận đầy đủ hai họ nghiệm.', points: 0.75 },
      ],
      extensionOrPitfall:
        'Bẫy thường gặp: Quên điều kiện $|\\cos x| \\le 1$ hoặc thiếu ký hiệu $k \\in \\mathbb{Z}$.',
    },
  ],
};
