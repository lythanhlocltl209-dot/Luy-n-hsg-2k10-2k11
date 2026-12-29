export const STANDARD_PRACTICE_TEMPLATE = {
  topicNumber: 11,
  title: 'Chuyên đề 11: Đa thức nâng cao',
  subtitle: 'Luyện tập chuyên đề HSG Toán THPT · 10 câu tự luận · Thang điểm 20,0',
  tag: 'LTL',
  type: 'essay',
  totalPoints: 20.0,
  questions: [
    {
      number: 1,
      method: 'Phương trình sai phân tuyến tính cấp 1',
      idea: 'Đặt dãy phụ $v_n = u_n - c$ để đưa về cấp số nhân.',
      hint: 'Dạng $u_{n+1} = a u_n + b$ với $a \\ne 1$.',
      difficulty: 'Dễ',
      points: 2.0,
      stem: 'Cho dãy số $(u_n)$ xác định bởi $u_1 = 2$ và $u_{n+1} = 3u_n - 4$ với mọi $n \\ge 1$. Tìm công thức số hạng tổng quát $u_n$.',
      solution:
        '- Giải $c = 3c - 4 \\Leftrightarrow c = 2$, đặt $v_n = u_n - 2$. (0,50đ)\n- Chứng minh $v_{n+1} = 3v_n$ với $v_1 = 0$ (hoặc đổi $u_1 = 3 \\Rightarrow v_1 = 1$). (0,75đ)\n- Kết luận công thức $u_n$ theo $n$. (0,75đ)',
      finalAnswer: '$u_n = 2$ (với mọi $n \\ge 1$).',
    },
  ],
};
