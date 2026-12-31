import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  Lock,
  LogOut,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Settings,
  Sun,
  Trash2,
  Unlock,
  Upload,
  Video,
} from 'lucide-react';
import { buildKsclHeaderMeta } from '../services/ksclSync';
import {
  BRAND_NAME,
  computeExamSelfScore,
  ContentCategory,
  KsclExam,
  KsclSubmissionRecord,
  PrintLayoutMode,
  StudentExamProgress,
  ThemeMode,
  UserAccount,
} from '../types';
import {
  capRemainingBySchedule,
  formatCountdownVi,
  formatScheduleVi,
  getExamScheduleState,
} from '../utils/schedule';
import { BrandMark } from './BrandMark';
import { canUnlockKsclVideo, DriveVideoEmbed } from './DriveVideoEmbed';
import { KsclEditorModal } from './KsclEditorModal';
import { KsclImportJsonModal } from './KsclImportJsonModal';
import { KsclTrackingTab } from './KsclTrackingTab';
import { OfficialHeaderBlock } from './OfficialHeaderBlock';
import { QuestionCard } from './QuestionCard';

interface KsclRoomViewProps {
  user: UserAccount;
  users: UserAccount[];
  ksclExams: KsclExam[];
  progressMap: Record<string, StudentExamProgress>;
  submissions: KsclSubmissionRecord[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigateLibrary: (tab: ContentCategory) => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
  onSaveKsclExam: (exam: KsclExam) => Promise<void>;
  onDeleteKsclExam: (id: string) => Promise<void>;
  onUpdateProgress: (ksclExamId: string, next: StudentExamProgress) => void;
  onOpenPrint: (exam: KsclExam, mode: PrintLayoutMode) => void;
}

type KsclSubView = 'list' | 'workspace' | 'tracking';
type KsclListFilter = 'all' | 'published' | 'draft';

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function makeEmptyKsclProgress(durationMinutes: number): StudentExamProgress {
  return {
    done: [],
    flagged: [],
    notes: {},
    selfGrade: {},
    understanding: {},
    tabSwitchCount: 0,
    submitted: false,
    remainingSeconds: Math.max(0, durationMinutes) * 60,
    elapsedSeconds: 0,
  };
}

function videoModeLabelVi(mode: KsclExam['videoUnlockMode']): string {
  if (mode === 'always') return 'Video luôn mở';
  if (mode === 'after_submit') return 'Mở video sau khi nộp bài';
  return 'Mở video sau giờ đóng đề';
}

export const KsclRoomView: React.FC<KsclRoomViewProps> = ({
  user,
  users,
  ksclExams,
  progressMap,
  submissions,
  theme,
  onToggleTheme,
  onNavigateLibrary,
  onOpenAdmin,
  onLogout,
  onSaveKsclExam,
  onDeleteKsclExam,
  onUpdateProgress,
  onOpenPrint,
}) => {
  const isAdmin = user.role === 'admin';
  const [subView, setSubView] = useState<KsclSubView>('list');
  const [listFilter, setListFilter] = useState<KsclListFilter>('all');
  const [activeExamId, setActiveExamId] = useState<string>('');
  const [editorExam, setEditorExam] = useState<KsclExam | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteExam, setPendingDeleteExam] = useState<KsclExam | null>(null);

  // Workspace state
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [tabWarning, setTabWarning] = useState<string | null>(null);

  const visibleExams = useMemo(() => {
    const base = isAdmin
      ? ksclExams
      : ksclExams.filter((e) => e.status === 'published');
    if (!isAdmin || listFilter === 'all') return base;
    return base.filter((e) => e.status === listFilter);
  }, [ksclExams, isAdmin, listFilter]);

  const activeExam = useMemo(
    () => ksclExams.find((e) => e.id === activeExamId) ?? null,
    [ksclExams, activeExamId]
  );

  const activeProgress: StudentExamProgress = useMemo(() => {
    if (!activeExam) return makeEmptyKsclProgress(180);
    return (
      progressMap[activeExam.id] ??
      makeEmptyKsclProgress(activeExam.durationMinutes)
    );
  }, [activeExam, progressMap]);

