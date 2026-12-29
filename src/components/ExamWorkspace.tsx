import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  LogOut,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Send,
  Settings,
  FileText,
  Layers,
  Lock,
  Unlock,
} from 'lucide-react';
import {
  BRAND_NAME,
  ExamPaper,
  PrintLayoutMode,
  StudentExamProgress,
  UserAccount,
} from '../types';
import { OfficialHeaderBlock } from './OfficialHeaderBlock';
import { QuestionCard } from './QuestionCard';

interface ExamWorkspaceProps {
  user: UserAccount;
  exams: ExamPaper[];
  activeExam: ExamPaper;
  progress: StudentExamProgress;
  onSelectExam: (examId: string) => void;
  onUpdateProgress: (next: StudentExamProgress) => void;
  onOpenPrint: (mode: PrintLayoutMode) => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const ExamWorkspace: React.FC<ExamWorkspaceProps> = ({
  user,
  exams,
  activeExam,
  progress,
  onSelectExam,
  onUpdateProgress,
  onOpenPrint,
  onOpenAdmin,
  onLogout,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [showOfficialHeader, setShowOfficialHeader] = useState<boolean>(
    activeExam.headerMeta.showOfficialHeader
  );

  useEffect(() => {
    setCurrentIndex(0);
    setTimerRunning(false);
    setShowOfficialHeader(activeExam.headerMeta.showOfficialHeader);
  }, [activeExam.id, activeExam.headerMeta.showOfficialHeader]);

  // Countdown tick
  useEffect(() => {
    if (!timerRunning || progress.submitted) return;
    const id = window.setInterval(() => {
      if (progress.remainingSeconds <= 1) {
        setTimerRunning(false);
        onUpdateProgress({
          ...progress,
          remainingSeconds: 0,
          submitted: true,
          submittedAt: new Date().toLocaleString('vi-VN'),
        });
      } else {
        onUpdateProgress({
          ...progress,
          remainingSeconds: progress.remainingSeconds - 1,
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, progress, onUpdateProgress]);

  const totalQuestions = activeExam.questions.length;
  const safeIdx = Math.min(currentIndex, Math.max(0, totalQuestions - 1));
  const currentQuestion = activeExam.questions[safeIdx];

  const isMockMode = activeExam.mode === 'mock';
  const solutionsLocked =
    isMockMode && !activeExam.answersUnlocked && !progress.submitted;
  const isAdmin = user.role === 'admin';

  const coreQuestions = activeExam.questions.filter(
    (q) => q.difficulty === 'Lấy điểm chắc chắn'
  );
  const hardQuestions = activeExam.questions.filter(
    (q) => q.difficulty === 'Vận dụng cao / Phân loại HSG'
  );

  const toggleDone = (num: number) => {
    const exists = progress.done.includes(num);
    const done = exists
      ? progress.done.filter((n) => n !== num)
      : [...progress.done, num];
    onUpdateProgress({ ...progress, done });
  };

  const toggleFlag = (num: number) => {
    const exists = progress.flagged.includes(num);
    const flagged = exists
      ? progress.flagged.filter((n) => n !== num)
      : [...progress.flagged, num];
    onUpdateProgress({ ...progress, flagged });
  };

  const changeNote = (num: number, value: string) => {
    onUpdateProgress({
      ...progress,
      notes: {
        ...progress.notes,
        [num]: value,
      },
    });
  };

  const handleSubmitExam = () => {
    setTimerRunning(false);
    setShowSubmitConfirm(false);
    onUpdateProgress({
      ...progress,
      submitted: true,
      submittedAt: new Date().toLocaleString('vi-VN'),
    });
  };

  const handleResetExamTimer = () => {
    setTimerRunning(false);
    onUpdateProgress({
      ...progress,
      submitted: false,
      submittedAt: undefined,
      remainingSeconds: activeExam.durationMinutes * 60,
    });
  };

  const selectQuestion = (idx: number) => {
    setCurrentIndex(idx);
    if (viewMode === 'all') {
      const target = activeExam.questions[idx];
      if (target) {
        document
          .getElementById(`cau-${target.number}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const totalScore = activeExam.questions.reduce((s, q) => s + q.points, 0);

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      {/* Running fixed top header:
          Left: "▸ " + dynamic exam title (#003D8E bold)
          Right: "Lý Vân Phong – LTL" (#0079BC bold)
          EXACTLY ONE single horizontal rule 1pt #003D8E below. */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm ltl-header-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-4">
          <div className="text-[13px] sm:text-[15px] font-bold text-[#003D8E] truncate">
            ▸ {activeExam.title}
          </div>
          <div className="text-[13px] sm:text-[15px] font-bold text-[#0079BC] whitespace-nowrap shrink-0">
            {BRAND_NAME}
          </div>
        </div>
      </header>

      {/* Compact workspace toolbar (distinct from the branded running header) */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 font-sans">
        <div className="ltl-card rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Timer + Exam mode info */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#003D8E] tabular-nums">
              <Clock className="w-4 h-4 text-[#0079BC]" />
              <span>{formatTimer(progress.remainingSeconds)}</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                disabled={progress.submitted}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-[#E0F8FA] disabled:opacity-50 text-xs font-medium text-[#003D8E] transition-colors whitespace-nowrap cursor-pointer"
                title={timerRunning ? 'Tạm dừng' : 'Bắt đầu / Tiếp tục'}
              >
                {timerRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Bắt đầu</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetExamTimer}
                className="p-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-[#E0F8FA] text-[#334155] hover:text-[#003D8E] transition-colors cursor-pointer"
                title="Đặt lại đồng hồ làm bài"
                aria-label="Đặt lại đồng hồ"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="hidden md:inline text-[#90DDF2]" aria-hidden="true">
              |
            </span>

            <div className="flex items-center gap-1.5 text-xs text-[#334155]">
              {isMockMode ? (
                solutionsLocked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-emerald-700" />
                )
              ) : (
                <Unlock className="w-3.5 h-3.5 text-[#0079BC]" />
              )}
              <span className="font-medium text-[#003D8E]">
                {isMockMode ? 'Chế độ Thi thử' : 'Chế độ Luyện tập'}
              </span>
              {progress.submitted && (
                <>
                  <span aria-hidden="true" className="text-[#90DDF2]">·</span>
                  <span className="text-emerald-700 font-semibold">Đã nộp bài</span>
                </>
              )}
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {!progress.submitted ? (
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Nộp bài</span>
              </button>
            ) : (
              <span className="text-xs text-[#334155] mr-1">
                Nộp lúc {progress.submittedAt}
              </span>
            )}

            <div className="flex items-center p-0.5 rounded-md bg-[#E0F8FA]/80 border border-[#A0E9F8]">
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'single'
                    ? 'bg-white text-[#003D8E] shadow-xs'
                    : 'text-[#334155] hover:text-[#003D8E]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Từng câu</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'all'
                    ? 'bg-white text-[#003D8E] shadow-xs'
                    : 'text-[#334155] hover:text-[#003D8E]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Toàn bộ đề</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenPrint('exam-with-answers')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-[#E0F8FA] text-xs font-medium text-[#003D8E] transition-colors whitespace-nowrap cursor-pointer"
              title="In đề kèm đáp án"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">In Đề + Đáp án</span>
              <span className="sm:hidden">In ĐA</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPrint('lined-worksheet')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-[#E0F8FA] text-xs font-medium text-[#0079BC] transition-colors whitespace-nowrap cursor-pointer"
              title="In đề cách dòng kẻ ngang"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">In Cách dòng</span>
              <span className="sm:hidden">In dòng</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#003D8E] bg-[#E0F8FA]/80 hover:bg-[#003D8E] hover:text-white text-xs font-semibold text-[#003D8E] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Quản trị</span>
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 text-xs font-medium text-[#334155] transition-colors whitespace-nowrap cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Mobile horizontal question navigator (compact, scrollable) */}
        <div className="lg:hidden mt-3 overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5 min-w-max">
            {activeExam.questions.map((q, idx) => {
              const isActive = idx === safeIdx && viewMode === 'single';
              const isDone = progress.done.includes(q.number);
              const isFlagged = progress.flagged.includes(q.number);
              return (
                <button
                  key={q.number}
                  type="button"
                  onClick={() => selectQuestion(idx)}
                  className={`px-3 py-1.5 rounded-md border text-xs font-semibold tabular-nums whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                    isActive
                      ? 'bg-[#003D8E] border-[#003D8E] text-white'
                      : isDone
                      ? 'bg-[#E0F8FA] border-[#0079BC] text-[#003D8E]'
                      : 'bg-white/75 border-[#A0E9F8] text-[#334155]'
                  }`}
                >
                  <span>C{q.number}</span>
                  {isFlagged && (
                    <Flag
                      className={`w-3 h-3 ${isActive ? 'text-amber-300' : 'text-amber-600'}`}
                      fill="currentColor"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main content area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-6 items-start">
        {/* Desktop Sidebar: Exam selector, 2-tier question map, progress summary */}
        <aside className="hidden lg:block sticky top-18 space-y-4 font-sans">
          {/* Student / account info */}
          <div className="ltl-card rounded-lg p-4">
            <p className="text-[11px] font-semibold text-[#0079BC]">
              {user.role === 'admin' ? 'Giáo viên / Quản trị' : 'Học sinh dự thi'}
            </p>
            <p className="text-sm font-bold text-[#003D8E] mt-0.5 truncate">
              {user.fullName}
            </p>
            <p className="text-xs text-[#334155] mt-0.5">
              Tài khoản: <span className="font-semibold">{user.username}</span>
            </p>

            {exams.length > 1 && (
              <div className="mt-3 pt-3 border-t border-[#A0E9F8]/70">
                <label
                  htmlFor="exam-switcher"
                  className="block text-[11px] font-semibold text-[#003D8E] mb-1"
                >
                  Chọn đề thi
                </label>
                <select
                  id="exam-switcher"
                  value={activeExam.id}
                  onChange={(e) => onSelectExam(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-[#A0E9F8] bg-white/85 text-[#003D8E] font-medium"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 2-tier Question Navigator */}
          <div className="ltl-card rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#A0E9F8]/70 pb-2.5">
              <h2 className="text-xs font-bold text-[#003D8E]">
                Danh sách câu hỏi
              </h2>
              <span className="text-xs font-bold italic text-[#0079BC] tabular-nums">
                {totalScore.toFixed(1).replace('.', ',')} điểm
              </span>
            </div>

            <div className="text-xs text-[#334155] flex items-center justify-between tabular-nums">
              <span>Đã làm: {progress.done.length}/{totalQuestions}</span>
              <span>Xem lại: {progress.flagged.length}</span>
            </div>

            {coreQuestions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#0079BC]">
                  Lấy điểm chắc chắn ({coreQuestions.reduce((s, q) => s + q.points, 0).toFixed(1).replace('.', ',')} đ)
                </p>
                <div className="space-y-1">
                  {coreQuestions.map((q) => {
                    const idx = activeExam.questions.findIndex(
                      (item) => item.number === q.number
                    );
                    const isActive = idx === safeIdx && viewMode === 'single';
                    const isDone = progress.done.includes(q.number);
                    const isFlagged = progress.flagged.includes(q.number);
                    return (
                      <button
                        key={q.number}
                        type="button"
                        onClick={() => selectQuestion(idx)}
                        className={`w-full px-2.5 py-2 rounded-md border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          isActive
                            ? 'bg-[#003D8E] border-[#003D8E] text-white'
                            : isDone
                            ? 'bg-[#E0F8FA]/80 border-[#0079BC] text-[#003D8E]'
                            : 'bg-white/65 border-[#A0E9F8] text-[#0F172A] hover:bg-[#E0F8FA]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold mr-1.5">
                            Câu {q.number}
                          </span>
                          <span
                            className={`text-[11px] truncate block ${
                              isActive ? 'text-[#E0F8FA]' : 'text-[#334155]'
                            }`}
                          >
                            {q.topic}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 tabular-nums">
                          {isFlagged && (
                            <Flag
                              className={`w-3 h-3 ${isActive ? 'text-amber-300' : 'text-amber-600'}`}
                              fill="currentColor"
                            />
                          )}
                          {isDone && (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[#0079BC]'}`}
                            />
                          )}
                          <span
                            className={`text-[11px] font-bold italic ${
                              isActive ? 'text-[#A0E9F8]' : 'text-[#0079BC]'
                            }`}
                          >
                            {q.points.toFixed(1).replace('.', ',')}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {hardQuestions.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#A0E9F8]/60">
                <p className="text-[11px] font-semibold text-[#B45309]">
                  Vận dụng cao / Phân loại HSG ({hardQuestions.reduce((s, q) => s + q.points, 0).toFixed(1).replace('.', ',')} đ)
                </p>
                <div className="space-y-1">
                  {hardQuestions.map((q) => {
                    const idx = activeExam.questions.findIndex(
                      (item) => item.number === q.number
                    );
                    const isActive = idx === safeIdx && viewMode === 'single';
                    const isDone = progress.done.includes(q.number);
                    const isFlagged = progress.flagged.includes(q.number);
                    return (
                      <button
                        key={q.number}
                        type="button"
                        onClick={() => selectQuestion(idx)}
                        className={`w-full px-2.5 py-2 rounded-md border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          isActive
                            ? 'bg-[#003D8E] border-[#003D8E] text-white'
                            : isDone
                            ? 'bg-[#E0F8FA]/80 border-[#0079BC] text-[#003D8E]'
                            : 'bg-white/65 border-[#A0E9F8] text-[#0F172A] hover:bg-[#E0F8FA]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold mr-1.5">
                            Câu {q.number}
                          </span>
                          <span
                            className={`text-[11px] truncate block ${
                              isActive ? 'text-[#E0F8FA]' : 'text-[#334155]'
                            }`}
                          >
                            {q.topic}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 tabular-nums">
                          {isFlagged && (
                            <Flag
                              className={`w-3 h-3 ${isActive ? 'text-amber-300' : 'text-amber-600'}`}
                              fill="currentColor"
                            />
                          )}
                          {isDone && (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[#0079BC]'}`}
                            />
                          )}
                          <span
                            className={`text-[11px] font-bold italic ${
                              isActive ? 'text-[#A0E9F8]' : 'text-[#0079BC]'
                            }`}
                          >
                            {q.points.toFixed(1).replace('.', ',')}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Toggle official Sở GD&ĐT header block */}
            <div className="pt-2 border-t border-[#A0E9F8]/60">
              <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showOfficialHeader}
                  onChange={(e) => setShowOfficialHeader(e.target.checked)}
                  className="accent-[#003D8E]"
                />
                <span>Hiện khối đầu đề Sở GD&ĐT</span>
              </label>
            </div>
          </div>
        </aside>

        {/* Right: Official header + Question card(s) */}
        <section className="min-w-0 space-y-5">
          {/* Official 2-column exam header (toggleable, NO extra horizontal rule above it) */}
          {showOfficialHeader && (
            <div className="ltl-card rounded-lg px-4 sm:px-6">
              <OfficialHeaderBlock
                meta={{ ...activeExam.headerMeta, showOfficialHeader: true }}
              />
            </div>
          )}

          {/* Render single question OR full exam */}
          {viewMode === 'single' && currentQuestion ? (
            <>
              <QuestionCard
                key={`${activeExam.id}-${currentQuestion.number}`}
                question={currentQuestion}
                isDone={progress.done.includes(currentQuestion.number)}
                isFlagged={progress.flagged.includes(currentQuestion.number)}
                note={progress.notes[currentQuestion.number] ?? ''}
                solutionsLocked={solutionsLocked}
                isAdminPreview={isAdmin}
                onToggleDone={() => toggleDone(currentQuestion.number)}
                onToggleFlag={() => toggleFlag(currentQuestion.number)}
                onChangeNote={(val) => changeNote(currentQuestion.number, val)}
              />

              {/* Prev / Next question navigation */}
              <div className="flex items-center justify-between gap-3 font-sans pt-1">
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => selectQuestion(safeIdx - 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#A0E9F8] bg-white/80 hover:bg-[#E0F8FA] disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold text-[#003D8E] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Câu trước</span>
                </button>

                <span className="text-xs sm:text-sm font-bold text-[#003D8E] tabular-nums">
                  Câu {currentQuestion.number} / {totalQuestions}
                </span>

                <button
                  type="button"
                  disabled={safeIdx >= totalQuestions - 1}
                  onClick={() => selectQuestion(safeIdx + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] hover:bg-[#002e6b] disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <span>Câu tiếp theo</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-6">
              {activeExam.questions.map((q) => (
                <QuestionCard
                  key={`${activeExam.id}-all-${q.number}`}
                  question={q}
                  isDone={progress.done.includes(q.number)}
                  isFlagged={progress.flagged.includes(q.number)}
                  note={progress.notes[q.number] ?? ''}
                  solutionsLocked={solutionsLocked}
                  isAdminPreview={isAdmin}
                  onToggleDone={() => toggleDone(q.number)}
                  onToggleFlag={() => toggleFlag(q.number)}
                  onChangeNote={(val) => changeNote(q.number, val)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Branded Footer */}
      <footer className="mt-auto border-t border-[#A0E9F8]/80 bg-white/75 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between text-xs sm:text-sm">
          <span className="italic text-[#0079BC]">{BRAND_NAME}</span>
          <span className="font-bold text-[#003D8E] tabular-nums">
            {viewMode === 'single'
              ? `Câu ${currentQuestion?.number ?? 1} / ${totalQuestions}`
              : `Trang 1 / 1 · ${totalQuestions} câu`}
          </span>
        </div>
      </footer>

      {/* Confirm Submit Modal */}
      {showSubmitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 font-sans"
        >
          <div className="w-full max-w-md rounded-lg border border-[#A0E9F8] bg-white p-6 shadow-lg space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#003D8E]">
              Xác nhận nộp bài thi
            </h3>
            <p className="text-sm text-[#334155] leading-relaxed">
              Bạn đã đánh dấu hoàn thành{' '}
              <strong className="text-[#003D8E] tabular-nums">
                {progress.done.length}/{totalQuestions}
              </strong>{' '}
              câu hỏi. Thời gian còn lại:{' '}
              <strong className="text-[#0079BC] tabular-nums">
                {formatTimer(progress.remainingSeconds)}
              </strong>
              . Sau khi nộp bài, toàn bộ đáp án và lời giải chi tiết sẽ được mở để bạn đối chiếu.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 rounded-md border border-[#A0E9F8] text-xs font-semibold text-[#334155] hover:bg-[#E0F8FA] cursor-pointer"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={handleSubmitExam}
                className="px-4 py-2 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
              >
                Xác nhận nộp bài
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
