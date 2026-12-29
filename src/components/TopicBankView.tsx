import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  Filter,
  Flag,
  History,
  Lock,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import {
  BRAND_NAME,
  computeExamSelfScore,
  computeQuestionRubricMax,
  computeQuestionSelfScore,
  ContentCategory,
  ExamPaper,
  QuestionItem,
  StudentExamProgress,
  ThemeMode,
  UserAccount,
} from '../types';
import { formatVnScore } from '../utils/examParser';
import { MathText } from './MathText';
import { QuestionCard } from './QuestionCard';

interface TopicBankViewProps {
  user: UserAccount;
  exams: ExamPaper[];
  practiceSets: ExamPaper[];
  examProgressMap: Record<string, StudentExamProgress>;
  practiceProgressMap: Record<string, StudentExamProgress>;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onUpdateProgress: (
    category: ContentCategory,
    itemId: string,
    next: StudentExamProgress
  ) => void;
  onOpenItem: (category: ContentCategory, itemId: string) => void;
  onBack: () => void;
}

type BankStatusFilter = 'all' | 'flagged' | 'not-full';
type BankTab = 'bank' | 'history';

interface AggregatedEntry {
  exam: ExamPaper;
  question: QuestionItem;
  progress: StudentExamProgress;
  isFlagged: boolean;
  isDone: boolean;
  selfScore: number;
  maxScore: number;
  solutionsLocked: boolean;
}

