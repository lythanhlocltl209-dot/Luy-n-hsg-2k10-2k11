import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Filter } from 'lucide-react';
import {
  ContentCategory,
  ExamPaper,
  SubmissionRecord,
  UserAccount,
} from '../types';

interface TrackingTabProps {
  users: UserAccount[];
  exams: ExamPaper[];
  practiceSets: ExamPaper[];
  submissions: SubmissionRecord[];
}

type StatusFilter = 'all' | 'submitted' | 'in-progress' | 'not-started';
type SortKey = 'score-desc' | 'score-asc' | 'tabs-desc' | 'name-asc';

interface RowData {
  uid: string;
  username: string;
  fullName: string;
  status: 'submitted' | 'in-progress' | 'not-started';
  score: number;
  maxScore: number;
  doneCount: number;
  totalQuestions: number;
  spentSeconds: number;
  tabSwitches: number;
  submittedAt: string;
}

function formatDurationShort(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}g ${String(m).padStart(2, '0')}p`;
  return `${m}p ${String(s % 60).padStart(2, '0')}s`;
}

/** Escape CSV field and neutralize spreadsheet formula prefixes */
function escapeCsvCell(val: string | number): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const TrackingTab: React.FC<TrackingTabProps> = ({
  users,
  exams,
  practiceSets,
  submissions,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ContentCategory>(
    'all'
  );
  const availableItems = useMemo(() => {
    if (categoryFilter === 'exam') return exams;
    if (categoryFilter === 'practice') return practiceSets;
    return [...exams, ...practiceSets];
  }, [categoryFilter, exams, practiceSets]);

  const [selectedExamId, setSelectedExamId] = useState<string>(
    availableItems[0]?.id ?? ''
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('score-desc');

  const activeExam = useMemo(
    () =>
      availableItems.find((e) => e.id === selectedExamId) ?? availableItems[0],
    [availableItems, selectedExamId]
  );

  const students = useMemo(
    () => users.filter((u) => u.role === 'student'),
    [users]
  );

  const rows: RowData[] = useMemo(() => {
    if (!activeExam) return [];
    const totalQ = activeExam.questions.length || activeExam.questionCount || 0;
    const maxScore =
      activeExam.questions.length > 0
        ? activeExam.questions.reduce((s, q) => s + q.points, 0)
        : activeExam.totalPoints || 20;
    const totalDurationSec = Math.max(0, activeExam.durationMinutes) * 60;

    return students.map((student) => {
      const sub = submissions.find(
        (s) =>
          s.examId === activeExam.id &&
          (s.uid === (student.uid ?? student.id) ||
            s.username.toLowerCase() === student.username.toLowerCase())
      );

      if (!sub) {
        return {
          uid: student.id,
          username: student.username,
          fullName: student.fullName,
          status: 'not-started',
          score: 0,
          maxScore,
          doneCount: 0,
          totalQuestions: totalQ,
          spentSeconds: 0,
          tabSwitches: 0,
          submittedAt: '—',
        };
      }

      const prog = sub.progress;
      const doneCount = prog.done.length;
      const status: RowData['status'] = prog.submitted
        ? 'submitted'
        : doneCount > 0 ||
          Object.keys(prog.notes).length > 0 ||
          prog.remainingSeconds < totalDurationSec
        ? 'in-progress'
        : 'not-started';

      const spentSeconds =
        totalDurationSec > 0
          ? Math.max(0, totalDurationSec - prog.remainingSeconds)
          : prog.elapsedSeconds ?? 0;

      return {
        uid: student.id,
        username: student.username,
        fullName: student.fullName,
        status,
        score: sub.selfScore,
        maxScore,
        doneCount,
        totalQuestions: totalQ,
        spentSeconds,
        tabSwitches: prog.tabSwitchCount ?? 0,
        submittedAt: prog.submittedAt ?? '—',
      };
    });
  }, [activeExam, students, submissions]);

  const filteredRows = useMemo(() => {
    const list = rows.filter((r) =>
      statusFilter === 'all' ? true : r.status === statusFilter
    );
    return [...list].sort((a, b) => {
      if (sortKey === 'score-desc') return b.score - a.score;
      if (sortKey === 'score-asc') return a.score - b.score;
      if (sortKey === 'tabs-desc') return b.tabSwitches - a.tabSwitches;
      return a.fullName.localeCompare(b.fullName, 'vi');
    });
  }, [rows, statusFilter, sortKey]);

  const summary = useMemo(() => {
    const submitted = rows.filter((r) => r.status === 'submitted');
    const avg =
      submitted.length > 0
        ? submitted.reduce((s, r) => s + r.score, 0) / submitted.length
        : 0;
    const max =
      submitted.length > 0 ? Math.max(...submitted.map((r) => r.score)) : 0;
    return {
      submittedCount: submitted.length,
      totalStudents: rows.length,
      avgScore: avg,
      maxScore: max,
    };
  }, [rows]);

  const handleExportCsv = () => {
    if (!activeExam) return;
    const headers = [
      'Họ tên',
      'Tài khoản',
      'Trạng thái',
      'Điểm tự chấm (/20,0)',
      'Số câu xong',
      'Thời gian làm',
      'Số lần rời tab',
      'Thời điểm nộp',
    ];
    const statusLabel = (st: RowData['status']) =>
      st === 'submitted'
        ? 'Đã nộp'
        : st === 'in-progress'
        ? 'Đang làm'
        : 'Chưa làm';

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filteredRows.map((r) =>
        [
          r.fullName,
          r.username,
          statusLabel(r.status),
          r.score.toFixed(2).replace('.', ','),
          `${r.doneCount}/${r.totalQuestions}`,
          formatDurationShort(r.spentSeconds),
          r.tabSwitches,
          r.submittedAt,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    // UTF-8 BOM so Microsoft Excel renders Vietnamese diacritics properly
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = activeExam.id.replace(/[^a-zA-Z0-9_-]/g, '-');
    a.download = `bao-cao-ket-qua-${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Quick summary KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="ltl-card rounded-lg p-4 border-l-4 border-l-[#003D8E] dark:border-l-[#38BDF8]">
          <p className="text-xs font-medium text-[#334155] dark:text-slate-400">
            Sĩ số đã nộp bài
          </p>
          <p className="font-serif text-2xl font-bold text-[#003D8E] dark:text-[#7DD3FC] mt-1 tabular-nums">
            {summary.submittedCount} / {summary.totalStudents}
          </p>
        </div>

        <div className="ltl-card rounded-lg p-4 border-l-4 border-l-[#0079BC] dark:border-l-[#38BDF8]">
          <p className="text-xs font-medium text-[#334155] dark:text-slate-400">
            Điểm trung bình (tự chấm)
          </p>
          <p className="font-serif text-2xl font-bold text-[#0079BC] dark:text-[#38BDF8] mt-1 tabular-nums">
            {summary.avgScore.toFixed(2).replace('.', ',')} / 20,0
          </p>
        </div>

        <div className="ltl-card rounded-lg p-4 border-l-4 border-l-emerald-600 dark:border-l-emerald-400">
          <p className="text-xs font-medium text-[#334155] dark:text-slate-400">
            Điểm cao nhất
          </p>
          <p className="font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
            {summary.maxScore.toFixed(2).replace('.', ',')} / 20,0
          </p>
        </div>
      </div>

      {/* Filters + CSV export */}
      <section className="ltl-card rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#A0E9F8]/80 dark:border-sky-400/20">
          <div className="flex items-center gap-2 text-[#003D8E] dark:text-[#7DD3FC]">
            <Filter className="w-4 h-4" />
            <h2 className="font-serif text-lg font-bold">
              Theo dõi kết quả đội tuyển
            </h2>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!activeExam}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất báo cáo CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
              Phân loại kho
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => {
                const nextCat = e.target.value as 'all' | ContentCategory;
                setCategoryFilter(nextCat);
                const list =
                  nextCat === 'exam'
                    ? exams
                    : nextCat === 'practice'
                    ? practiceSets
                    : [...exams, ...practiceSets];
                setSelectedExamId(list[0]?.id ?? '');
              }}
              className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
            >
              <option value="all">Tất cả (Kho đề &amp; Kho luyện tập)</option>
              <option value="exam">Chỉ Kho đề</option>
              <option value="practice">Chỉ Kho luyện tập</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
              Chọn đề / chuyên đề
            </label>
            <select
              value={activeExam?.id ?? ''}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
            >
              {availableItems.map((it) => (
                <option key={it.id} value={it.id}>
                  [{it.category === 'practice' ? 'Luyện tập' : 'Đề thi'}]{' '}
                  {it.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
              Trạng thái
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="submitted">Đã nộp</option>
              <option value="in-progress">Đang làm</option>
              <option value="not-started">Chưa làm</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
              Sắp xếp
            </label>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
            >
              <option value="score-desc">Điểm cao → thấp</option>
              <option value="score-asc">Điểm thấp → cao</option>
              <option value="tabs-desc">Rời tab nhiều nhất</option>
              <option value="name-asc">Họ tên A → Z</option>
            </select>
          </div>
        </div>

        {/* Results Table */}
        <div className="overflow-x-auto pt-1">
          <table className="w-full text-xs sm:text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-[#003D8E]/40 dark:border-sky-400/30 text-left text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                <th className="py-2.5 pr-3 whitespace-nowrap">Họ tên</th>
                <th className="py-2.5 px-2 whitespace-nowrap">Tài khoản</th>
                <th className="py-2.5 px-2 whitespace-nowrap">Trạng thái</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() =>
                      setSortKey((k) =>
                        k === 'score-desc' ? 'score-asc' : 'score-desc'
                      )
                    }
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>Điểm (/20,0)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">
                  Số câu xong
                </th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">
                  Thời gian làm
                </th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setSortKey('tabs-desc')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>Rời tab</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 pl-2 text-right whitespace-nowrap">
                  Thời điểm nộp
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-[#334155] dark:text-slate-400"
                  >
                    Chưa có học sinh nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr
                    key={r.uid}
                    className="border-b border-[#A0E9F8]/60 dark:border-sky-400/15 last:border-b-0"
                  >
                    <td className="py-3 pr-3 font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                      {r.fullName}
                    </td>
                    <td className="py-3 px-2 font-mono text-[#003D8E] dark:text-[#7DD3FC] whitespace-nowrap">
                      {r.username}
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap font-semibold">
                      {r.status === 'submitted' ? (
                        <span className="text-emerald-700 dark:text-emerald-300">
                          Đã nộp
                        </span>
                      ) : r.status === 'in-progress' ? (
                        <span className="text-[#0079BC] dark:text-[#38BDF8]">
                          Đang làm
                        </span>
                      ) : (
                        <span className="text-[#334155]/75 dark:text-slate-400">
                          Chưa làm
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right font-bold italic text-[#003D8E] dark:text-[#7DD3FC] tabular-nums whitespace-nowrap">
                      {r.score.toFixed(2).replace('.', ',')}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#334155] dark:text-slate-300 whitespace-nowrap">
                      {r.doneCount}/{r.totalQuestions}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums text-[#334155] dark:text-slate-300 whitespace-nowrap">
                      {r.spentSeconds > 0
                        ? formatDurationShort(r.spentSeconds)
                        : '—'}
                    </td>
                    <td
                      className={`py-3 px-2 text-right tabular-nums whitespace-nowrap font-semibold ${
                        r.tabSwitches > 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-[#334155] dark:text-slate-400'
                      }`}
                    >
                      {r.tabSwitches}
                    </td>
                    <td className="py-3 pl-2 text-right text-[#334155] dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {r.submittedAt}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