  const remainingSecondsRef = useRef(remainingSeconds);
  const activeProgressRef = useRef(activeProgress);
  const activeExamRef = useRef(activeExam);
  remainingSecondsRef.current = remainingSeconds;
  activeProgressRef.current = activeProgress;
  activeExamRef.current = activeExam;

  // Reset workspace timer when entering an exam
  useEffect(() => {
    if (subView !== 'workspace' || !activeExam) return;
    setCurrentIndex(0);
    setTimerRunning(false);
    setShowSubmitConfirm(false);
    setTabWarning(null);
    const sched = getExamScheduleState(activeExam);
    const base = activeProgress.remainingSeconds;
    setRemainingSeconds(capRemainingBySchedule(base, sched));
  }, [subView, activeExam?.id]);

  // Keep schedule clock ticking while viewing KSCL room
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Countdown timer when running inside workspace
  useEffect(() => {
    if (subView !== 'workspace' || !activeExam || !timerRunning || activeProgress.submitted) {
      return;
    }
    const id = window.setInterval(() => {
      const sched = getExamScheduleState(activeExam, Date.now());
      setRemainingSeconds((prev) => {
        const next = capRemainingBySchedule(Math.max(0, prev - 1), sched);
        if (next % 10 === 0 || next === 0) {
          onUpdateProgress(activeExam.id, {
            ...activeProgressRef.current,
            remainingSeconds: next,
            elapsedSeconds: Math.max(
              0,
              activeExam.durationMinutes * 60 - next
            ),
          });
        }
        if (next === 0) setTimerRunning(false);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [subView, activeExam?.id, timerRunning, activeProgress.submitted]);

  // Track tab switches inside KSCL workspace for students
  useEffect(() => {
    if (subView !== 'workspace' || !activeExam || isAdmin || activeProgress.submitted) {
      return;
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        const nextCount = (activeProgressRef.current.tabSwitchCount ?? 0) + 1;
        onUpdateProgress(activeExam.id, {
          ...activeProgressRef.current,
          tabSwitchCount: nextCount,
          remainingSeconds: remainingSecondsRef.current,
        });
        setTabWarning(
          `Hệ thống ghi nhận bạn đã rời khỏi màn hình làm bài (${nextCount} lần).`
        );
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [subView, activeExam?.id, isAdmin, activeProgress.submitted]);

  const openWorkspace = (exam: KsclExam) => {
    setActiveExamId(exam.id);
    setSubView('workspace');
  };

  const openCreateEditor = () => {
    setEditorExam(null);
    setShowEditor(true);
  };

  const openEditEditor = (exam: KsclExam) => {
    setEditorExam(exam);
    setShowEditor(true);
  };

  const handleTogglePublish = async (exam: KsclExam) => {
    await onSaveKsclExam({
      ...exam,
      status: exam.status === 'published' ? 'draft' : 'published',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleConfirmDelete = async (exam: KsclExam) => {
    setDeletingId(exam.id);
    try {
      await onDeleteKsclExam(exam.id);
      if (activeExamId === exam.id) {
        setActiveExamId('');
        setSubView('list');
      }
      setPendingDeleteExam(null);
    } finally {
      setDeletingId(null);
    }
  };

  const submitKsclExam = () => {
    if (!activeExam) return;
    const nowStr = new Date().toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    setTimerRunning(false);
    setShowSubmitConfirm(false);
    onUpdateProgress(activeExam.id, {
      ...activeProgress,
      submitted: true,
      submittedAt: nowStr,
      remainingSeconds,
      elapsedSeconds: Math.max(0, activeExam.durationMinutes * 60 - remainingSeconds),
    });
  };

  const handleResetProgress = () => {
    if (!activeExam) return;
    const empty = makeEmptyKsclProgress(activeExam.durationMinutes);
    setRemainingSeconds(empty.remainingSeconds);
    setTimerRunning(false);
    onUpdateProgress(activeExam.id, empty);
  };

  const publishedCount = ksclExams.filter((e) => e.status === 'published').length;
  const draftCount = ksclExams.length - publishedCount;
  const suggestedNextNumber =
    ksclExams.reduce((max, e) => Math.max(max, e.examNumber ?? 0), 0) + 1;

  // Compute active workspace gating
  const activeSchedule = activeExam
    ? getExamScheduleState(activeExam, nowMs)
    : null;
  const isBlockedUpcoming =
    !isAdmin && activeSchedule?.phase === 'upcoming';
  const solutionsLocked =
    !isAdmin &&
    !activeProgress.submitted &&
    !activeExam?.answersUnlocked &&
    !(activeSchedule?.phase === 'closed' && activeSchedule.autoUnlocked);

  const videoGate = activeExam
    ? canUnlockKsclVideo({
        isAdmin,
        videoUnlockMode: activeExam.videoUnlockMode,
        isSubmitted: activeProgress.submitted,
        endTime: activeExam.endTime,
        nowMs,
      })
    : { unlocked: false, reason: '' };

  const ksclHeaderMeta = activeExam
    ? buildKsclHeaderMeta({
        examNumber: activeExam.examNumber,
        questionCount: activeExam.questions.length,
        durationMinutes: activeExam.durationMinutes,
        examDate: activeExam.headerMeta?.examDate,
      })
    : null;

  const activePaperForScore = activeExam
    ? { ...activeExam, category: 'exam' as const }
    : null;
  const selfScore = activePaperForScore
    ? computeExamSelfScore(activePaperForScore, activeProgress.selfGrade)
    : 0;

  return (
    <div className="min-h-screen flex flex-col relative z-10 font-sans">
      {/* Running fixed top header with single 1pt #003D8E rule */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm ltl-header-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-4 font-serif">
          <div className="text-[13px] sm:text-[15px] font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
            ▸ Khảo sát chất lượng
            {subView === 'workspace' && activeExam ? ` — ${activeExam.title}` : ''}
          </div>
          <BrandMark size="sm" />
        </div>
      </header>

      {/* Desktop Primary Navigation Bar */}
      <div className="hidden md:block border-b border-[#A0E9F8]/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0B1220]/70 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
          <nav className="flex items-center gap-1" aria-label="Điều hướng chính">
            <button
              type="button"
              onClick={() => onNavigateLibrary('exam')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border-b-2 border-transparent text-[#334155] dark:text-slate-400 hover:text-[#003D8E] dark:hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>Kho đề</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateLibrary('practice')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border-b-2 border-transparent text-[#334155] dark:text-slate-400 hover:text-[#003D8E] dark:hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Kho luyện tập</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('list')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border-b-2 border-[#003D8E] dark:border-[#38BDF8] text-[#003D8E] dark:text-[#7DD3FC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Khảo sát chất lượng ({isAdmin ? ksclExams.length : publishedCount})</span>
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
              onClick={onToggleTheme}
              className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-medium text-[#334155] dark:text-slate-300 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8 space-y-6">
        {/* LIST & TRACKING TABS */}
        {subView !== 'workspace' && (
          <>
            <section className="ltl-card rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                    Phòng Khảo sát chất lượng (KSCL)
                  </h1>
                  <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-300 mt-1">
                    Không gian thi khảo sát độc lập (Firestore riêng), kèm video chữa bài Google Drive theo lịch mở và bảng thống kê – xuất CSV riêng.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setImportNotice(null);
                          setShowImportModal(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#0079BC] dark:border-[#38BDF8] bg-white dark:bg-slate-800 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Nhập JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={openCreateEditor}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tạo đề KSCL</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Sub-view switcher for Admin */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
                <div className="inline-flex items-center gap-1 p-1 rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/70 dark:bg-slate-800/70">
                  <button
                    type="button"
                    onClick={() => setSubView('list')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      subView === 'list'
                        ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                        : 'text-[#334155] dark:text-slate-300 hover:bg-[#E0F8FA] dark:hover:bg-slate-700'
                    }`}
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Danh sách đề KSCL ({isAdmin ? ksclExams.length : publishedCount})</span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setSubView('tracking')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        subView === 'tracking'
                          ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                          : 'text-[#334155] dark:text-slate-300 hover:bg-[#E0F8FA] dark:hover:bg-slate-700'
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Theo dõi &amp; Xuất CSV</span>
                    </button>
                  )}
                </div>

                {subView === 'list' && isAdmin && (
                  <div className="inline-flex items-center gap-1 p-1 rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/70 dark:bg-slate-800/70 text-xs">
                    {(
                      [
                        { id: 'all', label: `Tất cả (${ksclExams.length})` },
                        { id: 'published', label: `Đã phát hành (${publishedCount})` },
                        { id: 'draft', label: `Nháp (${draftCount})` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setListFilter(f.id)}
                        className={`px-2.5 py-1 rounded font-semibold cursor-pointer whitespace-nowrap ${
                          listFilter === f.id
                            ? 'bg-[#0079BC] text-white'
                            : 'text-[#334155] dark:text-slate-300 hover:bg-[#E0F8FA] dark:hover:bg-slate-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {importNotice && (
              <div className="rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-900 dark:text-emerald-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-medium">{importNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setImportNotice(null)}
                  className="font-bold hover:underline cursor-pointer shrink-0"
                >
                  Đóng
                </button>
              </div>
            )}

            {subView === 'tracking' && isAdmin ? (
              <KsclTrackingTab
                users={users}
                ksclExams={ksclExams}
                submissions={submissions}
              />
            ) : visibleExams.length === 0 ? (
              <div className="ltl-card rounded-lg p-12 text-center space-y-2">
                <p className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                  Chưa có đề Khảo sát chất lượng nào
                </p>
                <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-400">
                  {isAdmin
                    ? 'Bấm nút "Tạo đề KSCL" phía trên để nạp đề 10 câu JSON, đặt lịch mở đề và gắn video chữa bài Google Drive.'
                    : 'Giáo viên chưa phát hành đề khảo sát chất lượng nào.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleExams.map((ex) => {
                  const prog = progressMap[ex.id];
                  const doneCount = prog?.done.length ?? 0;
                  const totalQ = ex.questions.length || ex.questionCount || 10;
                  const pct = totalQ > 0 ? Math.round((doneCount / totalQ) * 100) : 0;
                  const isSubmitted = Boolean(prog?.submitted);
                  const sched = getExamScheduleState(ex, nowMs);
                  const qVideoCount = ex.questions.filter((q) => Boolean(q.videoUrl)).length;
                  const totalVideos = ex.videos.length + qVideoCount;
                  const score = computeExamSelfScore(
                    { ...ex, category: 'exam' },
                    prog?.selfGrade
                  );

                  return (
                    <article
                      key={ex.id}
                      className="ltl-card rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-[#0079BC] dark:hover:border-[#38BDF8] transition-colors"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold text-[#0079BC] dark:text-[#38BDF8] whitespace-nowrap">
                              ĐỀ KSCL SỐ {String(ex.examNumber ?? 1).padStart(2, '0')}
                            </span>
                            {ex.isStatic && (
                              <span className="text-[10px] font-semibold text-[#334155]/75 dark:text-slate-400 whitespace-nowrap">
                                · File sẵn có
                              </span>
                            )}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              ex.status === 'published'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {ex.status === 'published' ? (
                              <>
                                <Unlock className="w-3 h-3" />
                                <span>Đã phát hành</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" />
                                <span>Bản nháp</span>
                              </>
                            )}
                          </span>
                        </div>

                        <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC] leading-snug">
                          {ex.title}
                        </h2>

                        {ex.subtitle && (
                          <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                            {ex.subtitle}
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
                              ? `Mở lúc: ${formatScheduleVi(ex.startTime)}`
                              : sched.phase === 'closed'
                              ? `Đã đóng: ${formatScheduleVi(ex.endTime)}`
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

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#0079BC] dark:text-[#38BDF8]">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Video className="w-3 h-3" />
                            {totalVideos} video Drive
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#334155] dark:text-slate-400">
                            {videoModeLabelVi(ex.videoUnlockMode)}
                          </span>
                        </div>

                        {/* Progress bar */}
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[11px] text-[#334155] dark:text-slate-400 tabular-nums">
                            <span>
                              Tiến độ: {doneCount}/{totalQ} câu ({pct}%)
                            </span>
                            {isSubmitted && (
                              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                Tự chấm: {score.toFixed(1).replace('.', ',')} đ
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

                      <div className="pt-3 border-t border-[#A0E9F8]/60 dark:border-sky-400/20 space-y-2.5">
                        {isAdmin && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => openEditEditor(ex)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 hover:bg-[#E0F8FA] dark:hover:bg-slate-800 text-[#003D8E] dark:text-[#7DD3FC] font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(ex)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 hover:bg-[#E0F8FA] dark:hover:bg-slate-800 text-[#0079BC] dark:text-[#38BDF8] font-semibold cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>{ex.status === 'published' ? 'Chuyển nháp' : 'Phát hành'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteExam(ex)}
                              disabled={deletingId === ex.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 dark:border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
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
                            onClick={() => openWorkspace(ex)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <span>{isSubmitted ? 'Xem lại & Video' : 'Vào phòng thi'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* WORKSPACE VIEW */}
        {subView === 'workspace' && activeExam && ksclHeaderMeta && (
          <div className="space-y-5">
            {/* Workspace Control Toolbar */}
            <div className="ltl-card rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubView('list')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800 hover:bg-[#E0F8FA] text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Danh sách KSCL</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPrint(activeExam, 'exam-with-answers')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800 hover:bg-[#E0F8FA] text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In A4</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditEditor(activeExam)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0079BC] text-xs font-semibold text-[#0079BC] dark:text-[#38BDF8] hover:bg-[#E0F8FA] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Sửa đề / Video</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E0F8FA]/60 dark:bg-sky-950/40 border border-[#A0E9F8] dark:border-sky-400/25 text-xs font-bold font-mono text-[#003D8E] dark:text-[#7DD3FC] tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatTimer(remainingSeconds)}</span>
                </div>

                {!activeProgress.submitted && !isBlockedUpcoming && (
                  <>
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                    >
                      {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{timerRunning ? 'Tạm dừng' : 'Bắt đầu giờ'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowSubmitConfirm(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Nộp bài</span>
                    </button>
                  </>
                )}

                {activeProgress.submitted && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      Tự chấm: {selfScore.toFixed(2).replace('.', ',')} / {activeExam.totalPoints.toFixed(1).replace('.', ',')} đ
                    </span>
                    <button
                      type="button"
                      onClick={handleResetProgress}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#A0E9F8] text-xs font-semibold text-[#334155] dark:text-slate-300 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Làm lại</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {tabWarning && (
              <div className="rounded-md border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 p-3 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{tabWarning}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTabWarning(null)}
                  className="font-bold hover:underline cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            )}

            {/* Official 2-Column KSCL Header */}
            <OfficialHeaderBlock meta={ksclHeaderMeta} />

            {/* Upcoming Exam Lock Screen for students */}
            {isBlockedUpcoming && activeSchedule ? (
              <div className="ltl-card rounded-lg p-10 text-center space-y-3">
                <Lock className="w-8 h-8 text-[#0079BC] dark:text-[#38BDF8] mx-auto" />
                <h2 className="font-serif text-xl font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                  Đề khảo sát chưa tới giờ mở
                </h2>
                <p className="text-sm text-[#334155] dark:text-slate-300">
                  Mở lúc: <strong>{formatScheduleVi(activeExam.startTime)}</strong>
                </p>
                <p className="font-mono text-2xl font-bold text-[#0079BC] dark:text-[#38BDF8] tabular-nums">
                  {formatCountdownVi(activeSchedule.startsInSeconds)}
                </p>
              </div>
            ) : (
              <>
                {/* Exam-wide Google Drive Video Section */}
                {activeExam.videos.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-base sm:text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC] inline-flex items-center gap-2">
                        <Video className="w-5 h-5 text-[#0079BC] dark:text-[#38BDF8]" />
                        <span>Video chữa đề ({activeExam.videos.length})</span>
                      </h3>
                      <span className="text-xs text-[#334155] dark:text-slate-400">
                        {videoModeLabelVi(activeExam.videoUnlockMode)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {activeExam.videos.map((vid) => (
                        <DriveVideoEmbed
                          key={vid.id}
                          url={vid.url}
                          title={vid.title}
                          description={vid.description}
                          locked={!videoGate.unlocked}
                          lockReason={videoGate.reason}
                          adminBadge={isAdmin ? videoGate.reason : undefined}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Question view switcher & navigator */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeExam.questions.map((q, idx) => {
                      const done = activeProgress.done.includes(q.number);
                      const isCurrent = viewMode === 'single' && idx === currentIndex;
                      return (
                        <button
                          key={q.number}
                          type="button"
                          onClick={() => {
                            setCurrentIndex(idx);
                            setViewMode('single');
                          }}
                          className={`w-8 h-8 rounded text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                            isCurrent
                              ? 'bg-[#003D8E] dark:bg-[#0284C7] border-[#003D8E] text-white'
                              : done
                              ? 'bg-[#E0F8FA] dark:bg-sky-900/50 border-[#0079BC] text-[#003D8E] dark:text-[#7DD3FC]'
                              : 'bg-white/80 dark:bg-slate-800 border-[#A0E9F8] dark:border-sky-400/25 text-[#334155] dark:text-slate-300'
                          }`}
                        >
                          {q.number}
                        </button>
                      );
                    })}
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white/75 dark:bg-slate-800/75 text-xs">
                    <button
                      type="button"
                      onClick={() => setViewMode('single')}
                      className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                        viewMode === 'single'
                          ? 'bg-[#003D8E] text-white'
                          : 'text-[#334155] dark:text-slate-300'
                      }`}
                    >
                      Từng câu
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('all')}
                      className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                        viewMode === 'all'
                          ? 'bg-[#003D8E] text-white'
                          : 'text-[#334155] dark:text-slate-300'
                      }`}
                    >
                      Cả đề ({activeExam.questions.length})
                    </button>
                  </div>
                </div>

                {/* Question Cards + Per-question DriveVideoEmbed */}
                <div className="space-y-6">
                  {(viewMode === 'single'
                    ? activeExam.questions.slice(currentIndex, currentIndex + 1)
                    : activeExam.questions
                  ).map((q) => {
                    const isDone = activeProgress.done.includes(q.number);
                    const isFlagged = activeProgress.flagged.includes(q.number);
                    const checkedIndices = activeProgress.selfGrade[q.number] ?? [];

                    return (
                      <div key={q.number}>
                        <QuestionCard
                          question={q}
                          isDone={isDone}
                          isFlagged={isFlagged}
                          note={activeProgress.notes[q.number] ?? ''}
                          checkedRubricIndices={checkedIndices}
                          solutionsLocked={solutionsLocked}
                          isSubmitted={activeProgress.submitted}
                          isAdminPreview={isAdmin}
                          sourceLabel={`KSCL ${String(activeExam.examNumber ?? 1).padStart(2, '0')}`}
                          onToggleDone={() => {
                            const nextDone = isDone
                              ? activeProgress.done.filter((n) => n !== q.number)
                              : [...activeProgress.done, q.number];
                            onUpdateProgress(activeExam.id, {
                              ...activeProgress,
                              done: nextDone,
                              remainingSeconds,
                            });
                          }}
                          onToggleFlag={() => {
                            const nextFlag = isFlagged
                              ? activeProgress.flagged.filter((n) => n !== q.number)
                              : [...activeProgress.flagged, q.number];
                            onUpdateProgress(activeExam.id, {
                              ...activeProgress,
                              flagged: nextFlag,
                              remainingSeconds,
                            });
                          }}
                          onChangeNote={(val) => {
                            onUpdateProgress(activeExam.id, {
                              ...activeProgress,
                              notes: { ...activeProgress.notes, [q.number]: val },
                              remainingSeconds,
                            });
                          }}
                          onToggleRubricItem={(idx) => {
                            const next = checkedIndices.includes(idx)
                              ? checkedIndices.filter((i) => i !== idx)
                              : [...checkedIndices, idx];
                            onUpdateProgress(activeExam.id, {
                              ...activeProgress,
                              selfGrade: {
                                ...activeProgress.selfGrade,
                                [q.number]: next,
                              },
                              remainingSeconds,
                            });
                          }}
                          onSetAllRubricItems={(indices) => {
                            onUpdateProgress(activeExam.id, {
                              ...activeProgress,
                              selfGrade: {
                                ...activeProgress.selfGrade,
                                [q.number]: indices,
                              },
                              remainingSeconds,
                            });
                          }}
                          onRequestSubmit={() => setShowSubmitConfirm(true)}
                        />

                        {q.videoUrl && (
                          <DriveVideoEmbed
                            url={q.videoUrl}
                            title={`Video chữa Câu ${q.number}:[LTL]`}
                            locked={!videoGate.unlocked}
                            lockReason={videoGate.reason}
                            adminBadge={isAdmin ? videoGate.reason : undefined}
                            compact
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Single-question Prev / Next bar */}
                {viewMode === 'single' && activeExam.questions.length > 1 && (
                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      disabled={currentIndex === 0}
                      onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Câu trước</span>
                    </button>
                    <span className="text-xs font-semibold text-[#334155] dark:text-slate-300 tabular-nums">
                      Câu {currentIndex + 1} / {activeExam.questions.length}
                    </span>
                    <button
                      type="button"
                      disabled={currentIndex >= activeExam.questions.length - 1}
                      onClick={() =>
                        setCurrentIndex((i) =>
                          Math.min(activeExam.questions.length - 1, i + 1)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <span>Câu tiếp</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Branded Footer */}
      <footer className="hidden md:block mt-auto border-t border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/75 dark:bg-[#0B1220]/80 backdrop-blur-xs font-serif">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between text-xs sm:text-sm">
          <span className="italic text-[#0079BC] dark:text-[#38BDF8]">{BRAND_NAME}</span>
          <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC]">
            Phòng Khảo sát chất lượng
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm border-t border-[#A0E9F8] dark:border-sky-400/25 flex items-stretch justify-around h-15"
      >
        <button
          type="button"
          onClick={() => onNavigateLibrary('exam')}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#334155]/75 dark:text-slate-400 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          <span>Kho đề</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigateLibrary('practice')}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#334155]/75 dark:text-slate-400 cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>Luyện tập</span>
        </button>
        <button
          type="button"
          onClick={() => setSubView('list')}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>KSCL</span>
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#0079BC] dark:text-[#38BDF8] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Quản trị</span>
          </button>
        )}
      </nav>

      {/* Submit confirmation modal */}
      {showSubmitConfirm && activeExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-[#0F172A] p-5 space-y-4 shadow-xl">
            <h3 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
              Xác nhận nộp bài KSCL?
            </h3>
            <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-300 leading-relaxed">
              Bạn đã đánh dấu xong <strong>{activeProgress.done.length}/{activeExam.questions.length}</strong> câu. Sau khi nộp bài, hệ thống sẽ mở đáp án/thang điểm tự chấm 0,25đ{activeExam.videoUnlockMode === 'after_submit' ? ' và mở video chữa bài Google Drive.' : '.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 rounded-md border border-[#A0E9F8] text-xs font-semibold text-[#334155] dark:text-slate-200 cursor-pointer"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={submitKsclExam}
                className="px-4 py-2 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
              >
                Xác nhận nộp bài
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {pendingDeleteExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-rose-200 dark:border-rose-500/40 bg-white dark:bg-[#0F172A] p-5 space-y-4 shadow-xl">
            <h3 className="font-serif text-lg font-bold text-rose-700 dark:text-rose-300">
              Xóa đề Khảo sát chất lượng?
            </h3>
            <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-300 leading-relaxed">
              Bạn chắc chắn muốn xóa đề <strong>{pendingDeleteExam.title}</strong> khỏi hệ thống KSCL? Thao tác này không thể hoàn tác.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteExam(null)}
                disabled={deletingId === pendingDeleteExam.id}
                className="px-4 py-2 rounded-md border border-[#A0E9F8] text-xs font-semibold text-[#334155] dark:text-slate-200 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDelete(pendingDeleteExam)}
                disabled={deletingId === pendingDeleteExam.id}
                className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {deletingId === pendingDeleteExam.id ? 'Đang xóa...' : 'Xóa đề'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Editor Modal */}
      {showEditor && isAdmin && (
        <KsclEditorModal
          initialExam={editorExam}
          suggestedNumber={suggestedNextNumber}
          onClose={() => setShowEditor(false)}
          onSave={onSaveKsclExam}
        />
      )}

      {/* Admin JSON Import Modal */}
      {showImportModal && isAdmin && (
        <KsclImportJsonModal
          suggestedNumber={suggestedNextNumber}
          onClose={() => setShowImportModal(false)}
          onImport={async (exam) => {
            await onSaveKsclExam(exam);
            setImportNotice(
              `Đã nạp thành công ${exam.questions.length} câu tự luận vào "${exam.title}" (lưu trong kscl_exams).`
            );
            setSubView('list');
          }}
        />
      )}
    </div>
  );
};
