import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  FileJson,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Moon,
  Pencil,
  Plus,
  QrCode,
  ShieldCheck,
  Sun,
  Trash2,
  Unlock,
  Upload,
  Users,
  BarChart3,
} from 'lucide-react';
import { STANDARD_JSON_TEMPLATE } from '../data/defaultExam';
import { STANDARD_PRACTICE_TEMPLATE } from '../data/defaultPractice';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  AccountStatus,
  ContentCategory,
  DEFAULT_WATERMARK_PATH,
  ExamPaper,
  QuestionItem,
  SubmissionRecord,
  ThemeMode,
  UserAccount,
  UserRole,
  WatermarkConfig,
} from '../types';
import {
  formatVnScore,
  validateAndNormalizeExamJson,
  validateUsersJson,
} from '../utils/examParser';
import { formatScheduleVi } from '../utils/schedule';
import { downloadJsonFile } from '../utils/storage';
import { BrandMark } from './BrandMark';
import { ExamMatrixPanel } from './ExamMatrixPanel';
import { ExamScheduleModal } from './ExamScheduleModal';
import { QrCodeModal } from './QrCodeModal';
import { QuestionEditorModal } from './QuestionEditorModal';
import { TrackingTab } from './TrackingTab';

interface AdminPanelProps {
  currentUser: UserAccount;
  exams: ExamPaper[];
  practiceSets: ExamPaper[];
  submissions: SubmissionRecord[];
  activeExamId: string;
  activePracticeId: string;
  initialTab?: 'exams' | 'practice' | 'tracking';
  users: UserAccount[];
  watermark: WatermarkConfig;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectExam: (id: string) => void;
  onSelectPractice: (id: string) => void;
  onEnsurePaperLoaded?: (paper: ExamPaper) => Promise<ExamPaper>;
  onAddExam: (exam: ExamPaper) => void;
  onUpdateExam: (exam: ExamPaper) => void;
  onDeleteExam: (id: string) => void;
  onAddPractice: (item: ExamPaper) => void;
  onUpdatePractice: (item: ExamPaper) => void;
  onDeletePractice: (id: string) => void;
  onUpdateUsers: (users: UserAccount[]) => void;
  onCreateCloudUser?: (payload: {
    username: string;
    password: string;
    fullName: string;
    role: UserRole;
  }) => Promise<void>;
  onToggleCloudUserStatus?: (user: UserAccount) => Promise<void>;
  onDeleteCloudUser?: (user: UserAccount) => Promise<void>;
  signupDefaultStatus: AccountStatus;
  onChangeSignupDefaultStatus: (status: AccountStatus) => void | Promise<void>;
  onUpdateWatermark: (config: WatermarkConfig) => boolean;
  onBackToExam: () => void;
}