export const TopicBankView: React.FC<TopicBankViewProps> = ({
  user,
  exams,
  practiceSets,
  examProgressMap,
  practiceProgressMap,
  theme,
  onToggleTheme,
  onUpdateProgress,
  onOpenItem,
  onBack,
}) => {
  const [subTab, setSubTab] = useState<BankTab>('bank');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<BankStatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const isAdmin = user.role === 'admin';
  const allItems = useMemo(() => [...exams, ...practiceSets], [exams, practiceSets]);

  const getProgressFor = (item: ExamPaper): StudentExamProgress => {
    const map = item.category === 'practice' ? practiceProgressMap : examProgressMap;
    return (
      map[item.id] ?? {
        done: [],
        flagged: [],
        notes: {},
        selfGrade: {},
        understanding: {},
        tabSwitchCount: 0,
        submitted: false,
        remainingSeconds: item.durationMinutes * 60,
        elapsedSeconds: 0,
      }
    );
  };

  const entries = useMemo<AggregatedEntry[]>(() => {
    const list: AggregatedEntry[] = [];
    for (const exam of allItems) {
      const prog = getProgressFor(exam);
      const locked =
        exam.category === 'exam' &&
        exam.mode === 'mock' &&
        !exam.answersUnlocked &&
        !prog.submitted;

      for (const question of exam.questions) {
        const checked = prog.selfGrade[question.number] ?? [];
        const selfScore = computeQuestionSelfScore(question, checked);
        const maxScore = computeQuestionRubricMax(question);
        list.push({
          exam,
          question,
          progress: prog,
          isFlagged: prog.flagged.includes(question.number),
          isDone: prog.done.includes(question.number),
          selfScore,
          maxScore,
          solutionsLocked: locked,
        });
      }
    }
    return list;
  }, [allItems, examProgressMap, practiceProgressMap]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => set.add(e.question.topic));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((item) => {
      if (topicFilter !== 'ALL' && item.question.topic !== topicFilter) return false;
      if (statusFilter === 'flagged' && !item.isFlagged) return false;
      if (statusFilter === 'not-full' && item.selfScore >= item.maxScore - 0.001) {
        return false;
      }
      if (q) {
        const hay = `${item.exam.title} ${item.question.topic} ${item.question.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, topicFilter, statusFilter, searchTerm]);

  const submittedHistory = useMemo(() => {
    return allItems
      .map((ex) => {
        const map = ex.category === 'practice' ? practiceProgressMap : examProgressMap;
        const prog = map[ex.id];
        if (!prog || (!prog.submitted && Object.keys(prog.selfGrade).length === 0)) {
          return null;
        }
        const selfTotal = computeExamSelfScore(ex, prog.selfGrade);
        const examTotal = ex.questions.reduce((s, q) => s + q.points, 0);
        return { exam: ex, progress: prog, selfTotal, examTotal };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [allItems, examProgressMap, practiceProgressMap]);

  const flaggedTotal = entries.filter((e) => e.isFlagged).length;

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      {/* Running header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm ltl-header-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-4">
          <div className="text-[13px] sm:text-[15px] font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
            ▸ Kho chuyên đề & Sổ tay xem lại
          </div>
          <div className="text-[13px] sm:text-[15px] font-bold text-[#0079BC] dark:text-[#38BDF8] whitespace-nowrap shrink-0">
            {BRAND_NAME}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5 font-sans">
        {/* Navigation & view switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs sm:text-sm font-semibold text-[#003D8E] dark:text-[#7DD3FC] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-md bg-[#E0F8FA]/80 dark:bg-slate-800/90 border border-[#A0E9F8] dark:border-sky-400/25">
              <button
                type="button"
                onClick={() => setSubTab('bank')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  subTab === 'bank'
                    ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                    : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700'
                }`}
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span>Kho câu hỏi ({entries.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('history')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  subTab === 'history'
                    ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                    : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Lịch sử điểm ({submittedHistory.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 text-[#003D8E] dark:text-[#7DD3FC] hover:bg-[#E0F8FA] dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển chế độ tối'}
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {subTab === 'bank' ? (
          <>
            {/* Filter bar */}
            <section className="ltl-card rounded-lg p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#A0E9F8]/70 dark:border-sky-400/20">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                  <Filter className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8]" />
                  <span>Lọc tổng hợp từ {exams.length} đề thi &amp; {practiceSets.length} bộ luyện tập</span>
                </div>
                <div className="text-xs text-[#334155] dark:text-slate-300 tabular-nums">
                  Hiển thị <strong>{filtered.length}</strong>/{entries.length} câu · Đánh dấu xem lại: <strong>{flaggedTotal}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm đề, chuyên đề..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/85 dark:bg-slate-800/80 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500"
                  />
                </div>

                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/85 dark:bg-slate-800/80 text-[#003D8E] dark:text-slate-100 font-medium"
                >
                  <option value="ALL">Tất cả chuyên đề</option>
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as BankStatusFilter)
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/85 dark:bg-slate-800/80 text-[#003D8E] dark:text-slate-100 font-medium"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="flagged">Đã đánh dấu xem lại</option>
                  <option value="not-full">Chưa tự chấm tối đa</option>
                </select>
              </div>
            </section>

            {/* Aggregated results */}
            {filtered.length === 0 ? (
              <div className="ltl-card rounded-lg p-10 text-center text-sm text-[#334155] dark:text-slate-300">
                Không tìm thấy câu hỏi nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="space-y-4">
                {filtered.map((entry) => {
                  const itemKey = `${entry.exam.id}-${entry.question.number}`;
                  const isOpen = expandedKey === itemKey;

                  if (isOpen) {
                    return (
                      <div key={itemKey} className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <button
                            type="button"
                            onClick={() => setExpandedKey(null)}
                            className="text-xs font-semibold text-[#0079BC] dark:text-[#38BDF8] hover:underline cursor-pointer"
                          >
                            Thu gọn câu này
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenItem(entry.exam.category, entry.exam.id)}
                            className="text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                          >
                            {entry.exam.category === 'practice' ? 'Mở bộ luyện tập →' : 'Mở toàn bộ đề gốc →'}
                          </button>
                        </div>
                        <QuestionCard
                          question={entry.question}
                          isDone={entry.isDone}
                          isFlagged={entry.isFlagged}
                          note={entry.progress.notes[entry.question.number] ?? ''}
                          checkedRubricIndices={
                            entry.progress.selfGrade[entry.question.number] ?? []
                          }
                          solutionsLocked={entry.solutionsLocked}
                          isSubmitted={entry.progress.submitted}
                          isPracticeSet={entry.exam.category === 'practice'}
                          understanding={entry.progress.understanding?.[entry.question.number]}
                          onChangeUnderstanding={
                            entry.exam.category === 'practice'
                              ? (level) => {
                                  const nextMap = { ...(entry.progress.understanding ?? {}) };
                                  if (nextMap[entry.question.number] === level) {
                                    delete nextMap[entry.question.number];
                                  } else {
                                    nextMap[entry.question.number] = level;
                                  }
                                  onUpdateProgress(entry.exam.category, entry.exam.id, {
                                    ...entry.progress,
                                    understanding: nextMap,
                                  });
                                }
                              : undefined
                          }
                          isAdminPreview={isAdmin}
                          sourceLabel={entry.exam.title}
                          onRequestSubmit={() =>
                            onOpenItem(entry.exam.category, entry.exam.id)
                          }
                          onToggleDone={() => {
                            const exists = entry.progress.done.includes(
                              entry.question.number
                            );
                            const done = exists
                              ? entry.progress.done.filter(
                                  (n) => n !== entry.question.number
                                )
                              : [...entry.progress.done, entry.question.number];
                            onUpdateProgress(entry.exam.category, entry.exam.id, {
                              ...entry.progress,
                              done,
                            });
                          }}
                          onToggleFlag={() => {
                            const exists = entry.progress.flagged.includes(
                              entry.question.number
                            );
                            const flagged = exists
                              ? entry.progress.flagged.filter(
                                  (n) => n !== entry.question.number
                                )
                              : [...entry.progress.flagged, entry.question.number];
                            onUpdateProgress(entry.exam.category, entry.exam.id, {
                              ...entry.progress,
                              flagged,
                            });
                          }}
                          onChangeNote={(val) => {
                            onUpdateProgress(entry.exam.category, entry.exam.id, {
                              ...entry.progress,
                              notes: {
                                ...entry.progress.notes,
                                [entry.question.number]: val,
                              },
                            });
                          }}
                          onToggleRubricItem={(rIdx) => {
                            const current =
                              entry.progress.selfGrade[entry.question.number] ??
                              [];
                            const nextArr = current.includes(rIdx)
                              ? current.filter((i) => i !== rIdx)
                              : [...current, rIdx];
                            onUpdateProgress(entry.exam.category, entry.exam.id, {
                              ...entry.progress,
                              selfGrade: {
                                ...entry.progress.selfGrade,
                                [entry.question.number]: nextArr,
                              },
                            });
                          }}
                          onSetAllRubricItems={(indices) => {
                            onUpdateProgress(entry.exam.category, entry.exam.id, {
                              ...entry.progress,
                              selfGrade: {
                                ...entry.progress.selfGrade,
                                [entry.question.number]: indices,
                              },
                            });
                          }}
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={itemKey}
                      className="ltl-card rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#0079BC] dark:hover:border-[#38BDF8] transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#334155] dark:text-slate-300">
                          <span className="font-semibold text-[#0079BC] dark:text-[#38BDF8]">
                            {entry.exam.title}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                            {entry.question.topic}
                          </span>
                          {entry.isFlagged && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                                <Flag className="w-3 h-3" fill="currentColor" />
                                Xem lại
                              </span>
                            </>
                          )}
                          {!entry.progress.submitted && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300 font-medium">
                                <Lock className="w-3 h-3" />
                                {entry.solutionsLocked && !isAdmin
                                  ? 'Đề đang khóa đáp án'
                                  : 'Chưa nộp đề'}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="font-serif text-[14.5px] leading-relaxed text-[#0F172A] dark:text-slate-100 line-clamp-2">
                          <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC] mr-1.5">
                            Câu {entry.question.number}:[LTL]
                          </span>
                          <span className="font-bold italic text-[#0079BC] dark:text-[#38BDF8] mr-1.5 tabular-nums">
                            {formatVnScore(entry.question.points)}
                          </span>
                          <MathText text={entry.question.content.split('\n')[0]} />
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right tabular-nums">
                          <p className="text-[11px] text-[#334155] dark:text-slate-400">
                            Tự chấm
                          </p>
                          <p className="text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                            {entry.progress.submitted
                              ? `${entry.selfScore.toFixed(2).replace('.', ',')} / ${entry.maxScore.toFixed(2).replace('.', ',')}`
                              : 'Sau khi nộp'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedKey(itemKey)}
                          className="px-3.5 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] dark:hover:bg-[#0369A1] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Mở câu hỏi
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* Self-Graded Submission History Tab */
          <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
            <div className="pb-2.5 border-b border-[#A0E9F8]/70 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                Lịch sử nộp bài & Điểm tự chấm ({user.fullName})
              </h2>
              <span className="text-xs text-[#334155] dark:text-slate-400">
                Tính tự động theo biểu điểm 0,25đ bạn đã tick
              </span>
            </div>

            {submittedHistory.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#334155] dark:text-slate-300">
                Chưa có đề nào được nộp hoặc tự chấm điểm. Hãy hoàn thành bài làm và tick biểu điểm để lưu lịch sử.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#003D8E]/40 dark:border-sky-400/30 text-left text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                      <th className="py-2.5 pr-3">Đề thi</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Trạng thái</th>
                      <th className="py-2.5 px-2 whitespace-nowrap text-right">Hoàn thành</th>
                      <th className="py-2.5 px-2 whitespace-nowrap text-right">Rời tab</th>
                      <th className="py-2.5 px-2 whitespace-nowrap text-right">Điểm tự chấm</th>
                      <th className="py-2.5 pl-2 text-right whitespace-nowrap">Mở</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submittedHistory.map(({ exam, progress, selfTotal, examTotal }) => (
                      <tr
                        key={exam.id}
                        className="border-b border-[#A0E9F8]/60 dark:border-sky-400/15 last:border-b-0 text-xs sm:text-[13px]"
                      >
                        <td className="py-3 pr-3">
                          <p className="font-serif font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                            {exam.title}
                          </p>
                          <p className="text-[11px] text-[#334155] dark:text-slate-400">
                            {exam.mode === 'mock' ? 'Thi thử' : 'Luyện tập'}
                            {progress.submittedAt
                              ? ` · Nộp lúc ${progress.submittedAt}`
                              : ''}
                          </p>
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              progress.submitted
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-[#0079BC] dark:text-[#38BDF8]'
                            }`}
                          >
                            {progress.submitted ? 'Đã nộp bài' : 'Đang tự chấm'}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-[#334155] dark:text-slate-300">
                          {progress.done.length}/{exam.questions.length}
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums">
                          <span
                            className={
                              progress.tabSwitchCount > 0
                                ? 'font-semibold text-amber-700 dark:text-amber-300'
                                : 'text-[#334155] dark:text-slate-400'
                            }
                          >
                            {progress.tabSwitchCount} lần
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right font-bold italic text-[#003D8E] dark:text-[#7DD3FC] tabular-nums whitespace-nowrap">
                          {selfTotal.toFixed(2).replace('.', ',')} /{' '}
                          {examTotal.toFixed(1).replace('.', ',')}
                        </td>
                        <td className="py-3 pl-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenItem(exam.category, exam.id)}
                            className="px-2.5 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-[#003D8E] dark:text-[#7DD3FC] hover:bg-[#E0F8FA] dark:hover:bg-slate-700 font-semibold text-xs cursor-pointer"
                          >
                            {exam.category === 'practice' ? 'Luyện tiếp' : 'Xem đề'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="mt-auto border-t border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/75 dark:bg-[#0B1220]/80 backdrop-blur-xs font-serif">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between text-xs sm:text-sm">
          <span className="italic text-[#0079BC] dark:text-[#38BDF8]">{BRAND_NAME}</span>
          <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC]">
            Kho chuyên đề & Lịch sử học tập
          </span>
        </div>
      </footer>
    </div>
  );
};
