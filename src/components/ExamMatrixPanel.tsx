import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ExamPaper } from '../types';

interface ExamMatrixPanelProps {
  exam: ExamPaper;
}

export const ExamMatrixPanel: React.FC<ExamMatrixPanelProps> = ({ exam }) => {
  const stats = useMemo(() => {
    const byTopic = new Map<
      string,
      { topic: string; count: number; points: number; core: number; hard: number }
    >();
    let totalPoints = 0;
    let corePoints = 0;
    let coreCount = 0;
    let hardPoints = 0;
    let hardCount = 0;

    for (const q of exam.questions) {
      totalPoints += q.points;
      const isHard = q.difficulty === 'Vận dụng cao / Phân loại HSG';
      if (isHard) {
        hardPoints += q.points;
        hardCount += 1;
      } else {
        corePoints += q.points;
        coreCount += 1;
      }

      const prev = byTopic.get(q.topic) ?? {
        topic: q.topic,
        count: 0,
        points: 0,
        core: 0,
        hard: 0,
      };
      prev.count += 1;
      prev.points = Number((prev.points + q.points).toFixed(2));
      if (isHard) prev.hard += 1;
      else prev.core += 1;
      byTopic.set(q.topic, prev);
    }

    totalPoints = Number(totalPoints.toFixed(2));
    corePoints = Number(corePoints.toFixed(2));
    hardPoints = Number(hardPoints.toFixed(2));

    const corePct = totalPoints > 0 ? Math.round((corePoints / totalPoints) * 100) : 0;
    const hardPct = totalPoints > 0 ? 100 - corePct : 0;
    const diffFrom20 = Number((totalPoints - 20).toFixed(2));

    return {
      rows: Array.from(byTopic.values()),
      totalPoints,
      corePoints,
      coreCount,
      corePct,
      hardPoints,
      hardCount,
      hardPct,
      isExact20: Math.abs(diffFrom20) < 0.001,
      diffFrom20,
    };
  }, [exam]);

  return (
    <div className="ltl-card rounded-lg p-5 sm:p-6 space-y-4 font-sans">
      <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-base sm:text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
            Ma trận phân tích đề: {exam.title}
          </h3>
          <p className="text-xs text-[#334155] dark:text-slate-400 mt-0.5 tabular-nums">
            {exam.questions.length} câu hỏi · Tổng điểm cộng dồn:{' '}
            <strong className={stats.isExact20 ? 'text-[#003D8E] dark:text-[#7DD3FC]' : 'text-rose-700 dark:text-rose-300'}>
              {stats.totalPoints.toFixed(2).replace('.', ',')} điểm
            </strong>
          </p>
        </div>

        {stats.isExact20 ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            <span>Đạt chuẩn thang điểm 20,0</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-300 dark:border-rose-500/50 bg-rose-50/95 dark:bg-rose-950/60 text-xs font-semibold text-rose-800 dark:text-rose-200 tabular-nums">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Cảnh báo: Tổng điểm khác 20,0 ({stats.diffFrom20 > 0 ? '+' : ''}
              {stats.diffFrom20.toFixed(2).replace('.', ',')} điểm)
            </span>
          </div>
        )}
      </div>

      {/* 2-tier difficulty breakdown */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-medium text-[#0079BC] dark:text-[#38BDF8]">
            Lấy điểm chắc chắn: {stats.coreCount} câu · {stats.corePoints.toFixed(1).replace('.', ',')} đ ({stats.corePct}%)
          </span>
          <span className="font-medium text-[#B45309] dark:text-amber-300">
            Vận dụng cao / Phân loại HSG: {stats.hardCount} câu · {stats.hardPoints.toFixed(1).replace('.', ',')} đ ({stats.hardPct}%)
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700 flex">
          <div
            className="bg-[#0079BC] dark:bg-[#38BDF8] h-full"
            style={{ width: `${stats.corePct}%` }}
          />
          <div
            className="bg-amber-500 dark:bg-amber-400 h-full"
            style={{ width: `${stats.hardPct}%` }}
          />
        </div>
      </div>

      {/* Topic matrix table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-[13px] border-collapse">
          <thead>
            <tr className="border-b border-[#003D8E]/40 dark:border-sky-400/30 text-left text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
              <th className="py-2 pr-3">Chuyên đề</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">Số câu</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">Cơ bản</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">VDC/HSG</th>
              <th className="py-2 pl-2 text-right whitespace-nowrap">Tổng điểm</th>
            </tr>
          </thead>
          <tbody>
            {stats.rows.map((r) => (
              <tr
                key={r.topic}
                className="border-b border-[#A0E9F8]/60 dark:border-sky-400/15 last:border-b-0 tabular-nums"
              >
                <td className="py-2 pr-3 font-medium text-[#0F172A] dark:text-slate-100">
                  {r.topic}
                </td>
                <td className="py-2 px-2 text-right text-[#334155] dark:text-slate-300">
                  {r.count}
                </td>
                <td className="py-2 px-2 text-right text-[#0079BC] dark:text-[#38BDF8]">
                  {r.core}
                </td>
                <td className="py-2 px-2 text-right text-[#B45309] dark:text-amber-300">
                  {r.hard}
                </td>
                <td className="py-2 pl-2 text-right font-bold italic text-[#003D8E] dark:text-[#7DD3FC]">
                  {r.points.toFixed(2).replace('.', ',')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
