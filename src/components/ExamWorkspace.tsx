import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  EyeOff,
  FileText,
  Flag,
  History,
  Layers,
  List,
  Loader2,
  Lock,
  LogOut,
  MessageSquareText,
  Moon,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Send,
  Settings,
  Sun,
  Unlock,
  X,
} from 'lucide-react';
import {
  BRAND_NAME,
  computeExamSelfScore,
  ExamCommentary,
  ExamPaper,
  PrintLayoutMode,
  QuestionCommentaryItem,
  StudentExamProgress,
  ThemeMode,
  UnderstandingLevel,
  UserAccount,
} from '../types';
import { extractExamNumber, fetchExamCommentary } from '../services/dataCatalog';
import {
  capRemainingBySchedule,
  formatCountdownVi,
  formatScheduleVi,
  getExamScheduleState,
} from '../utils/schedule';
import { BrandMark } from './BrandMark';
import { MathText } from './MathText';
import { OfficialHeaderBlock } from './OfficialHeaderBlock';
import { QuestionCard } from './QuestionCard';

interface ExamWorkspaceProps {
  user: UserAccount;
  items: ExamPaper[];
  activeItem: ExamPaper;
  isLoading?: boolean;
  loadError?: string | null;
  progress: StudentExamProgress;
  allProgress: Record<string, StudentExamProgress>;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectItem: (itemId: string) => void;
  onRetryLoad?: () => void;
  onUpdateProgress: (next: StudentExamProgress) => void;
  onOpenPrint: (mode: PrintLayoutMode) => void;
  onOpenTopicBank: () => void;
  onOpenAdmin: () => void;
  onBackToLibrary: () => void;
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
  items,
  activeItem,
  isLoading = false,
  loadError = null,
  progress,
  allProgress,
  theme,
  onToggleTheme,
  onSelectItem,
  onRetryLoad,
  onUpdateProgress,
  onOpenPrint,
  onOpenTopicBank,
  onOpenAdmin,
  onBackToLibrary,
  onLogout,
}) => {
  const isPracticeSet = activeItem.category === 'practice';
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    progress.remainingSeconds
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [showMobilePicker, setShowMobilePicker] = useState<boolean>(false);
  const [showOfficialHeader, setShowOfficialHeader] = useState<boolean>(
    activeItem.headerMeta.showOfficialHeader
  );
  const [tabWarning, setTabWarning] = useState<string | null>(null);
  const [commentary, setCommentary] = useState<ExamCommentary | null>(null);
  const [commentaryLoading, setCommentaryLoading] = useState<boolean>(false);
  const [commentaryError, setCommentaryError] = useState<string | null>(null);
  const [overviewOpen, setOverviewOpen] = useState<boolean>(false);

  const remainingSecondsRef = useRef<number>(remainingSeconds);
  const progressRef = useRef<StudentExamProgress>(progress);
  const onUpdateProgressRef = useRef(onUpdateProgress);
  const touchStartRef = useRef<{ x: number; y: number; ignore: boolean } | null>(null);

  remainingSecondsRef.current = remainingSeconds;
  progressRef.current = progress;
  onUpdateProgressRef.current = onUpdateProgress;

  const isAdmin = user.role === 'admin';
  const schedule = useMemo(
    () => getExamScheduleState(activeItem, nowMs),
    [activeItem, nowMs]
  );
  const isBlockedUpcoming = !isAdmin && schedule.phase === 'upcoming';
  const isScheduleClosed = !isAdmin && schedule.phase === 'closed';
  const canViewPostSubmit =
    progress.submitted || (isScheduleClosed && schedule.autoUnlocked);

  const isMockMode = activeItem.mode === 'mock';
  const solutionsLocked =
    isMockMode && !activeItem.answersUnlocked && !canViewPostSubmit;

  // Tick schedule clock only when item actually has startTime/endTime
  useEffect(() => {
    if (!activeItem.startTime && !activeItem.endTime) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeItem.startTime, activeItem.endTime]);

  // Auto-submit & lock student when endTime has elapsed
  useEffect(() => {
    if (isAdmin || schedule.phase !== 'closed' || progressRef.current.submitted) {
      return;
    }
    setTimerRunning(false);
    onUpdateProgressRef.current({
      ...progressRef.current,
      remainingSeconds: 0,
      submitted: true,
      submittedAt: new Date().toLocaleString('vi-VN'),
    });
  }, [isAdmin, schedule.phase]);

  // Reset UI state when switching item
  useEffect(() => {
    setCurrentIndex(0);
    setTimerRunning(false);
    setShowMobilePicker(false);
    setShowOfficialHeader(activeItem.headerMeta.showOfficialHeader);
    setTabWarning(null);
  }, [activeItem.id, activeItem.headerMeta.showOfficialHeader]);

  const activeExamNumber = useMemo(
    () => (isPracticeSet ? null : extractExamNumber(activeItem)),
    [isPracticeSet, activeItem]
  );

  useEffect(() => {
    setOverviewOpen(canViewPostSubmit);
  }, [activeItem.id, canViewPostSubmit]);

  useEffect(() => {
    if (isPracticeSet || !activeExamNumber) {
      setCommentary(null);
      setCommentaryError(null);
      setCommentaryLoading(false);
      return;
    }

    let cancelled = false;
    setCommentaryLoading(true);
    setCommentaryError(null);

    fetchExamCommentary(activeExamNumber).then((result) => {
      if (cancelled) return;
      setCommentary(result.data);
      setCommentaryError(result.error ?? null);
      setCommentaryLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isPracticeSet, activeExamNumber]);

  const commentaryByNumber = useMemo(() => {
    const map = new Map<number, QuestionCommentaryItem>();
    if (!commentary) return map;
    for (const item of commentary.commentaries) {
      map.set(item.number, item);
    }
    return map;
  }, [commentary]);

  // Keep local timer aligned (and capped to schedule endTime for students)
  useEffect(() => {
    if (!timerRunning) {
      const capped = isAdmin
        ? progress.remainingSeconds
        : capRemainingBySchedule(progress.remainingSeconds, schedule);
      setRemainingSeconds(capped);
      remainingSecondsRef.current = capped;
    }
  }, [
    progress.remainingSeconds,
    activeItem.id,
    user.username,
    timerRunning,
    isAdmin,
    schedule.endsInSeconds,
  ]);

  // Stable countdown timer interval (same model for Kho đề & Kho luyện tập),
  // saving every 10s or immediately at 0 when auto-submitting.
  useEffect(() => {
    if (!timerRunning || progress.submitted) return;
    let ticksSinceSave = 0;

    const id = window.setInterval(() => {
      ticksSinceSave += 1;
      const next = Math.max(0, remainingSecondsRef.current - 1);
      remainingSecondsRef.current = next;
      setRemainingSeconds(next);
      if (next <= 0) {
        setTimerRunning(false);
        onUpdateProgressRef.current({
          ...progressRef.current,
          remainingSeconds: 0,
          submitted: true,
          submittedAt: new Date().toLocaleString('vi-VN'),
        });
      } else if (ticksSinceSave >= 10) {
        ticksSinceSave = 0;
        onUpdateProgressRef.current({
          ...progressRef.current,
          remainingSeconds: next,
        });
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [timerRunning, progress.submitted]);

  // Count tab switches / leaving screen during Mock exam mode before submission
  useEffect(() => {
    if (!isMockMode || progress.submitted) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const nextCount = (progressRef.current.tabSwitchCount ?? 0) + 1;
        onUpdateProgressRef.current({
          ...progressRef.current,
          remainingSeconds: remainingSecondsRef.current,
          tabSwitchCount: nextCount,
        });
        setTabWarning(
          `Hệ thống ghi nhận bạn vừa rời màn hình làm bài (lần ${nextCount}). Vui lòng tập trung làm bài nghiêm túc.`
        );
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isMockMode, progress.submitted]);

  // Persist timer before tab close and on component unmount
  useEffect(() => {
    const flushTimer = () => {
      if (
        !progressRef.current.submitted &&
        remainingSecondsRef.current !== progressRef.current.remainingSeconds
      ) {
        onUpdateProgressRef.current({
          ...progressRef.current,
          remainingSeconds: remainingSecondsRef.current,
        });
      }
    };

    window.addEventListener('beforeunload', flushTimer);
    return () => {
      window.removeEventListener('beforeunload', flushTimer);
      flushTimer();
    };
  }, []);

  const totalQuestions = activeItem.questions.length;
  const safeIdx = Math.min(currentIndex, Math.max(0, totalQuestions - 1));
  const currentQuestion = activeItem.questions[safeIdx];

  const selfScoreTotal = useMemo(
    () => computeExamSelfScore(activeItem, progress.selfGrade),
    [activeItem, progress.selfGrade]
  );

  const understandingSummary = useMemo(() => {
    const vals = Object.values(progress.understanding ?? {});
    return {
      mastered: vals.filter((v) => v === 'mastered').length,
      practicing: vals.filter((v) => v === 'practicing').length,
      unfamiliar: vals.filter((v) => v === 'unfamiliar').length,
    };
  }, [progress.understanding]);

  const recentSubmitted = useMemo(() => {
    return items
      .map((ex) => {
        const prog = allProgress[ex.id];
        if (
          !prog ||
          ex.questions.length === 0 ||
          (!prog.submitted && Object.keys(prog.selfGrade).length === 0)
        ) {
          return null;
        }
        return {
          exam: ex,
          prog,
          score: computeExamSelfScore(ex, prog.selfGrade),
          max: ex.questions.reduce((s, q) => s + q.points, 0),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [items, allProgress]);

  const withLatestTimers = (base: StudentExamProgress): StudentExamProgress => ({
    ...base,
    remainingSeconds: remainingSecondsRef.current,
  });

  const flushIfChanged = () => {
    if (
      !progressRef.current.submitted &&
      remainingSecondsRef.current !== progressRef.current.remainingSeconds
    ) {
      onUpdateProgress(withLatestTimers(progressRef.current));
    }
  };

  const toggleDone = (num: number) => {
    const exists = progress.done.includes(num);
    const done = exists
      ? progress.done.filter((n) => n !== num)
      : [...progress.done, num];
    onUpdateProgress({ ...withLatestTimers(progress), done });
  };

  const toggleFlag = (num: number) => {
    const exists = progress.flagged.includes(num);
    const flagged = exists
      ? progress.flagged.filter((n) => n !== num)
      : [...progress.flagged, num];
    onUpdateProgress({ ...withLatestTimers(progress), flagged });
  };

  const changeNote = (num: number, value: string) => {
    onUpdateProgress({
      ...withLatestTimers(progress),
      notes: {
        ...progress.notes,
        [num]: value,
      },
    });
  };

  const toggleRubricItem = (questionNumber: number, rIdx: number) => {
    const current = progress.selfGrade[questionNumber] ?? [];
    const nextArr = current.includes(rIdx)
      ? current.filter((i) => i !== rIdx)
      : [...current, rIdx];
    onUpdateProgress({
      ...withLatestTimers(progress),
      selfGrade: {
        ...progress.selfGrade,
        [questionNumber]: nextArr,
      },
    });
  };

  const setAllRubricItems = (questionNumber: number, indices: number[]) => {
    onUpdateProgress({
      ...withLatestTimers(progress),
      selfGrade: {
        ...progress.selfGrade,
        [questionNumber]: indices,
      },
    });
  };

  const changeUnderstanding = (questionNumber: number, level: UnderstandingLevel) => {
    const current = progress.understanding?.[questionNumber];
    const nextMap = { ...(progress.understanding ?? {}) };
    if (current === level) {
      delete nextMap[questionNumber];
    } else {
      nextMap[questionNumber] = level;
    }
    onUpdateProgress({
      ...withLatestTimers(progress),
      understanding: nextMap,
    });
  };

  const handleToggleTimer = () => {
    if (timerRunning) {
      setTimerRunning(false);
      onUpdateProgress(withLatestTimers(progress));
    } else {
      setTimerRunning(true);
    }
  };

  const handleSubmitExam = () => {
    setTimerRunning(false);
    setShowSubmitConfirm(false);
    onUpdateProgress({
      ...withLatestTimers(progress),
      submitted: true,
      submittedAt: new Date().toLocaleString('vi-VN'),
    });
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    const resetSeconds = activeItem.durationMinutes * 60;
    setRemainingSeconds(resetSeconds);
    remainingSecondsRef.current = resetSeconds;
    setTabWarning(null);
    onUpdateProgress({
      ...progress,
      submitted: false,
      submittedAt: undefined,
      tabSwitchCount: 0,
      remainingSeconds: resetSeconds,
    });
  };

  const selectQuestion = (idx: number) => {
    const clamped = Math.max(0, Math.min(totalQuestions - 1, idx));
    flushIfChanged();
    setCurrentIndex(clamped);
    if (viewMode === 'all') {
      const target = activeItem.questions[clamped];
      if (target) {
        document
          .getElementById(`cau-${target.number}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Touch swipe left / right on mobile to switch questions (ignores math scroll/inputs)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (viewMode !== 'single' || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const ignore = Boolean(
      target?.closest('textarea, input, select, .katex-display, table')
    );
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      ignore,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignore || viewMode !== 'single' || e.changedTouches.length !== 1) {
      return;
    }
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0 && safeIdx < totalQuestions - 1) {
        selectQuestion(safeIdx + 1);
      } else if (dx > 0 && safeIdx > 0) {
        selectQuestion(safeIdx - 1);
      }
    }
  };

  const totalScore =
    activeItem.questions.length > 0
      ? activeItem.questions.reduce((s, q) => s + q.points, 0)
      : activeItem.totalPoints;
  const canPrintWithAnswers = canViewPostSubmit;

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      {/* Running fixed top header:
          Left: "▸ " + dynamic title (#003D8E bold)
          Right: BrandMark ("Lý Thành Lộc – LTL")
          EXACTLY ONE single horizontal rule 1pt #003D8E below. */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm ltl-header-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-4">
          <div className="text-[13px] sm:text-[15px] font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
            ▸ {activeItem.title}
          </div>
          <BrandMark size="sm" />
        </div>
      </header>

      {/* Compact workspace toolbar */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 font-sans space-y-2.5">
        <div className="ltl-card rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back to library + Timer/Stopwatch */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              onClick={onBackToLibrary}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isPracticeSet ? 'Kho luyện tập' : 'Kho đề'}</span>
            </button>

            <span className="hidden sm:inline text-[#90DDF2] dark:text-slate-600" aria-hidden="true">
              |
            </span>

            {/* Unified exam-model countdown timer + mode status */}
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#003D8E] dark:text-[#7DD3FC] tabular-nums">
              <Clock className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8]" />
              <span>{formatTimer(remainingSeconds)}</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleToggleTimer}
                disabled={progress.submitted}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-medium text-[#003D8E] dark:text-[#7DD3FC] transition-colors whitespace-nowrap cursor-pointer"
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
                onClick={handleResetTimer}
                className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#334155] dark:text-slate-300 hover:text-[#003D8E] transition-colors cursor-pointer"
                title="Đặt lại đồng hồ làm bài"
                aria-label="Đặt lại đồng hồ"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#334155] dark:text-slate-300">
              {isMockMode ? (
                solutionsLocked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                )
              ) : (
                <Unlock className="w-3.5 h-3.5 text-[#0079BC] dark:text-[#38BDF8]" />
              )}
              <span className="font-medium text-[#003D8E] dark:text-[#7DD3FC]">
                {isMockMode ? 'Chế độ Thi thử' : 'Chế độ Luyện tập'}
              </span>
              {isMockMode && progress.tabSwitchCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#90DDF2] dark:text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300 tabular-nums">
                    <EyeOff className="w-3 h-3" />
                    Rời tab: {progress.tabSwitchCount}
                  </span>
                </>
              )}
              {progress.submitted && (
                <>
                  <span aria-hidden="true" className="text-[#90DDF2] dark:text-slate-600">·</span>
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Đã nộp bài</span>
                </>
              )}
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {!progress.submitted ? (
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Nộp bài</span>
              </button>
            ) : (
              <span className="text-xs text-[#334155] dark:text-slate-300 mr-1">
                Nộp {progress.submittedAt}
              </span>
            )}

            <button
              type="button"
              onClick={onOpenTopicBank}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sổ tay</span>
            </button>

            <div className="flex items-center p-0.5 rounded-md bg-[#E0F8FA]/80 dark:bg-slate-800/90 border border-[#A0E9F8] dark:border-sky-400/25">
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'single'
                    ? 'bg-white dark:bg-slate-700 text-[#003D8E] dark:text-white shadow-xs'
                    : 'text-[#334155] dark:text-slate-300 hover:text-[#003D8E]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Từng câu</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'all'
                    ? 'bg-white dark:bg-slate-700 text-[#003D8E] dark:text-white shadow-xs'
                    : 'text-[#334155] dark:text-slate-300 hover:text-[#003D8E]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Toàn bộ</span>
              </button>
            </div>

            {canPrintWithAnswers && (
              <button
                type="button"
                onClick={() => onOpenPrint('exam-with-answers')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-medium text-[#003D8E] dark:text-[#7DD3FC] transition-colors whitespace-nowrap cursor-pointer"
                title="In kèm đáp án"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">In Đề + Đáp án</span>
                <span className="xl:hidden">In ĐA</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenPrint('lined-worksheet')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-medium text-[#0079BC] dark:text-[#38BDF8] transition-colors whitespace-nowrap cursor-pointer"
              title="In cách dòng kẻ ngang"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">In Cách dòng</span>
              <span className="xl:hidden">In dòng</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#003D8E] dark:border-[#38BDF8] bg-[#E0F8FA]/80 dark:bg-sky-900/40 hover:bg-[#003D8E] hover:text-white text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Quản trị</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] transition-colors cursor-pointer"
              title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển chế độ tối'}
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:border-rose-300 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-medium text-[#334155] dark:text-slate-300 transition-colors whitespace-nowrap cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Gentle tab-switch warning in mock exam mode */}
        {tabWarning && isMockMode && !progress.submitted && (
          <div
            role="status"
            className="rounded-md border border-amber-300 dark:border-amber-500/45 bg-amber-50/95 dark:bg-amber-950/70 px-3.5 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{tabWarning}</span>
            </span>
            <button
              type="button"
              onClick={() => setTabWarning(null)}
              className="font-semibold underline whitespace-nowrap cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        )}

        {/* Mobile horizontal question navigator */}
        <div className="lg:hidden overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5 min-w-max">
            {activeItem.questions.map((q, idx) => {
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
                      ? 'bg-[#003D8E] dark:bg-[#0284C7] border-[#003D8E] dark:border-[#0284C7] text-white'
                      : isDone
                      ? 'bg-[#E0F8FA] dark:bg-sky-900/40 border-[#0079BC] dark:border-[#38BDF8] text-[#003D8E] dark:text-[#7DD3FC]'
                      : 'bg-white/75 dark:bg-slate-800/75 border-[#A0E9F8] dark:border-sky-400/25 text-[#334155] dark:text-slate-200'
                  }`}
                >
                  <span>C{q.number}</span>
                  {isFlagged && (
                    <Flag
                      className={`w-3 h-3 ${isActive ? 'text-amber-300' : 'text-amber-600 dark:text-amber-300'}`}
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-6 grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block sticky top-18 space-y-4 font-sans">
          {/* Account info & live score / understanding summary */}
          <div className="ltl-card rounded-lg p-4 space-y-2.5">
            <div>
              <p className="text-[11px] font-semibold text-[#0079BC] dark:text-[#38BDF8]">
                {isPracticeSet
                  ? 'Kho luyện tập chuyên đề'
                  : user.role === 'admin'
                  ? 'Giáo viên / Quản trị'
                  : 'Học sinh dự thi'}
              </p>
              <p className="text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC] mt-0.5 truncate">
                {user.fullName}
              </p>
              <p className="text-xs text-[#334155] dark:text-slate-400">
                Tài khoản: <span className="font-semibold">{user.username}</span>
              </p>
            </div>

            {progress.submitted && (
              <div className="pt-2.5 border-t border-[#A0E9F8]/70 dark:border-sky-400/20 space-y-1 text-xs tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-[#334155] dark:text-slate-300">
                    Điểm tự chấm:
                  </span>
                  <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                    {selfScoreTotal.toFixed(2).replace('.', ',')} /{' '}
                    {totalScore.toFixed(1).replace('.', ',')}
                  </span>
                </div>
                {isPracticeSet && (
                  <div className="flex items-center justify-between text-[11px] text-[#334155] dark:text-slate-400">
                    <span>Thành thạo:</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {understandingSummary.mastered}/{totalQuestions} câu
                    </span>
                  </div>
                )}
              </div>
            )}

            {items.length > 1 && (
              <div className="pt-2.5 border-t border-[#A0E9F8]/70 dark:border-sky-400/20">
                <label
                  htmlFor="item-switcher"
                  className="block text-[11px] font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
                >
                  {isPracticeSet ? 'Chuyển bộ luyện tập' : 'Chuyển đề thi'}
                </label>
                <select
                  id="item-switcher"
                  value={activeItem.id}
                  onChange={(e) => onSelectItem(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-800/85 text-[#003D8E] dark:text-slate-100 font-medium"
                >
                  {items.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Question Navigator */}
          <div className="ltl-card rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#A0E9F8]/70 dark:border-sky-400/20 pb-2.5">
              <h2 className="text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                Danh sách câu hỏi
              </h2>
              <span className="text-xs font-bold italic text-[#0079BC] dark:text-[#38BDF8] tabular-nums">
                {totalScore.toFixed(1).replace('.', ',')} điểm
              </span>
            </div>

            <div className="text-xs text-[#334155] dark:text-slate-300 flex items-center justify-between tabular-nums">
              <span>Đã làm: {progress.done.length}/{totalQuestions}</span>
              <span>Xem lại: {progress.flagged.length}</span>
            </div>

            <div className="space-y-1">
              {activeItem.questions.map((q, idx) => {
                const isActive = idx === safeIdx && viewMode === 'single';
                const isDone = progress.done.includes(q.number);
                const isFlagged = progress.flagged.includes(q.number);
                const level = progress.understanding?.[q.number];
                return (
                  <button
                    key={q.number}
                    type="button"
                    onClick={() => selectQuestion(idx)}
                    className={`w-full px-2.5 py-2 rounded-md border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#003D8E] dark:bg-[#0284C7] border-[#003D8E] dark:border-[#0284C7] text-white'
                        : isDone
                        ? 'bg-[#E0F8FA]/80 dark:bg-sky-900/35 border-[#0079BC] dark:border-[#38BDF8]/60 text-[#003D8E] dark:text-[#7DD3FC]'
                        : 'bg-white/65 dark:bg-slate-800/60 border-[#A0E9F8] dark:border-sky-400/20 text-[#0F172A] dark:text-slate-100 hover:bg-[#E0F8FA]/60 dark:hover:bg-slate-700/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold mr-1.5">
                        Câu {q.number}
                      </span>
                      <span
                        className={`text-[11px] truncate block ${
                          isActive
                            ? 'text-[#E0F8FA]'
                            : 'text-[#334155] dark:text-slate-400'
                        }`}
                      >
                      {isPracticeSet && progress.submitted && level === 'mastered'
                          ? 'Thành thạo'
                          : isPracticeSet && progress.submitted && level === 'practicing'
                          ? 'Đang luyện'
                          : isPracticeSet && progress.submitted && level === 'unfamiliar'
                          ? 'Chưa hiểu'
                          : q.topic}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 tabular-nums">
                      {isFlagged && (
                        <Flag
                          className={`w-3 h-3 ${isActive ? 'text-amber-300' : 'text-amber-600 dark:text-amber-300'}`}
                          fill="currentColor"
                        />
                      )}
                      {isDone && (
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[#0079BC] dark:text-[#38BDF8]'}`}
                        />
                      )}
                      <span
                        className={`text-[11px] font-bold italic ${
                          isActive
                            ? 'text-[#A0E9F8]'
                            : 'text-[#0079BC] dark:text-[#38BDF8]'
                        }`}
                      >
                        {q.points.toFixed(1).replace('.', ',')}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Toggle official Sở GD&ĐT header block */}
            <div className="pt-2 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
              <label className="flex items-center gap-2 text-xs text-[#334155] dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showOfficialHeader}
                  onChange={(e) => setShowOfficialHeader(e.target.checked)}
                  className="accent-[#003D8E] dark:accent-[#38BDF8]"
                />
                <span>Hiện khối đầu đề</span>
              </label>
            </div>
          </div>

          {/* Compact submission history snapshot */}
          {recentSubmitted.length > 0 && (
            <div className="ltl-card rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                <span className="inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#0079BC] dark:text-[#38BDF8]" />
                  {isPracticeSet ? 'Điểm luyện tập' : 'Lịch sử tự chấm'}
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px]">
                {recentSubmitted.slice(0, 4).map(({ exam, prog, score, max }) => (
                  <li
                    key={exam.id}
                    className="flex items-center justify-between gap-2 text-[#334155] dark:text-slate-300"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectItem(exam.id)}
                      className="truncate hover:underline text-left cursor-pointer"
                    >
                      {exam.headerMeta.examCodeLabel || exam.title}
                    </button>
                    <span className="font-bold italic text-[#003D8E] dark:text-[#7DD3FC] tabular-nums shrink-0">
                      {score.toFixed(1).replace('.', ',')}/{max.toFixed(0)}
                      {prog.tabSwitchCount > 0 ? ` (${prog.tabSwitchCount}t)` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        {/* Right: Official header + Question card(s) with mobile touch swipe */}
        <section
          className="min-w-0 space-y-5"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {showOfficialHeader && (
            <div className="ltl-card rounded-lg px-4 sm:px-6">
              <OfficialHeaderBlock
                meta={{ ...activeItem.headerMeta, showOfficialHeader: true }}
              />
            </div>
          )}

          {!isPracticeSet &&
            !isLoading &&
            !loadError &&
            !isBlockedUpcoming &&
            !solutionsLocked && (
              <div className="rounded-lg overflow-hidden border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-[#E0F8FA]/50 dark:bg-[#111C30]/80">
                <button
                  type="button"
                  onClick={() => setOverviewOpen((prev) => !prev)}
                  className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left font-sans hover:bg-[#E0F8FA]/80 dark:hover:bg-sky-900/35 transition-colors cursor-pointer"
                  aria-expanded={overviewOpen}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <MessageSquareText className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0" />
                    <span className="text-xs sm:text-[13px] font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                      Nhận xét tổng quan
                    </span>
                    {commentary?.author && (
                      <span className="hidden sm:inline text-[11px] font-medium text-[#334155]/80 dark:text-slate-400 truncate">
                        · {commentary.author}
                      </span>
                    )}
                  </span>
                  {overviewOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0" />
                  )}
                </button>
                {overviewOpen && (
                  <div className="px-4 sm:px-5 py-3.5 border-t border-[#A0E9F8]/70 dark:border-sky-400/20 bg-white/70 dark:bg-slate-900/55">
                    {commentaryLoading ? (
                      <p className="text-xs font-sans text-[#334155] dark:text-slate-300">
                        Đang tải nhận xét tổng quan...
                      </p>
                    ) : commentary && commentary.overview.length > 0 ? (
                      <ul className="space-y-2.5 text-[14.5px] leading-[1.7] font-serif text-[#334155] dark:text-slate-200">
                        {commentary.overview.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className="mt-[0.62em] h-1.5 w-1.5 rounded-full bg-[#0079BC] dark:bg-[#38BDF8] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <MathText text={item} />
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs font-sans text-[#334155] dark:text-slate-400">
                        {commentaryError || 'Chưa có nhận xét tổng quan cho đề này.'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

          {isLoading ? (
            <div className="ltl-card rounded-lg p-12 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#0079BC] dark:text-[#38BDF8]" />
              <p className="font-serif text-sm font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                Đang tải dữ liệu đề bài...
              </p>
            </div>
          ) : loadError ? (
            <div className="ltl-card rounded-lg p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                {loadError}
              </p>
              {onRetryLoad && (
                <button
                  type="button"
                  onClick={onRetryLoad}
                  className="px-4 py-2 rounded-md bg-[#003D8E] text-white text-xs font-semibold cursor-pointer"
                >
                  Thử tải lại
                </button>
              )}
            </div>
          ) : isBlockedUpcoming ? (
            <div className="ltl-card rounded-lg p-10 sm:p-14 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#E0F8FA] dark:bg-sky-900/40 text-[#003D8E] dark:text-[#7DD3FC] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-xl font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                Đề chưa đến giờ mở
              </h2>
              <p className="text-sm text-[#334155] dark:text-slate-300">
                Thời gian mở bài: <strong>{formatScheduleVi(activeItem.startTime)}</strong>
                {activeItem.endTime && (
                  <> · Đóng lúc: <strong>{formatScheduleVi(activeItem.endTime)}</strong></>
                )}
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0079BC] dark:text-[#38BDF8] tabular-nums">
                {formatCountdownVi(schedule.startsInSeconds)}
              </p>
            </div>
          ) : viewMode === 'single' && currentQuestion ? (
            <>
              <QuestionCard
                key={`${activeItem.id}-${currentQuestion.number}`}
                question={currentQuestion}
                isDone={progress.done.includes(currentQuestion.number)}
                isFlagged={progress.flagged.includes(currentQuestion.number)}
                note={progress.notes[currentQuestion.number] ?? ''}
                checkedRubricIndices={
                  progress.selfGrade[currentQuestion.number] ?? []
                }
                solutionsLocked={solutionsLocked}
                isSubmitted={canViewPostSubmit}
                isPracticeSet={isPracticeSet}
                understanding={progress.understanding?.[currentQuestion.number]}
                onChangeUnderstanding={
                  isPracticeSet
                    ? (level) => changeUnderstanding(currentQuestion.number, level)
                    : undefined
                }
                isAdminPreview={isAdmin}
                onToggleDone={() => toggleDone(currentQuestion.number)}
                onToggleFlag={() => toggleFlag(currentQuestion.number)}
                onChangeNote={(val) => changeNote(currentQuestion.number, val)}
                onToggleRubricItem={(rIdx) =>
                  toggleRubricItem(currentQuestion.number, rIdx)
                }
                onSetAllRubricItems={(indices) =>
                  setAllRubricItems(currentQuestion.number, indices)
                }
                onRequestSubmit={() => setShowSubmitConfirm(true)}
                showCommentarySection={!isPracticeSet}
                commentary={commentaryByNumber.get(currentQuestion.number) ?? null}
                commentaryLoading={commentaryLoading}
                commentaryError={commentaryError}
              />

              {/* Prev / Next question navigation (desktop & tablet) */}
              <div className="hidden md:flex items-center justify-between gap-3 font-sans pt-1">
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => selectQuestion(safeIdx - 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold text-[#003D8E] dark:text-[#7DD3FC] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Câu trước</span>
                </button>

                <span className="text-xs sm:text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC] tabular-nums">
                  Câu {currentQuestion.number} / {totalQuestions}
                </span>

                <button
                  type="button"
                  disabled={safeIdx >= totalQuestions - 1}
                  onClick={() => selectQuestion(safeIdx + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <span>Câu tiếp theo</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <p className="md:hidden text-center text-[11px] font-sans text-[#334155]/75 dark:text-slate-400">
                Mẹo: Vuốt trái / phải hoặc dùng thanh dưới cùng để chuyển câu nhanh.
              </p>
            </>
          ) : (
            <div className="space-y-6">
              {activeItem.questions.map((q) => (
                <QuestionCard
                  key={`${activeItem.id}-all-${q.number}`}
                  question={q}
                  isDone={progress.done.includes(q.number)}
                  isFlagged={progress.flagged.includes(q.number)}
                  note={progress.notes[q.number] ?? ''}
                  checkedRubricIndices={progress.selfGrade[q.number] ?? []}
                  solutionsLocked={solutionsLocked}
                  isSubmitted={canViewPostSubmit}
                  isPracticeSet={isPracticeSet}
                  understanding={progress.understanding?.[q.number]}
                  onChangeUnderstanding={
                    isPracticeSet
                      ? (level) => changeUnderstanding(q.number, level)
                      : undefined
                  }
                  isAdminPreview={isAdmin}
                  onToggleDone={() => toggleDone(q.number)}
                  onToggleFlag={() => toggleFlag(q.number)}
                  onChangeNote={(val) => changeNote(q.number, val)}
                  onToggleRubricItem={(rIdx) => toggleRubricItem(q.number, rIdx)}
                  onSetAllRubricItems={(indices) =>
                    setAllRubricItems(q.number, indices)
                  }
                  onRequestSubmit={() => setShowSubmitConfirm(true)}
                  showCommentarySection={!isPracticeSet}
                  commentary={commentaryByNumber.get(q.number) ?? null}
                  commentaryLoading={commentaryLoading}
                  commentaryError={commentaryError}
                />
              ))}
            </div>
          )}

          {!isLoading &&
            !loadError &&
            !isBlockedUpcoming &&
            totalQuestions > 0 &&
            (viewMode === 'all' || safeIdx === totalQuestions - 1) && (
              <div className="pt-4 pb-2 text-center font-serif text-xs sm:text-[13px] text-[#334155] dark:text-slate-400 space-y-1 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
                <div className="font-bold tracking-wider text-[#003D8E] dark:text-[#7DD3FC]">
                  ——— HẾT ———
                </div>
                {activeItem.category === 'exam' && (
                  <p className="italic">
                    Thí sinh không được sử dụng tài liệu và máy tính cầm tay. Giám thị không giải thích gì thêm.
                  </p>
                )}
              </div>
            )}
        </section>
      </main>

      {/* Fixed Mobile Bottom Navigation Bar */}
      {!isLoading && !loadError && !isBlockedUpcoming && totalQuestions > 0 && (
        <nav
          aria-label="Điều hướng câu hỏi di động"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm border-t border-[#A0E9F8] dark:border-sky-400/25 grid grid-cols-3 font-sans"
        >
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => selectQuestion(safeIdx - 1)}
            className="flex items-center justify-center gap-1 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Câu trước</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMobilePicker(true)}
            className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#0079BC] dark:text-[#38BDF8] border-x border-[#A0E9F8]/70 dark:border-sky-400/20 cursor-pointer"
          >
            <List className="w-4 h-4" />
            <span className="tabular-nums">Danh sách {totalQuestions} câu</span>
          </button>

          <button
            type="button"
            disabled={safeIdx >= totalQuestions - 1}
            onClick={() => selectQuestion(safeIdx + 1)}
            className="flex items-center justify-center gap-1 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] disabled:opacity-40 cursor-pointer"
          >
            <span>Câu tiếp</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}

      {/* Mobile Question Grid Picker Modal */}
      {showMobilePicker && (
        <div
          role="dialog"
          aria-modal="true"
          className="md:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end font-sans"
          onClick={() => setShowMobilePicker(false)}
        >
          <div
            className="w-full max-h-[75vh] overflow-y-auto rounded-t-xl bg-white dark:bg-[#111C30] border-t border-[#A0E9F8] dark:border-sky-400/30 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#A0E9F8]/70 dark:border-sky-400/20 pb-3">
              <h3 className="font-serif text-base font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                Danh sách {totalQuestions} câu hỏi
              </h3>
              <button
                type="button"
                onClick={() => setShowMobilePicker(false)}
                className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-[#334155] dark:text-slate-300 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {activeItem.questions.map((q, idx) => {
                const isActive = idx === safeIdx && viewMode === 'single';
                const isDone = progress.done.includes(q.number);
                const isFlagged = progress.flagged.includes(q.number);
                return (
                  <button
                    key={q.number}
                    type="button"
                    onClick={() => {
                      selectQuestion(idx);
                      setShowMobilePicker(false);
                    }}
                    className={`h-12 rounded-md border text-xs font-bold tabular-nums flex flex-col items-center justify-center cursor-pointer ${
                      isActive
                        ? 'bg-[#003D8E] dark:bg-[#0284C7] border-[#003D8E] text-white'
                        : isDone
                        ? 'bg-[#E0F8FA] dark:bg-sky-900/40 border-[#0079BC] text-[#003D8E] dark:text-[#7DD3FC]'
                        : 'bg-white dark:bg-slate-800 border-[#A0E9F8] dark:border-sky-400/25 text-[#334155] dark:text-slate-200'
                    }`}
                  >
                    <span>C{q.number}</span>
                    {isFlagged && (
                      <span className="text-[9px] text-amber-500 leading-none">●</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Branded Footer (desktop) */}
      <footer className="hidden md:block mt-auto border-t border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/75 dark:bg-[#0B1220]/80 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between text-xs sm:text-sm">
          <span className="italic text-[#0079BC] dark:text-[#38BDF8]">{BRAND_NAME}</span>
          <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC] tabular-nums">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 font-sans"
        >
          <div className="w-full max-w-md rounded-lg border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-[#111C30] p-6 shadow-lg space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
              Xác nhận nộp bài thi
            </h3>
            <p className="text-sm text-[#334155] dark:text-slate-300 leading-relaxed">
              Bạn đã đánh dấu hoàn thành{' '}
              <strong className="text-[#003D8E] dark:text-[#7DD3FC] tabular-nums">
                {progress.done.length}/{totalQuestions}
              </strong>{' '}
              câu hỏi. Thời gian còn lại:{' '}
              <strong className="text-[#0079BC] dark:text-[#38BDF8] tabular-nums">
                {formatTimer(remainingSeconds)}
              </strong>
              {isMockMode && (
                <>
                  . Số lần rời tab/màn hình:{' '}
                  <strong className="text-amber-700 dark:text-amber-300 tabular-nums">
                    {progress.tabSwitchCount}
                  </strong>
                </>
              )}
              . Sau khi nộp bài, toàn bộ đáp án và biểu điểm tự chấm sẽ được mở.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 text-xs font-semibold text-[#334155] dark:text-slate-300 hover:bg-[#E0F8FA] dark:hover:bg-slate-800 cursor-pointer"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={handleSubmitExam}
                className="px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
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