type AdminTab = 'exams' | 'practice' | 'tracking' | 'users' | 'watermark';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  exams,
  practiceSets,
  submissions,
  activeExamId,
  activePracticeId,
  initialTab = 'exams',
  users,
  watermark,
  theme,
  onToggleTheme,
  onSelectExam,
  onSelectPractice,
  onEnsurePaperLoaded,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onAddPractice,
  onUpdatePractice,
  onDeletePractice,
  onUpdateUsers,
  onCreateCloudUser,
  onToggleCloudUserStatus,
  onDeleteCloudUser,
  signupDefaultStatus,
  onChangeSignupDefaultStatus,
  onUpdateWatermark,
  onBackToExam,
}) => {
  const [tab, setTab] = useState<AdminTab>(initialTab);

  // Content JSON import state (shared UI, isolated per tab)
  const [jsonInput, setJsonInput] = useState('');
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);
  const [jsonSuccess, setJsonSuccess] = useState<string | null>(null);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [qrItem, setQrItem] = useState<ExamPaper | null>(null);
  const [scheduleItem, setScheduleItem] = useState<ExamPaper | null>(null);
  const [loadingSelected, setLoadingSelected] = useState(false);
  const [editingQuestionIdx, setEditingQuestionIdx] = useState<number | null>(null);
  const contentFileRef = useRef<HTMLInputElement>(null);

  const isPracticeTab = tab === 'practice';
  const currentCategory: ContentCategory = isPracticeTab ? 'practice' : 'exam';
  const currentList = isPracticeTab ? practiceSets : exams;
  const currentActiveId = isPracticeTab ? activePracticeId : activeExamId;
  const currentTemplate = isPracticeTab
    ? STANDARD_PRACTICE_TEMPLATE
    : STANDARD_JSON_TEMPLATE;
  const currentTemplateFilename = isPracticeTab
    ? 'mau-luyen-tap-chuyen-de-ltl.json'
    : 'mau-de-hsg-ltl.json';

  const selectInCurrentStore = isPracticeTab ? onSelectPractice : onSelectExam;
  const addInCurrentStore = isPracticeTab ? onAddPractice : onAddExam;
  const updateInCurrentStore = isPracticeTab ? onUpdatePractice : onUpdateExam;
  const deleteInCurrentStore = isPracticeTab ? onDeletePractice : onDeleteExam;

  const selectedItem = useMemo(
    () => currentList.find((e) => e.id === currentActiveId) ?? currentList[0],
    [currentList, currentActiveId]
  );

  const buildShareUrl = (item: ExamPaper): string => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const key = item.category === 'practice' ? 'practice' : 'exam';
    return `${base}?${key}=${encodeURIComponent(item.id)}`;
  };

  const handleCopyLink = async (item: ExamPaper) => {
    try {
      await navigator.clipboard.writeText(buildShareUrl(item));
      setCopiedLinkId(item.id);
      window.setTimeout(() => setCopiedLinkId(null), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleSelectRow = async (item: ExamPaper) => {
    selectInCurrentStore(item.id);
    if (onEnsurePaperLoaded && item.questions.length === 0) {
      setLoadingSelected(true);
      try {
        await onEnsurePaperLoaded(item);
      } finally {
        setLoadingSelected(false);
      }
    }
  };

  const handleSwitchTab = (nextTab: AdminTab) => {
    if (nextTab === tab) return;
    setTab(nextTab);
    setJsonErrors([]);
    setJsonSuccess(null);
    setJsonInput('');
    setCopiedTemplate(false);
    setEditingQuestionIdx(null);
  };

  const handleSaveEditedQuestion = (updated: QuestionItem) => {
    if (!selectedItem || editingQuestionIdx === null) return;
    const nextQuestions = selectedItem.questions
      .map((q, idx) => (idx === editingQuestionIdx ? updated : q))
      .sort((a, b) => a.number - b.number);
    const nextTotal = Number(
      nextQuestions.reduce((sum, q) => sum + q.points, 0).toFixed(2)
    );
    updateInCurrentStore({
      ...selectedItem,
      questions: nextQuestions,
      totalPoints: nextTotal,
    });
    setEditingQuestionIdx(null);
    setJsonSuccess(
      `Đã cập nhật Câu ${updated.number} (${updated.topic}) trong "${selectedItem.title}" thành công.`
    );
  };

  // User management state
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [userNotice, setUserNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editingPwdId, setEditingPwdId] = useState<string | null>(null);
  const [editingPwdVal, setEditingPwdVal] = useState('');
  const [savingPolicy, setSavingPolicy] = useState(false);
  const usersFileRef = useRef<HTMLInputElement>(null);

  const pendingUsersCount = useMemo(
    () => users.filter((u) => u.status === 'locked' && u.pendingApproval).length,
    [users]
  );

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      const aPending = a.status === 'locked' && a.pendingApproval ? 1 : 0;
      const bPending = b.status === 'locked' && b.pendingApproval ? 1 : 0;
      if (aPending !== bPending) return bPending - aPending;
      return 0;
    });
  }, [users]);

  // Watermark state
  const [wmNotice, setWmNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [wmPreviewFailed, setWmPreviewFailed] = useState(false);
  const wmFileRef = useRef<HTMLInputElement>(null);
  const wmPreviewSrc =
    watermark.type === 'custom' && watermark.customDataUrl
      ? watermark.customDataUrl
      : DEFAULT_WATERMARK_PATH;

  useEffect(() => {
    setWmPreviewFailed(false);
  }, [wmPreviewSrc, watermark.type]);

  const handleImportJsonText = () => {
    setJsonErrors([]);
    setJsonSuccess(null);
    if (!jsonInput.trim()) {
      setJsonErrors([
        isPracticeTab
          ? 'Vui lòng dán chuỗi JSON bộ luyện tập chuyên đề trước khi nhập.'
          : 'Vui lòng dán chuỗi JSON đề thi trước khi nhập.',
      ]);
      return;
    }
    const res = validateAndNormalizeExamJson(jsonInput, currentCategory);
    if (!res.ok) {
      setJsonErrors(res.errors);
      return;
    }
    addInCurrentStore(res.data);
    selectInCurrentStore(res.data.id);
    setJsonSuccess(
      `Đã nhập thành công vào ${isPracticeTab ? 'Kho luyện tập' : 'Kho đề'}: "${res.data.title}" (${res.data.questions.length} câu, tổng ${res.data.totalPoints.toFixed(1).replace('.', ',')} điểm).`
    );
    setJsonInput('');
  };

  const handleUploadContentFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setJsonErrors([]);
    setJsonSuccess(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const res = validateAndNormalizeExamJson(text, currentCategory);
      if (!res.ok) {
        setJsonErrors(res.errors);
        return;
      }
      addInCurrentStore(res.data);
      selectInCurrentStore(res.data.id);
      setJsonSuccess(
        `Đã tải file "${file.name}" và nhập vào ${isPracticeTab ? 'Kho luyện tập' : 'Kho đề'}: "${res.data.title}".`
      );
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(currentTemplate, null, 2)
      );
      setCopiedTemplate(true);
      window.setTimeout(() => setCopiedTemplate(false), 2000);
    } catch {
      setJsonInput(JSON.stringify(currentTemplate, null, 2));
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserNotice(null);
    const uname = newUsername.trim();
    const pwd = newPassword.trim();
    if (!uname || !pwd) {
      setUserNotice({
        type: 'err',
        text: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.',
      });
      return;
    }
    if (isFirebaseConfigured && onCreateCloudUser) {
      try {
        await onCreateCloudUser({
          username: uname,
          password: pwd,
          fullName: newFullName.trim() || uname,
          role: newRole,
        });
        setNewUsername('');
        setNewFullName('');
        setNewPassword('');
        setNewRole('student');
        setUserNotice({
          type: 'ok',
          text: `Đã tạo tài khoản Cloud "${uname}" (${newRole === 'admin' ? 'Giáo viên' : 'Học sinh'}).`,
        });
      } catch (err: any) {
        setUserNotice({
          type: 'err',
          text: err?.message ?? 'Không thể tạo tài khoản Firebase.',
        });
      }
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === uname.toLowerCase())) {
      setUserNotice({
        type: 'err',
        text: `Tên đăng nhập "${uname}" đã tồn tại.`,
      });
      return;
    }
    const created: UserAccount = {
      id: `u-${Date.now()}`,
      username: uname,
      fullName: newFullName.trim() || uname,
      password: pwd,
      role: newRole,
      status: 'active',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateUsers([...users, created]);
    setNewUsername('');
    setNewFullName('');
    setNewPassword('');
    setNewRole('student');
    setUserNotice({
      type: 'ok',
      text: `Đã tạo tài khoản "${created.username}" (${created.role === 'admin' ? 'Giáo viên' : 'Học sinh'}).`,
    });
  };

  const handleSelectSignupPolicy = async (nextStatus: AccountStatus) => {
    if (nextStatus === signupDefaultStatus || savingPolicy) return;
    setSavingPolicy(true);
    setUserNotice(null);
    try {
      await onChangeSignupDefaultStatus(nextStatus);
      setUserNotice({
        type: 'ok',
        text:
          nextStatus === 'active'
            ? 'Đã chuyển chế độ tự đăng ký sang "Mở ngay (active)". Học sinh đăng ký xong sẽ tự động vào làm bài.'
            : 'Đã chuyển chế độ tự đăng ký sang "Chờ giáo viên duyệt (locked)". Tài khoản mới cần giáo viên bấm mở khóa.',
      });
    } catch (err: any) {
      setUserNotice({
        type: 'err',
        text: err?.message ?? 'Không thể lưu cấu hình duyệt tài khoản.',
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const toggleUserLock = async (u: UserAccount) => {
    if (u.id === currentUser.id) {
      setUserNotice({
        type: 'err',
        text: 'Không thể tự khóa tài khoản quản trị đang đăng nhập.',
      });
      return;
    }
    const wasPending = u.status === 'locked' && Boolean(u.pendingApproval);
    if (isFirebaseConfigured && onToggleCloudUserStatus) {
      try {
        await onToggleCloudUserStatus(u);
        setUserNotice({
          type: 'ok',
          text:
            u.status === 'active'
              ? `Đã KHÓA tài khoản "${u.username}" (áp dụng thời gian thực).`
              : wasPending
                ? `Đã DUYỆT và mở khóa tài khoản "${u.username}".`
                : `Đã MỞ KHÓA tài khoản "${u.username}".`,
        });
      } catch (err: any) {
        setUserNotice({ type: 'err', text: err?.message ?? 'Không cập nhật được trạng thái.' });
      }
      return;
    }
    const nextStatus: AccountStatus = u.status === 'active' ? 'locked' : 'active';
    onUpdateUsers(
      users.map((item) =>
        item.id === u.id
          ? { ...item, status: nextStatus, pendingApproval: false }
          : item
      )
    );
    setUserNotice({
      type: 'ok',
      text:
        nextStatus === 'locked'
          ? `Đã KHÓA tài khoản "${u.username}".`
          : wasPending
            ? `Đã DUYỆT và mở khóa tài khoản "${u.username}".`
            : `Đã MỞ KHÓA tài khoản "${u.username}".`,
    });
  };

  const handleSavePassword = (userId: string) => {
    const pwd = editingPwdVal.trim();
    if (!pwd) {
      setUserNotice({ type: 'err', text: 'Mật khẩu mới không được để trống.' });
      return;
    }
    onUpdateUsers(
      users.map((u) => (u.id === userId ? { ...u, password: pwd } : u))
    );
    setEditingPwdId(null);
    setEditingPwdVal('');
    setUserNotice({ type: 'ok', text: 'Đã cập nhật mật khẩu thành công.' });
  };

  const handleDeleteUser = async (u: UserAccount) => {
    if (u.id === currentUser.id) {
      setUserNotice({
        type: 'err',
        text: 'Không thể xóa tài khoản quản trị đang đăng nhập.',
      });
      return;
    }
    if (isFirebaseConfigured && onDeleteCloudUser) {
      try {
        await onDeleteCloudUser(u);
        setUserNotice({ type: 'ok', text: `Đã xóa hồ sơ tài khoản "${u.username}".` });
      } catch (err: any) {
        setUserNotice({ type: 'err', text: err?.message ?? 'Không xóa được tài khoản.' });
      }
      return;
    }
    onUpdateUsers(users.filter((item) => item.id !== u.id));
    setUserNotice({ type: 'ok', text: `Đã xóa tài khoản "${u.username}".` });
  };

  const handleUploadUsersJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUserNotice(null);
    const reader = new FileReader();
    reader.onload = () => {
      const res = validateUsersJson(String(reader.result ?? ''));
      if (!res.ok) {
        setUserNotice({ type: 'err', text: res.errors.join(' ') });
        return;
      }
      const merged = [...res.data];
      if (!merged.some((u) => u.id === currentUser.id || u.username === currentUser.username)) {
        merged.unshift(currentUser);
      }
      onUpdateUsers(merged);
      setUserNotice({
        type: 'ok',
        text: `Đã nhập danh sách ${res.data.length} tài khoản từ file "${file.name}".`,
      });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleUploadWatermark = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWmNotice(null);

    if (!file.type.startsWith('image/')) {
      setWmNotice({ type: 'err', text: 'Vui lòng chọn file ảnh (PNG, JPG, WebP).' });
      return;
    }

    if (file.size > 2.2 * 1024 * 1024) {
      setWmNotice({
        type: 'err',
        text: 'Dung lượng ảnh vượt quá 2,2 MB. Vui lòng nén nhỏ ảnh để lưu mượt trên localStorage.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const saved = onUpdateWatermark({
        ...watermark,
        type: 'custom',
        customDataUrl: dataUrl,
      });
      if (saved) {
        setWmNotice({
          type: 'ok',
          text: `Đã tải lên watermark cá nhân "${file.name}" và lưu vào localStorage.`,
        });
      } else {
        setWmNotice({
          type: 'err',
          text: 'Bộ nhớ localStorage không đủ để lưu ảnh này. Vui lòng chọn ảnh nhẹ hơn.',
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const isContentTab = tab === 'exams' || tab === 'practice';

  return (
    <div className="min-h-screen flex flex-col relative z-10 font-sans">
      {/* Running header matching LTL specification */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm ltl-header-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-4 font-serif">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[13px] sm:text-[15px] font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
              ▸ Trang Quản trị Giáo viên
            </span>
            <span
              className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-sans font-medium whitespace-nowrap ${
                isFirebaseConfigured
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-[#334155] dark:text-slate-400'
              }`}
            >
              {isFirebaseConfigured ? (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Firebase Cloud</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>localStorage (chưa cấu hình .env)</span>
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <BrandMark size="sm" />
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
              title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển chế độ tối'}
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Back button & separated 4 tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToExam}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs sm:text-sm font-semibold text-[#003D8E] dark:text-[#7DD3FC] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại Kho học liệu</span>
          </button>

          <div className="flex items-center p-1 rounded-md bg-[#E0F8FA]/80 dark:bg-slate-800/90 border border-[#A0E9F8] dark:border-sky-400/25 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => handleSwitchTab('exams')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'exams'
                  ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                  : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Quản lý Kho đề ({exams.length})</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('practice')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'practice'
                  ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                  : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span>Kho luyện tập ({practiceSets.length})</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('tracking')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'tracking'
                  ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                  : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Theo dõi kết quả</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('users')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'users'
                  ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                  : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                Tài khoản ({users.length}
                {pendingUsersCount > 0 ? ` · ${pendingUsersCount} chờ duyệt` : ''})
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('watermark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'watermark'
                  ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white'
                  : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Watermark LTL</span>
            </button>
          </div>
        </div>

        {/* CONTENT TABS: Separated Kho đề / Kho luyện tập management */}
        {isContentTab && (
          <div className="space-y-6">
            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                    {isPracticeTab
                      ? 'Danh sách bộ luyện tập chuyên đề đã lưu'
                      : 'Danh sách đề thi HSG đã lưu'}
                  </h2>
                  <p className="text-xs text-[#334155] dark:text-slate-400 mt-0.5">
                    {isPracticeTab
                      ? 'Dữ liệu gốc tải lười từ public/data/practice/ (10 chuyên đề). Chỉnh sửa/lịch mở sẽ lưu riêng.'
                      : 'Dữ liệu gốc tải lười từ public/data/exams/ (14 đề HSG). Có thể chia sẻ link/QR và đặt lịch thi.'}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#003D8E]/40 dark:border-sky-400/30 text-left text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                      <th className="py-2.5 pr-3">
                        {isPracticeTab ? 'Tên bộ chuyên đề' : 'Tên đề thi'}
                      </th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Chế độ</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Đáp án</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Đầu đề 2 cột</th>
                      <th className="py-2.5 pl-2 text-right whitespace-nowrap">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentList.map((item) => {
                      const isActive = item.id === selectedItem?.id;
                      return (
                        <tr
                          key={item.id}
                          className="border-b border-[#A0E9F8]/60 dark:border-sky-400/15 last:border-b-0"
                        >
                          <td className="py-3 pr-3 min-w-[220px]">
                            <button
                              type="button"
                              onClick={() => handleSelectRow(item)}
                              className="text-left group cursor-pointer"
                            >
                              <p
                                className={`font-serif text-sm font-bold group-hover:underline ${
                                  isActive
                                    ? 'text-[#003D8E] dark:text-[#7DD3FC]'
                                    : 'text-[#0F172A] dark:text-slate-100'
                                }`}
                              >
                                {isActive ? '▸ ' : ''}
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[#334155] dark:text-slate-400 tabular-nums">
                                {item.questionCount ?? (item.questions.length || 10)} câu ·{' '}
                                {item.totalPoints.toFixed(1).replace('.', ',')} điểm ·{' '}
                                {item.durationMinutes} phút
                                {isPracticeTab && item.primaryTopic
                                  ? ` · ${item.primaryTopic}`
                                  : ''}
                                {(item.startTime || item.endTime) &&
                                  ` · Lịch: ${formatScheduleVi(item.startTime)} → ${formatScheduleVi(item.endTime)}`}
                                {isActive && ' · Đang chọn'}
                              </p>
                            </button>
                          </td>

                          <td className="py-3 px-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                updateInCurrentStore({
                                  ...item,
                                  mode: item.mode === 'mock' ? 'practice' : 'mock',
                                })
                              }
                              className={`px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                                item.mode === 'mock'
                                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300'
                                  : 'bg-[#E0F8FA]/80 dark:bg-sky-950/50 border-[#A0E9F8] dark:border-sky-400/35 text-[#003D8E] dark:text-[#7DD3FC]'
                              }`}
                            >
                              {item.mode === 'mock' ? 'Thi thử' : 'Luyện tập'}
                            </button>
                          </td>

                          <td className="py-3 px-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                updateInCurrentStore({
                                  ...item,
                                  answersUnlocked: !item.answersUnlocked,
                                })
                              }
                              disabled={item.mode === 'practice'}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                                item.mode === 'mock' && !item.answersUnlocked
                                  ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                              }`}
                              title={
                                item.mode === 'practice'
                                  ? 'Chế độ Luyện tập luôn cho học sinh mở xem gợi ý khi làm'
                                  : 'Mở hoặc khóa gợi ý cho học sinh ở chế độ Thi thử'
                              }
                            >
                              {item.mode === 'mock' && !item.answersUnlocked ? (
                                <>
                                  <Lock className="w-3 h-3" />
                                  <span>Đang khóa</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3 h-3" />
                                  <span>Đang mở</span>
                                </>
                              )}
                            </button>
                          </td>

                          <td className="py-3 px-2 whitespace-nowrap">
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#334155] dark:text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.headerMeta.showOfficialHeader}
                                onChange={(e) =>
                                  updateInCurrentStore({
                                    ...item,
                                    headerMeta: {
                                      ...item.headerMeta,
                                      showOfficialHeader: e.target.checked,
                                    },
                                  })
                                }
                                className="accent-[#003D8E] dark:accent-[#38BDF8]"
                              />
                              <span>Hiện</span>
                            </label>
                          </td>

                          <td className="py-3 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopyLink(item)}
                                className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                                title="Copy link chia sẻ"
                              >
                                {copiedLinkId === item.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Link2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setQrItem(item)}
                                className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#0079BC] dark:text-[#38BDF8] cursor-pointer"
                                title="Tạo mã QR"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setScheduleItem(item)}
                                className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                                title="Lịch mở/đóng đề"
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const full =
                                    onEnsurePaperLoaded && item.questions.length === 0
                                      ? await onEnsurePaperLoaded(item)
                                      : item;
                                  downloadJsonFile(`${item.id}.json`, full);
                                }}
                                className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                                title="Xuất ra file .json"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={currentList.length <= 1}
                                onClick={() => deleteInCurrentStore(item.id)}
                                className="p-1.5 rounded border border-[#A0E9F8] dark:border-rose-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:border-rose-300 text-rose-700 dark:text-rose-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                title={
                                  currentList.length <= 1
                                    ? 'Cần giữ ít nhất 1 mục trong kho này'
                                    : 'Xóa khỏi kho hiện tại'
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Import JSON panel strictly scoped to active store */}
            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                    {isPracticeTab
                      ? 'Nhập bộ luyện tập chuyên đề bằng JSON'
                      : 'Nhập đề thi HSG & đáp án bằng JSON'}
                  </h2>
                  <p className="text-xs text-[#334155] dark:text-slate-400 mt-0.5">
                    {isPracticeTab
                      ? 'Hỗ trợ chuẩn luyện tập chuyên đề (topicNumber, method, idea, hint, stem, solution, finalAnswer) với định dạng điểm (0,75đ) hoặc (0,75 điểm). Tự động gán vào Kho luyện tập.'
                      : 'Hỗ trợ cả chuẩn JSON mới (content, solutionSteps, rubric) và định dạng đề minh họa (stem, solution, skill). Tự động gán vào Kho đề.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile(currentTemplateFilename, currentTemplate)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {isPracticeTab
                        ? 'Tải JSON mẫu luyện tập'
                        : 'Tải JSON mẫu đề thi'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#0079BC] dark:text-[#38BDF8] cursor-pointer"
                  >
                    {copiedTemplate ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Đã sao chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Sao chép JSON mẫu</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={contentFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleUploadContentFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => contentFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#003D8E] dark:border-sky-400/50 bg-[#E0F8FA]/80 dark:bg-sky-950/50 hover:bg-[#E0F8FA] dark:hover:bg-sky-900/60 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Tải lên file .json</span>
                  </button>
                  <span className="text-xs text-[#334155] dark:text-slate-400">
                    hoặc dán trực tiếp chuỗi JSON vào ô bên dưới
                  </span>
                </div>

                <textarea
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  rows={10}
                  placeholder={
                    isPracticeTab
                      ? '{ "topicNumber": 2, "title": "Chuyên đề 02: Dãy số", "questions": [ ... ] }'
                      : '{ "title": "Đề minh họa số 12", "durationMinutes": 180, "questions": [ ... ] }'
                  }
                  className="w-full rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900/80 p-3 font-mono text-xs text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/45 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                />

                {jsonErrors.length > 0 && (
                  <div
                    role="alert"
                    className="rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50/95 dark:bg-rose-950/50 p-3.5 space-y-1 text-xs text-rose-800 dark:text-rose-200"
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>Không thể nhập JSON, vui lòng kiểm tra các lỗi sau:</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {jsonErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {jsonSuccess && (
                  <div className="rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/95 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{jsonSuccess}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleImportJsonText}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] dark:hover:bg-[#0369A1] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {isPracticeTab
                      ? 'Kiểm tra & Nhập vào Kho luyện tập'
                      : 'Kiểm tra & Nhập vào Kho đề'}
                  </span>
                </button>
              </div>
            </section>

            {/* Automatic Matrix Analytics + Visual Question Editor scoped to selected item */}
            {selectedItem &&
              (loadingSelected || selectedItem.questions.length === 0 ? (
                <div className="ltl-card rounded-lg p-8 flex flex-col items-center justify-center gap-3 text-center">
                  {loadingSelected ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin text-[#0079BC]" />
                      <p className="text-xs text-[#334155] dark:text-slate-300">
                        Đang tải chi tiết câu hỏi của &ldquo;{selectedItem.title}&rdquo;...
                      </p>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectRow(selectedItem)}
                      className="px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                    >
                      Tải chi tiết câu hỏi &amp; ma trận ({selectedItem.title})
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <ExamMatrixPanel exam={selectedItem} />

                  <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
                    <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                        Chỉnh sửa trực quan từng câu hỏi ({selectedItem.title})
                      </h2>
                      <span className="text-xs text-[#334155] dark:text-slate-400">
                        Bấm &ldquo;Sửa&rdquo; để chỉnh nội dung, đáp án, biểu điểm kèm xem trước KaTeX
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs sm:text-[13px] border-collapse">
                        <thead>
                          <tr className="border-b border-[#003D8E]/40 dark:border-sky-400/30 text-left text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                            <th className="py-2 pr-3 whitespace-nowrap">Câu</th>
                            <th className="py-2 px-2">
                              {isPracticeTab ? 'Chuyên đề / Phương pháp' : 'Chuyên đề'}
                            </th>
                            <th className="py-2 px-2 whitespace-nowrap">Độ khó</th>
                            <th className="py-2 px-2 text-right whitespace-nowrap">Điểm</th>
                            <th className="py-2 px-2 text-right whitespace-nowrap">Ý biểu điểm</th>
                            <th className="py-2 pl-2 text-right whitespace-nowrap">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedItem.questions.map((q, idx) => (
                            <tr
                              key={`${selectedItem.id}-${q.number}-${idx}`}
                              className="border-b border-[#A0E9F8]/60 dark:border-sky-400/15 last:border-b-0"
                            >
                              <td className="py-2.5 pr-3 font-bold text-[#003D8E] dark:text-[#7DD3FC] whitespace-nowrap">
                                Câu {q.number}:[LTL]
                              </td>
                              <td className="py-2.5 px-2 text-[#0F172A] dark:text-slate-100">
                                <p>{q.topic}</p>
                                {isPracticeTab && q.method && (
                                  <p className="text-[11px] text-[#334155] dark:text-slate-400">
                                    {q.method}
                                  </p>
                                )}
                              </td>
                              <td className="py-2.5 px-2 whitespace-nowrap">
                                <span
                                  className={
                                    q.difficulty === 'Vận dụng cao / Phân loại HSG'
                                      ? 'text-[#B45309] dark:text-amber-300 font-medium'
                                      : 'text-[#0079BC] dark:text-[#38BDF8] font-medium'
                                  }
                                >
                                  {q.rawDifficulty || q.difficulty}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 text-right font-bold italic text-[#0079BC] dark:text-[#38BDF8] tabular-nums whitespace-nowrap">
                                {formatVnScore(q.points).replace(/[()]/g, '')}
                              </td>
                              <td className="py-2.5 px-2 text-right text-[#334155] dark:text-slate-300 tabular-nums whitespace-nowrap">
                                {q.rubric.length} ý
                              </td>
                              <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setEditingQuestionIdx(idx)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Sửa</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              ))}
          </div>
        )}

        {/* TAB: Tracking & CSV Export */}
        {tab === 'tracking' && (
          <TrackingTab
            users={users}
            exams={exams}
            practiceSets={practiceSets}
            submissions={submissions}
          />
        )}

        {/* TAB 3: Users & Lock Management */}
        {tab === 'users' && (
          <div className="space-y-6">
            {/* Teacher approval policy for student self-registration */}
            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#003D8E] dark:text-[#7DD3FC]" />
                  <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                    Tài khoản tự đăng ký mặc định
                  </h2>
                </div>
                {savingPolicy && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#0079BC] dark:text-[#38BDF8]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang lưu...</span>
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Cấu hình tài khoản tự đăng ký mặc định"
                className="grid grid-cols-1 md:grid-cols-2 gap-3"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={signupDefaultStatus === 'active'}
                  disabled={savingPolicy}
                  onClick={() => handleSelectSignupPolicy('active')}
                  className={`text-left rounded-md border p-3.5 transition-colors cursor-pointer disabled:opacity-60 ${
                    signupDefaultStatus === 'active'
                      ? 'border-[#003D8E] dark:border-[#38BDF8] bg-[#E0F8FA]/80 dark:bg-sky-950/50'
                      : 'border-[#A0E9F8] dark:border-sky-400/25 bg-white/80 dark:bg-slate-900/60 hover:bg-[#F4FAFC] dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                      Mở ngay (active)
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        signupDefaultStatus === 'active'
                          ? 'border-[#003D8E] dark:border-[#38BDF8] bg-[#003D8E] dark:bg-[#0284C7] text-white'
                          : 'border-[#94A3B8] dark:border-slate-600'
                      }`}
                    >
                      {signupDefaultStatus === 'active' && <Check className="w-3 h-3" />}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                    Học sinh đăng ký xong sẽ tự động đăng nhập và vào làm bài ngay.
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={signupDefaultStatus === 'locked'}
                  disabled={savingPolicy}
                  onClick={() => handleSelectSignupPolicy('locked')}
                  className={`text-left rounded-md border p-3.5 transition-colors cursor-pointer disabled:opacity-60 ${
                    signupDefaultStatus === 'locked'
                      ? 'border-[#003D8E] dark:border-[#38BDF8] bg-[#E0F8FA]/80 dark:bg-sky-950/50'
                      : 'border-[#A0E9F8] dark:border-sky-400/25 bg-white/80 dark:bg-slate-900/60 hover:bg-[#F4FAFC] dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                      Chờ giáo viên duyệt (locked)
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        signupDefaultStatus === 'locked'
                          ? 'border-[#003D8E] dark:border-[#38BDF8] bg-[#003D8E] dark:bg-[#0284C7] text-white'
                          : 'border-[#94A3B8] dark:border-slate-600'
                      }`}
                    >
                      {signupDefaultStatus === 'locked' && <Check className="w-3 h-3" />}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                    Tài khoản mới ở trạng thái chờ duyệt để tránh người lạ vào xem đề; giáo viên bấm &ldquo;Duyệt / Mở khóa&rdquo; mới đăng nhập được.
                  </p>
                </button>
              </div>
            </section>

            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                  Thêm tài khoản mới
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={usersFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleUploadUsersJson}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => usersFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Nhập DS JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile('danh-sach-tai-khoan-ltl.json', users)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#0079BC] dark:text-[#38BDF8] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Xuất DS JSON</span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleAddUser}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                    Tên đăng nhập
                  </label>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Ví dụ: hs03"
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900/80 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/45 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="Nguyễn Văn B"
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900/80 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/45 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                    Mật khẩu
                  </label>
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900/80 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/45 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                    Vai trò
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/85 dark:bg-slate-900/80 text-[#0F172A] dark:text-slate-100"
                  >
                    <option value="student">Học sinh</option>
                    <option value="admin">Giáo viên / Admin</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] dark:hover:bg-[#0369A1] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm tài khoản</span>
                </button>
              </form>

              {userNotice && (
                <div
                  className={`rounded-md border px-3.5 py-2 text-xs flex items-center gap-2 ${
                    userNotice.type === 'ok'
                      ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/95 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                      : 'border-rose-300 dark:border-rose-500/40 bg-rose-50/95 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {userNotice.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{userNotice.text}</span>
                </div>
              )}
            </section>

            {/* User Table */}
            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-3">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                  Danh sách tài khoản ({users.length})
                </h2>
                {pendingUsersCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{pendingUsersCount} tài khoản đang chờ duyệt</span>
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#003D8E]/40 dark:border-sky-400/30 text-left text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                      <th className="py-2.5 pr-3">Tài khoản</th>
                      <th className="py-2.5 px-2">Họ tên</th>
                      <th className="py-2.5 px-2">Vai trò</th>
                      <th className="py-2.5 px-2">Mật khẩu</th>
                      <th className="py-2.5 px-2">Trạng thái</th>
                      <th className="py-2.5 pl-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedUsers.map((u) => {
                      const isPending = u.status === 'locked' && Boolean(u.pendingApproval);
                      return (
                        <tr
                          key={u.id}
                          className={`border-b border-[#A0E9F8]/60 dark:border-sky-400/15 last:border-b-0 text-xs sm:text-[13px] ${
                            isPending ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                          }`}
                        >
                          <td className="py-3 pr-3 font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                            {u.username}
                          </td>
                          <td className="py-3 px-2 text-[#0F172A] dark:text-slate-100">
                            {u.fullName}
                          </td>
                          <td className="py-3 px-2 text-[#334155] dark:text-slate-300">
                            {u.role === 'admin' ? 'Giáo viên' : 'Học sinh'}
                          </td>
                          <td className="py-3 px-2">
                            {!isFirebaseConfigured && editingPwdId === u.id ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editingPwdVal}
                                  onChange={(e) => setEditingPwdVal(e.target.value)}
                                  className="w-24 px-2 py-1 text-xs border border-[#0079BC] dark:border-sky-400/50 rounded bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                                  placeholder="MK mới"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSavePassword(u.id)}
                                  className="px-2 py-1 rounded bg-[#003D8E] dark:bg-[#0284C7] text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Lưu
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPwdId(null)}
                                  className="px-2 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-[#334155] dark:text-slate-300 text-[11px] cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </div>
                            ) : (
                              <span className="font-mono text-[#334155] dark:text-slate-300">
                                {u.password}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2 whitespace-nowrap">
                            {isPending ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                <span>Chờ duyệt</span>
                              </span>
                            ) : (
                              <span
                                className={`font-semibold ${
                                  u.status === 'locked'
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : 'text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {u.status === 'locked' ? 'Đang khóa' : 'Đang mở'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {!isFirebaseConfigured && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPwdId(u.id);
                                    setEditingPwdVal(u.password);
                                  }}
                                  className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
                                  title="Đổi mật khẩu"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => toggleUserLock(u)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                                  u.status === 'locked'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                                    : 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                                }`}
                              >
                                {u.status === 'locked' ? (
                                  <>
                                    <Unlock className="w-3 h-3" />
                                    <span>{isPending ? 'Duyệt / Mở khóa' : 'Mở khóa'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3 h-3" />
                                    <span>Khóa</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={u.id === currentUser.id}
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded border border-[#A0E9F8] dark:border-rose-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:border-rose-300 text-rose-700 dark:text-rose-300 disabled:opacity-40 cursor-pointer"
                                title="Xóa tài khoản"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: Watermark Song Ngư – LTL */}
        {tab === 'watermark' && (
          <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-5">
            <div className="pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20">
              <h2 className="font-serif text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                Quản lý Watermark Song Ngư – LTL
              </h2>
              <p className="text-xs text-[#334155] dark:text-slate-400 mt-0.5">
                Watermark hiển thị ở chính giữa phía sau đề thi và trên các trang in ấn. Các card câu hỏi dùng nền bán trong suốt để không che khuất biểu trưng.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                    Chọn kiểu watermark hiển thị:
                  </p>
                  <div className="space-y-2 text-xs sm:text-[13px]">
                    <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/75 dark:bg-slate-800/70 cursor-pointer">
                      <input
                        type="radio"
                        name="wm-type"
                        checked={watermark.type === 'default-pisces'}
                        onChange={() =>
                          onUpdateWatermark({
                            ...watermark,
                            type: 'default-pisces',
                          })
                        }
                        className="accent-[#003D8E] dark:accent-[#38BDF8]"
                      />
                      <span className="font-medium text-[#0F172A] dark:text-slate-100">
                        Biểu trưng Song Ngư – LTL (mặc định đi kèm)
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/75 dark:bg-slate-800/70 cursor-pointer">
                      <input
                        type="radio"
                        name="wm-type"
                        checked={watermark.type === 'monogram'}
                        onChange={() =>
                          onUpdateWatermark({ ...watermark, type: 'monogram' })
                        }
                        className="accent-[#003D8E] dark:accent-[#38BDF8]"
                      />
                      <span className="font-medium text-[#0F172A] dark:text-slate-100">
                        Biểu tượng chữ LTL cách điệu tối giản
                      </span>
                    </label>

                    {watermark.customDataUrl && (
                      <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/75 dark:bg-slate-800/70 cursor-pointer">
                        <input
                          type="radio"
                          name="wm-type"
                          checked={watermark.type === 'custom'}
                          onChange={() =>
                            onUpdateWatermark({ ...watermark, type: 'custom' })
                          }
                          className="accent-[#003D8E] dark:accent-[#38BDF8]"
                        />
                        <span className="font-medium text-[#0F172A] dark:text-slate-100">
                          Ảnh watermark cá nhân đã tải lên
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label
                      htmlFor="wm-opacity"
                      className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]"
                    >
                      Độ mờ watermark
                    </label>
                    <span className="font-bold text-[#0079BC] dark:text-[#38BDF8] tabular-nums">
                      {Math.round((watermark.opacity ?? 0.15) * 100)}%
                    </span>
                  </div>
                  <input
                    id="wm-opacity"
                    type="range"
                    min={0.06}
                    max={0.28}
                    step={0.01}
                    value={watermark.opacity ?? 0.15}
                    onChange={(e) =>
                      onUpdateWatermark({
                        ...watermark,
                        opacity: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-[#003D8E] dark:accent-[#38BDF8]"
                  />
                </div>

                <div className="space-y-2">
                  <input
                    ref={wmFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadWatermark}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => wmFileRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] dark:hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Tải lên file ảnh watermark cá nhân (.png)</span>
                  </button>
                  <p className="text-[11px] text-[#334155] dark:text-slate-400">
                    Khuyến nghị dùng file PNG nền trong suốt (tối đa 2,2 MB), tự động lưu base64 vào localStorage.
                  </p>
                </div>

                {wmNotice && (
                  <div
                    className={`rounded-md border px-3.5 py-2 text-xs flex items-center gap-2 ${
                      wmNotice.type === 'ok'
                        ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/95 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                        : 'border-rose-300 dark:border-rose-500/40 bg-rose-50/95 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    {wmNotice.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{wmNotice.text}</span>
                  </div>
                )}
              </div>

              {/* Preview paper frame (always white to preview printed paper accurately) */}
              <div className="relative rounded-lg border border-[#A0E9F8] bg-white h-72 flex items-center justify-center overflow-hidden p-6">
                {watermark.type === 'monogram' || wmPreviewFailed ? (
                  <div
                    className="flex flex-col items-center justify-center border-2 border-[#003D8E] rounded-full w-44 h-44"
                    style={{ opacity: watermark.opacity ?? 0.15 }}
                  >
                    <span className="font-serif text-5xl font-bold tracking-[0.18em] text-[#003D8E] pl-[0.18em]">
                      LTL
                    </span>
                    <span className="font-serif italic text-xs tracking-widest text-[#0079BC] mt-1">
                      Lý Vân Phong
                    </span>
                  </div>
                ) : (
                  <img
                    src={wmPreviewSrc}
                    alt="Xem trước watermark"
                    onError={() => setWmPreviewFailed(true)}
                    referrerPolicy="no-referrer"
                    className="w-52 h-52 object-contain"
                    style={{ opacity: watermark.opacity ?? 0.15 }}
                  />
                )}
                <div className="relative z-10 max-w-xs text-center font-serif text-sm text-[#0F172A] leading-relaxed">
                  <span className="font-bold text-[#003D8E]">Câu 1:[LTL]</span>{' '}
                  <span className="font-bold italic text-[#0079BC]">(2,0 điểm)</span>{' '}
                  Bản xem trước độ hiển thị watermark trên nền giấy thi trắng.
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {selectedItem &&
        editingQuestionIdx !== null &&
        selectedItem.questions[editingQuestionIdx] && (
          <QuestionEditorModal
            question={selectedItem.questions[editingQuestionIdx]}
            onSave={handleSaveEditedQuestion}
            onCancel={() => setEditingQuestionIdx(null)}
          />
        )}

      {qrItem && (
        <QrCodeModal
          item={qrItem}
          shareUrl={buildShareUrl(qrItem)}
          onClose={() => setQrItem(null)}
        />
      )}

      {scheduleItem && (
        <ExamScheduleModal
          item={scheduleItem}
          onSave={(patch) => {
            const updater =
              scheduleItem.category === 'practice'
                ? onUpdatePractice
                : onUpdateExam;
            updater({
              ...scheduleItem,
              startTime: patch.startTime,
              endTime: patch.endTime,
              autoUnlockAfterClose: patch.autoUnlockAfterClose,
            });
            setScheduleItem(null);
            setJsonSuccess(`Đã cập nhật lịch mở/đóng cho "${scheduleItem.title}".`);
          }}
          onClose={() => setScheduleItem(null)}
        />
      )}
    </div>
  );
};
