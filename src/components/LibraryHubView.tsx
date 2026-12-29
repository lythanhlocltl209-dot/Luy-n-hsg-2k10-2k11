import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  Lock,
  LogOut,
  Moon,
  Search,
  Settings,
  Sun,
  Unlock,
} from 'lucide-react';
import {
  BRAND_NAME,
  computeExamSelfScore,
  ContentCategory,
  ExamPaper,
  StudentExamProgress,
  ThemeMode,
  UserAccount,
} from '../types';
import { formatScheduleVi, getExamScheduleState } from '../utils/schedule';
import { BrandMark } from './BrandMark';

interface LibraryHubViewProps {
  user: UserAccount;
  activeTab: ContentCategory;
  onChangeTab: (tab: ContentCategory) => void;
  exams: ExamPaper[];
  practiceSets: ExamPaper[];
  examProgressMap: Record<string, StudentExamProgress>;
  practiceProgressMap: Record<string, StudentExamProgress>;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenItem: (category: ContentCategory, id: string) => void;
  onOpenTopicBank: () => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

type PracticeStatusFilter = 'all' | 'not-started' | 'in-progress' | 'completed';

export const LibraryHubView: React.FC<LibraryHubViewProps> = ({
  user,
  activeTab,
  onChangeTab,
  exams,
  practiceSets,
  examProgressMap,
  practiceProgressMap,
  theme,
  onToggleTheme,
  onOpenItem,
  onOpenTopicBank,
  onOpenAdmin,
  onLogout,
}) => {
  const [practiceTopic, setPracticeTopic] = useState<string>('ALL');
  const [practiceStatus, setPracticeStatus] =
    useState<PracticeStatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const isAdmin = user.role === 'admin';

  const practiceTopics = useMemo(() => {
    const set = new Set<string>();
    practiceSets.forEach((p) => {
      if (p.primaryTopic) set.add(p.primaryTopic);
      p.questions.forEach((q) => {
        if (q.topic) set.add(q.topic);
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [practiceSets]);

  const filteredExams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return exams;
    return exams.filter((ex) =>
      `${ex.title} ${ex.subtitle ?? ''} ${ex.headerMeta.examCodeLabel}`
        .toLowerCase()
        .includes(q)
    );
  }, [exams, searchTerm]);

  const filteredPractice = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return practiceSets.filter((item) => {
      const prog = practiceProgressMap[item.id];
      const doneCount = prog?.done.length ?? 0;
      const totalCount = item.questions.length;

      if (practiceTopic !== 'ALL') {
        const matchesPrimary = item.primaryTopic === practiceTopic;
        const matchesQuestion = item.questions.some(
          (qu) => qu.topic === practiceTopic
        );
        if (!matchesPrimary && !matchesQuestion) return false;
      }

      const isSubmitted = Boolean(prog?.submitted);
      if (practiceStatus === 'not-started' && (doneCount > 0 || isSubmitted)) {
        return false;
      }
      if (
        practiceStatus === 'in-progress' &&
        (isSubmitted || doneCount === 0)
      ) {
        return false;
      }
      if (practiceStatus === 'completed' && !isSubmitted) {
        return false;
      }

      if (q) {
        const hay = `${item.title} ${item.subtitle ?? ''} ${item.primaryTopic ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    practiceSets,
    practiceProgressMap,
    practiceTopic,
    practiceStatus,
    searchTerm,
  ]);

  const handleTabSwitch = (next: ContentCategory) => {
    onChangeTab(next);
    setSearchTerm('');
  };

  return (
    <div className="min-h-screen flex flex-col relative z-10 font-sans">
      {/* Running fixed top header with single 1pt #003D8E rule */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm ltl-header-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-4 font-serif">
          <div className="text-[13px] sm:text-[15px] font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
            ▸ {activeTab === 'exam' ? 'Kho đề thi HSG Toán' : 'Kho luyện tập theo chuyên đề'}
          </div>
          <BrandMark size="sm" />
        </div>
      </header>

      {/* Desktop Primary Navigation Bar directly under header */}
      <div className="hidden md:block border-b border-[#A0E9F8]/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0B1220]/70 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
          <nav className="flex items-center gap-1" aria-label="Điều hướng chính">
            <button
              type="button"
              onClick={() => handleTabSwitch('exam')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'exam'
                  ? 'border-[#003D8E] dark:border-[#38BDF8] text-[#003D8E] dark:text-[#7DD3FC]'
                  : 'border-transparent text-[#334155] dark:text-slate-400 hover:text-[#003D8E] dark:hover:text-slate-200'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Kho đề ({exams.length})</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabSwitch('practice')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'practice'
                  ? 'border-[#003D8E] dark:border-[#38BDF8] text-[#003D8E] dark:text-[#7DD3FC]'
                  : 'border-transparent text-[#334155] dark:text-slate-400 hover:text-[#003D8E] dark:hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Kho luyện tập ({practiceSets.length})</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border-b-2 border-transparent text-[#0079BC] dark:text-[#38BDF8] hover:text-[#003D8E] dark:hover:text-[#7DD3FC] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-4 h-4" />
                <span>Quản trị</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-[#334155] dark:text-slate-300 hidden lg:inline mr-1">
              Xin chào, <strong className="text-[#003D8E] dark:text-[#7DD3FC]">{user.fullName}</strong>
            </span>

            <button
              type="button"
              onClick={onOpenTopicBank}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer whitespace-nowrap"
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span>Sổ tay &amp; Lịch sử</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
              title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển chế độ tối'}
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:border-rose-300 text-xs font-medium text-[#334155] dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer whitespace-nowrap"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8 space-y-6">
        {/* Compact Mobile top utility bar */}
        <div className="md:hidden flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
              {user.fullName}
            </p>
            <p className="text-[11px] text-[#334155] dark:text-slate-400">
              {user.role === 'admin' ? 'Giáo viên / Quản trị' : 'Học sinh'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenTopicBank}
              className="p-2 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
              title="Sổ tay & Lịch sử"
              aria-label="Sổ tay & Lịch sử"
            >
              <BookOpenCheck className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 text-[#334155] dark:text-slate-300 cursor-pointer"
              aria-label="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section Heading & Filters */}
        <section className="ltl-card rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                {activeTab === 'exam' ? 'Kho đề thi HSG' : 'Kho luyện tập chuyên đề'}
              </h1>
              <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-300 mt-1">
                {activeTab === 'exam'
                  ? 'Đề thi tổng hợp chuẩn cấu trúc 10 câu tự luận, 180 phút, thang điểm 20,0.'
                  : 'Bộ đề luyện tập theo chuyên đề, cùng mô hình làm bài – nộp bài – tự chấm 0,25đ như Kho đề.'}
              </p>
            </div>
            <div className="text-xs font-semibold text-[#0079BC] dark:text-[#38BDF8] tabular-nums whitespace-nowrap">
              {activeTab === 'exam'
                ? `${filteredExams.length} đề thi`
                : `${filteredPractice.length} bộ luyện tập`}
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              activeTab === 'practice' ? 'sm:grid-cols-3' : 'sm:max-w-md'
            }`}
          >
            <div className="relative">
              <Search className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  activeTab === 'exam'
                    ? 'Tìm tên đề thi, mã đề...'
                    : 'Tìm tên bộ bài, chuyên đề...'
                }
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-[13px] rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/85 dark:bg-slate-800/80 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500"
              />
            </div>

            {activeTab === 'practice' && (
              <>
                <div className="relative">
                  <Filter className="w-3.5 h-3.5 text-[#0079BC] dark:text-[#38BDF8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={practiceTopic}
                    onChange={(e) => setPracticeTopic(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs sm:text-[13px] rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/85 dark:bg-slate-800/80 text-[#003D8E] dark:text-slate-100 font-medium"
                  >
                    <option value="ALL">Tất cả chuyên đề</option>
                    {practiceTopics.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={practiceStatus}
                  onChange={(e) =>
                    setPracticeStatus(e.target.value as PracticeStatusFilter)
                  }
                  className="w-full px-3 py-2 text-xs sm:text-[13px] rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/85 dark:bg-slate-800/80 text-[#003D8E] dark:text-slate-100 font-medium"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="not-started">Chưa bắt đầu</option>
                  <option value="in-progress">Đang luyện tập</option>
                  <option value="completed">Đã hoàn thành</option>
                </select>
              </>
            )}
          </div>
        </section>

        {/* Card Grid — KHO ĐỀ */}
        {activeTab === 'exam' &&
          (filteredExams.length === 0 ? (
            <div className="ltl-card rounded-lg p-10 text-center text-sm text-[#334155] dark:text-slate-300">
              Không tìm thấy đề thi nào phù hợp.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredExams.map((ex) => {
                const prog = examProgressMap[ex.id];
                const doneCount = prog?.done.length ?? 0;
                const totalQ = ex.questionCount ?? (ex.questions.length || 10);
                const isSubmitted = Boolean(prog?.submitted);
                const selfScore =
                  ex.questions.length > 0
                    ? computeExamSelfScore(ex, prog?.selfGrade)
                    : 0;
                const pct =
                  totalQ > 0 ? Math.round((doneCount / totalQ) * 100) : 0;
                const isMock = ex.mode === 'mock';
                const sched = getExamScheduleState(ex);

                return (
                  <article
                    key={ex.id}
                    className="ltl-card rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-[#0079BC] dark:hover:border-[#38BDF8] transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0079BC] dark:text-[#38BDF8]">
                          {ex.headerMeta.examCodeLabel || 'ĐỀ THI HSG'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#334155] dark:text-slate-300">
                          {isMock ? (
                            <>
                              <Lock className="w-3 h-3 text-amber-700 dark:text-amber-300" />
                              <span className="text-amber-700 dark:text-amber-300">
                                Thi thử
                              </span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3 h-3 text-[#0079BC] dark:text-[#38BDF8]" />
                              <span>Luyện tập</span>
                            </>
                          )}
                        </span>
                      </div>

                      <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC] leading-snug">
                        {ex.title}
                      </h2>

                      {sched.phase !== 'none' && (
                        <p
                          className={`text-[11px] font-medium ${
                            sched.phase === 'upcoming'
                              ? 'text-amber-700 dark:text-amber-300'
                              : sched.phase === 'closed'
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {sched.phase === 'upcoming'
                            ? `Mở lúc: ${formatScheduleVi(ex.startTime)}`
                            : sched.phase === 'closed'
                            ? `Đã đóng: ${formatScheduleVi(ex.endTime)}${sched.autoUnlocked ? ' (đã mở ĐA)' : ''}`
                            : `Đang mở${ex.endTime ? ` đến ${formatScheduleVi(ex.endTime)}` : ''}`}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#334155] dark:text-slate-300 tabular-nums">
                        <span>{totalQ} câu tự luận</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {ex.durationMinutes} phút
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold italic text-[#0079BC] dark:text-[#38BDF8]">
                          {ex.totalPoints.toFixed(1).replace('.', ',')} điểm
                        </span>
                      </div>

                      {/* Clean horizontal progress bar */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] text-[#334155] dark:text-slate-400 tabular-nums">
                          <span>
                            Tiến độ: {doneCount}/{totalQ} câu ({pct}%)
                          </span>
                          {isSubmitted && ex.questions.length > 0 && (
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              Tự chấm: {selfScore.toFixed(1).replace('.', ',')} đ
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E0F8FA] dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-[#003D8E] dark:bg-[#38BDF8] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#A0E9F8]/60 dark:border-sky-400/20 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#334155] dark:text-slate-400 inline-flex items-center gap-1">
                        {isSubmitted ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Đã nộp bài</span>
                          </>
                        ) : doneCount > 0 ? (
                          <span>Đang làm dở</span>
                        ) : (
                          <span>Chưa làm</span>
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={() => onOpenItem('exam', ex.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] dark:hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <span>{isSubmitted ? 'Xem lại bài' : 'Vào làm bài'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ))}

        {/* Card Grid — KHO LUYỆN TẬP */}
        {activeTab === 'practice' &&
          (filteredPractice.length === 0 ? (
            <div className="ltl-card rounded-lg p-10 text-center text-sm text-[#334155] dark:text-slate-300">
              Không tìm thấy bộ luyện tập nào khớp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredPractice.map((item) => {
                const prog = practiceProgressMap[item.id];
                const doneCount = prog?.done.length ?? 0;
                const totalQ = item.questionCount ?? (item.questions.length || 10);
                const isSubmitted = Boolean(prog?.submitted);
                const masteredCount = Object.values(
                  prog?.understanding ?? {}
                ).filter((v) => v === 'mastered').length;
                const selfScore =
                  item.questions.length > 0
                    ? computeExamSelfScore(item, prog?.selfGrade)
                    : 0;
                const pct =
                  totalQ > 0 ? Math.round((doneCount / totalQ) * 100) : 0;
                const isMock = item.mode === 'mock';
                const sched = getExamScheduleState(item);

                return (
                  <article
                    key={item.id}
                    className="ltl-card rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-[#0079BC] dark:hover:border-[#38BDF8] transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0079BC] dark:text-[#38BDF8]">
                          {item.headerMeta.examCodeLabel || item.primaryTopic || 'Chuyên đề'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#334155] dark:text-slate-300">
                          {isMock ? (
                            <>
                              <Lock className="w-3 h-3 text-amber-700 dark:text-amber-300" />
                              <span className="text-amber-700 dark:text-amber-300">
                                Thi thử
                              </span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3 h-3 text-[#0079BC] dark:text-[#38BDF8]" />
                              <span>Luyện tập</span>
                            </>
                          )}
                        </span>
                      </div>

                      <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC] leading-snug">
                        {item.title}
                      </h2>

                      {item.subtitle && (
                        <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                          {item.subtitle}
                        </p>
                      )}

                      {sched.phase !== 'none' && (
                        <p
                          className={`text-[11px] font-medium ${
                            sched.phase === 'upcoming'
                              ? 'text-amber-700 dark:text-amber-300'
                              : sched.phase === 'closed'
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {sched.phase === 'upcoming'
                            ? `Mở lúc: ${formatScheduleVi(item.startTime)}`
                            : sched.phase === 'closed'
                            ? `Đã đóng: ${formatScheduleVi(item.endTime)}${sched.autoUnlocked ? ' (đã mở ĐA)' : ''}`
                            : `Đang mở${item.endTime ? ` đến ${formatScheduleVi(item.endTime)}` : ''}`}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#334155] dark:text-slate-300 tabular-nums">
                        <span>{totalQ} câu tự luận</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.durationMinutes} phút
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold italic text-[#0079BC] dark:text-[#38BDF8]">
                          {item.totalPoints.toFixed(1).replace('.', ',')} điểm
                        </span>
                        {isSubmitted && masteredCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                              Thành thạo {masteredCount}/{totalQ}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] text-[#334155] dark:text-slate-400 tabular-nums">
                          <span>
                            Tiến độ: {doneCount}/{totalQ} câu ({pct}%)
                          </span>
                          {isSubmitted && item.questions.length > 0 && (
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              Tự chấm: {selfScore.toFixed(1).replace('.', ',')} đ
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E0F8FA] dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-[#003D8E] dark:bg-[#38BDF8] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#A0E9F8]/60 dark:border-sky-400/20 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#334155] dark:text-slate-400 inline-flex items-center gap-1">
                        {isSubmitted ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Đã nộp bài</span>
                          </>
                        ) : doneCount > 0 ? (
                          <span>Đang làm dở</span>
                        ) : (
                          <span>Chưa làm</span>
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={() => onOpenItem('practice', item.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] dark:hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <span>{isSubmitted ? 'Xem lại bài' : 'Vào làm bài'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ))}
      </main>

      {/* Branded Footer (desktop) */}
      <footer className="hidden md:block mt-auto border-t border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/75 dark:bg-[#0B1220]/80 backdrop-blur-xs font-serif">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between text-xs sm:text-sm">
          <span className="italic text-[#0079BC] dark:text-[#38BDF8]">{BRAND_NAME}</span>
          <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC]">
            {activeTab === 'exam' ? 'Kho đề thi HSG' : 'Kho luyện tập chuyên đề'}
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm border-t border-[#A0E9F8] dark:border-sky-400/25 flex items-stretch justify-around h-15"
      >
        <button
          type="button"
          onClick={() => handleTabSwitch('exam')}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'exam'
              ? 'text-[#003D8E] dark:text-[#7DD3FC]'
              : 'text-[#334155]/75 dark:text-slate-400'
          }`}
        >
          <FileText className="w-5 h-5" />
          <span>Kho đề</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabSwitch('practice')}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'practice'
              ? 'text-[#003D8E] dark:text-[#7DD3FC]'
              : 'text-[#334155]/75 dark:text-slate-400'
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>Kho luyện tập</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#0079BC] dark:text-[#38BDF8] cursor-pointer"
          >
            <Settings className="w-5 h-5" />
            <span>Quản trị</span>
          </button>
        )}
      </nav>
    </div>
  );
};
