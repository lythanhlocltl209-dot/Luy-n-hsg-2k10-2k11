import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileJson,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Upload,
  Users,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { STANDARD_JSON_TEMPLATE } from '../data/defaultExam';
import {
  BRAND_NAME,
  DEFAULT_WATERMARK_PATH,
  ExamPaper,
  UserAccount,
  UserRole,
  WatermarkConfig,
} from '../types';
import {
  validateAndNormalizeExamJson,
  validateUsersJson,
} from '../utils/examParser';
import { downloadJsonFile } from '../utils/storage';

interface AdminPanelProps {
  currentUser: UserAccount;
  exams: ExamPaper[];
  activeExamId: string;
  users: UserAccount[];
  watermark: WatermarkConfig;
  onSelectExam: (id: string) => void;
  onAddExam: (exam: ExamPaper) => void;
  onUpdateExam: (exam: ExamPaper) => void;
  onDeleteExam: (id: string) => void;
  onUpdateUsers: (users: UserAccount[]) => void;
  onUpdateWatermark: (config: WatermarkConfig) => boolean;
  onBackToExam: () => void;
}

type AdminTab = 'exams' | 'users' | 'watermark';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  exams,
  activeExamId,
  users,
  watermark,
  onSelectExam,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onUpdateUsers,
  onUpdateWatermark,
  onBackToExam,
}) => {
  const [tab, setTab] = useState<AdminTab>('exams');

  // Exam JSON import state
  const [jsonInput, setJsonInput] = useState('');
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);
  const [jsonSuccess, setJsonSuccess] = useState<string | null>(null);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const examFileRef = useRef<HTMLInputElement>(null);

  // User management state
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [userNotice, setUserNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editingPwdId, setEditingPwdId] = useState<string | null>(null);
  const [editingPwdVal, setEditingPwdVal] = useState('');
  const usersFileRef = useRef<HTMLInputElement>(null);

  // Watermark state
  const [wmNotice, setWmNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const wmFileRef = useRef<HTMLInputElement>(null);

  const handleImportJsonText = () => {
    setJsonErrors([]);
    setJsonSuccess(null);
    if (!jsonInput.trim()) {
      setJsonErrors(['Vui lòng dán chuỗi JSON đề thi trước khi nhập.']);
      return;
    }
    const res = validateAndNormalizeExamJson(jsonInput);
    if (!res.ok) {
      setJsonErrors(res.errors);
      return;
    }
    onAddExam(res.data);
    onSelectExam(res.data.id);
    setJsonSuccess(
      `Đã nhập thành công đề "${res.data.title}" (${res.data.questions.length} câu, tổng ${res.data.totalPoints.toFixed(1).replace('.', ',')} điểm).`
    );
    setJsonInput('');
  };

  const handleUploadExamFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setJsonErrors([]);
    setJsonSuccess(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const res = validateAndNormalizeExamJson(text);
      if (!res.ok) {
        setJsonErrors(res.errors);
        return;
      }
      onAddExam(res.data);
      onSelectExam(res.data.id);
      setJsonSuccess(
        `Đã tải file "${file.name}" và nhập đề "${res.data.title}" thành công.`
      );
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(STANDARD_JSON_TEMPLATE, null, 2)
      );
      setCopiedTemplate(true);
      window.setTimeout(() => setCopiedTemplate(false), 2000);
    } catch {
      setJsonInput(JSON.stringify(STANDARD_JSON_TEMPLATE, null, 2));
    }
  };

  const handleAddUser = (e: React.FormEvent) => {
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

  const toggleUserLock = (u: UserAccount) => {
    if (u.id === currentUser.id) {
      setUserNotice({
        type: 'err',
        text: 'Không thể tự khóa tài khoản quản trị đang đăng nhập.',
      });
      return;
    }
    const nextStatus = u.status === 'active' ? 'locked' : 'active';
    onUpdateUsers(
      users.map((item) =>
        item.id === u.id ? { ...item, status: nextStatus } : item
      )
    );
    setUserNotice({
      type: 'ok',
      text:
        nextStatus === 'locked'
          ? `Đã KHÓA tài khoản "${u.username}".`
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

  const handleDeleteUser = (u: UserAccount) => {
    if (u.id === currentUser.id) {
      setUserNotice({
        type: 'err',
        text: 'Không thể xóa tài khoản quản trị đang đăng nhập.',
      });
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
      // Keep current admin account so teacher never locks themselves out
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

  return (
    <div className="min-h-screen flex flex-col relative z-10 font-sans">
      {/* Running header matching LTL specification */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm ltl-header-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-4 font-serif">
          <div className="text-[13px] sm:text-[15px] font-bold text-[#003D8E] truncate">
            ▸ Trang Quản trị Giáo viên
          </div>
          <div className="text-[13px] sm:text-[15px] font-bold text-[#0079BC] whitespace-nowrap shrink-0">
            {BRAND_NAME}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Back button & tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToExam}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#A0E9F8] bg-white/85 hover:bg-[#E0F8FA] text-xs sm:text-sm font-semibold text-[#003D8E] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại giao diện đề thi</span>
          </button>

          <div className="flex items-center p-1 rounded-md bg-[#E0F8FA]/80 border border-[#A0E9F8] overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setTab('exams')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'exams'
                  ? 'bg-[#003D8E] text-white'
                  : 'text-[#003D8E] hover:bg-white/70'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Đề thi & JSON ({exams.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'users'
                  ? 'bg-[#003D8E] text-white'
                  : 'text-[#003D8E] hover:bg-white/70'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Tài khoản ({users.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('watermark')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'watermark'
                  ? 'bg-[#003D8E] text-white'
                  : 'text-[#003D8E] hover:bg-white/70'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Watermark LTL</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Exams & JSON import */}
        {tab === 'exams' && (
          <div className="space-y-6">
            {/* Saved exams list */}
            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#003D8E]">
                  Danh sách đề thi đã lưu
                </h2>
                <span className="text-xs text-[#334155]">
                  Bấm để chọn đề hiển thị, đổi chế độ Luyện tập / Thi thử hoặc khóa đáp án
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#003D8E]/40 text-left text-xs font-bold text-[#003D8E]">
                      <th className="py-2.5 pr-3">Tên đề thi</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Chế độ</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Đáp án</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Đầu đề Sở</th>
                      <th className="py-2.5 pl-2 text-right whitespace-nowrap">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exams.map((ex) => {
                      const isActive = ex.id === activeExamId;
                      return (
                        <tr
                          key={ex.id}
                          className="border-b border-[#A0E9F8]/60 last:border-b-0"
                        >
                          <td className="py-3 pr-3 min-w-[220px]">
                            <button
                              type="button"
                              onClick={() => onSelectExam(ex.id)}
                              className="text-left group cursor-pointer"
                            >
                              <p
                                className={`font-serif text-sm font-bold group-hover:underline ${
                                  isActive ? 'text-[#003D8E]' : 'text-[#0F172A]'
                                }`}
                              >
                                {isActive ? '▸ ' : ''}
                                {ex.title}
                              </p>
                              <p className="text-[11px] text-[#334155] tabular-nums">
                                {ex.questions.length} câu · {ex.totalPoints.toFixed(1).replace('.', ',')} điểm · {ex.durationMinutes} phút
                                {isActive && ' · Đang hiển thị'}
                              </p>
                            </button>
                          </td>

                          <td className="py-3 px-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateExam({
                                  ...ex,
                                  mode: ex.mode === 'mock' ? 'practice' : 'mock',
                                })
                              }
                              className={`px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                                ex.mode === 'mock'
                                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                                  : 'bg-[#E0F8FA]/80 border-[#A0E9F8] text-[#003D8E]'
                              }`}
                            >
                              {ex.mode === 'mock' ? 'Thi thử' : 'Luyện tập'}
                            </button>
                          </td>

                          <td className="py-3 px-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateExam({
                                  ...ex,
                                  answersUnlocked: !ex.answersUnlocked,
                                })
                              }
                              disabled={ex.mode === 'practice'}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                                ex.mode === 'mock' && !ex.answersUnlocked
                                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                                  : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              }`}
                              title={
                                ex.mode === 'practice'
                                  ? 'Chế độ Luyện tập luôn cho học sinh mở xem đáp án'
                                  : 'Mở hoặc khóa đáp án cho học sinh ở chế độ Thi thử'
                              }
                            >
                              {ex.mode === 'mock' && !ex.answersUnlocked ? (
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
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#334155] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={ex.headerMeta.showOfficialHeader}
                                onChange={(e) =>
                                  onUpdateExam({
                                    ...ex,
                                    headerMeta: {
                                      ...ex.headerMeta,
                                      showOfficialHeader: e.target.checked,
                                    },
                                  })
                                }
                                className="accent-[#003D8E]"
                              />
                              <span>Hiện</span>
                            </label>
                          </td>

                          <td className="py-3 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  downloadJsonFile(
                                    `${ex.id}.json`,
                                    ex
                                  )
                                }
                                className="p-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-[#E0F8FA] text-[#003D8E] cursor-pointer"
                                title="Xuất đề ra file .json"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={exams.length <= 1}
                                onClick={() => onDeleteExam(ex.id)}
                                className="p-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-rose-50 hover:border-rose-300 text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                title={
                                  exams.length <= 1
                                    ? 'Cần giữ ít nhất 1 đề trong hệ thống'
                                    : 'Xóa đề thi'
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

            {/* Import JSON panel */}
            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#003D8E]">
                    Nhập đề thi & đáp án bằng JSON
                  </h2>
                  <p className="text-xs text-[#334155] mt-0.5">
                    Hỗ trợ cả chuẩn JSON mới (content, solutionSteps, rubric) và định dạng đề minh họa (stem, solution, skill).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile('mau-de-hsg-ltl.json', STANDARD_JSON_TEMPLATE)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] bg-white/85 hover:bg-[#E0F8FA] text-xs font-semibold text-[#003D8E] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tải JSON mẫu</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] bg-white/85 hover:bg-[#E0F8FA] text-xs font-semibold text-[#0079BC] cursor-pointer"
                  >
                    {copiedTemplate ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Đã sao chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Sao chép cấu trúc JSON chuẩn</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={examFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleUploadExamFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => examFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#003D8E] bg-[#E0F8FA]/80 hover:bg-[#E0F8FA] text-xs font-semibold text-[#003D8E] cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Tải lên file .json</span>
                  </button>
                  <span className="text-xs text-[#334155]">
                    hoặc dán trực tiếp chuỗi JSON vào ô bên dưới
                  </span>
                </div>

                <textarea
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  rows={10}
                  placeholder='{ "title": "Đề minh họa số 12", "durationMinutes": 180, "questions": [ ... ] }'
                  className="w-full rounded-md border border-[#A0E9F8] bg-white/85 p-3 font-mono text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                />

                {jsonErrors.length > 0 && (
                  <div
                    role="alert"
                    className="rounded-md border border-rose-300 bg-rose-50/95 p-3.5 space-y-1 text-xs text-rose-800"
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
                  <div className="rounded-md border border-emerald-300 bg-emerald-50/95 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{jsonSuccess}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleImportJsonText}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Kiểm tra & Nhập đề thi</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: Users & Lock Management */}
        {tab === 'users' && (
          <div className="space-y-6">
            <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-4">
              <div className="pb-2.5 border-b border-[#A0E9F8]/80 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#003D8E]">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] bg-white/85 hover:bg-[#E0F8FA] text-xs font-semibold text-[#003D8E] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Nhập DS JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile('danh-sach-tai-khoan-ltl.json', users)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A0E9F8] bg-white/85 hover:bg-[#E0F8FA] text-xs font-semibold text-[#0079BC] cursor-pointer"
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
                  <label className="block text-xs font-semibold text-[#003D8E] mb-1">
                    Tên đăng nhập
                  </label>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Ví dụ: hs03"
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] bg-white/85"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D8E] mb-1">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="Nguyễn Văn B"
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] bg-white/85"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D8E] mb-1">
                    Mật khẩu
                  </label>
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] bg-white/85"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D8E] mb-1">
                    Vai trò
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#A0E9F8] bg-white/85"
                  >
                    <option value="student">Học sinh</option>
                    <option value="admin">Giáo viên / Admin</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm tài khoản</span>
                </button>
              </form>

              {userNotice && (
                <div
                  className={`rounded-md border px-3.5 py-2 text-xs flex items-center gap-2 ${
                    userNotice.type === 'ok'
                      ? 'border-emerald-300 bg-emerald-50/95 text-emerald-800'
                      : 'border-rose-300 bg-rose-50/95 text-rose-800'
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
            <section className="ltl-card rounded-lg p-5 sm:p-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#003D8E]/40 text-left text-xs font-bold text-[#003D8E]">
                      <th className="py-2.5 pr-3">Tài khoản</th>
                      <th className="py-2.5 px-2">Họ tên</th>
                      <th className="py-2.5 px-2">Vai trò</th>
                      <th className="py-2.5 px-2">Mật khẩu</th>
                      <th className="py-2.5 px-2">Trạng thái</th>
                      <th className="py-2.5 pl-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr
                        key={u.id}
                        className="border-b border-[#A0E9F8]/60 last:border-b-0 text-xs sm:text-[13px]"
                      >
                        <td className="py-3 pr-3 font-bold text-[#003D8E]">
                          {u.username}
                        </td>
                        <td className="py-3 px-2 text-[#0F172A]">{u.fullName}</td>
                        <td className="py-3 px-2 text-[#334155]">
                          {u.role === 'admin' ? 'Giáo viên' : 'Học sinh'}
                        </td>
                        <td className="py-3 px-2">
                          {editingPwdId === u.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editingPwdVal}
                                onChange={(e) => setEditingPwdVal(e.target.value)}
                                className="w-24 px-2 py-1 text-xs border border-[#0079BC] rounded bg-white"
                                placeholder="MK mới"
                              />
                              <button
                                type="button"
                                onClick={() => handleSavePassword(u.id)}
                                className="px-2 py-1 rounded bg-[#003D8E] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPwdId(null)}
                                className="px-2 py-1 rounded border border-[#A0E9F8] text-[11px] cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono text-[#334155]">
                              {u.password}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              u.status === 'locked'
                                ? 'text-rose-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {u.status === 'locked' ? 'Đang khóa' : 'Đang mở'}
                          </span>
                        </td>
                        <td className="py-3 pl-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPwdId(u.id);
                                setEditingPwdVal(u.password);
                              }}
                              className="p-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-[#E0F8FA] text-[#003D8E] cursor-pointer"
                              title="Đổi mật khẩu"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleUserLock(u)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                                u.status === 'locked'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                                  : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                              }`}
                            >
                              {u.status === 'locked' ? (
                                <>
                                  <Unlock className="w-3 h-3" />
                                  <span>Mở khóa</span>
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
                              className="p-1.5 rounded border border-[#A0E9F8] bg-white/80 hover:bg-rose-50 hover:border-rose-300 text-rose-700 disabled:opacity-40 cursor-pointer"
                              title="Xóa tài khoản"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: Watermark Song Ngư – LTL */}
        {tab === 'watermark' && (
          <section className="ltl-card rounded-lg p-5 sm:p-6 space-y-5">
            <div className="pb-2.5 border-b border-[#A0E9F8]/80">
              <h2 className="font-serif text-lg font-bold text-[#003D8E]">
                Quản lý Watermark Song Ngư – LTL
              </h2>
              <p className="text-xs text-[#334155] mt-0.5">
                Watermark hiển thị ở chính giữa phía sau đề thi và trên các trang in ấn. Các card câu hỏi dùng nền bán trong suốt để không che khuất biểu trưng.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#003D8E]">
                    Chọn kiểu watermark hiển thị:
                  </p>
                  <div className="space-y-2 text-xs sm:text-[13px]">
                    <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#A0E9F8] bg-white/75 cursor-pointer">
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
                        className="accent-[#003D8E]"
                      />
                      <span className="font-medium text-[#0F172A]">
                        Biểu trưng Song Ngư – LTL (mặc định đi kèm)
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#A0E9F8] bg-white/75 cursor-pointer">
                      <input
                        type="radio"
                        name="wm-type"
                        checked={watermark.type === 'monogram'}
                        onChange={() =>
                          onUpdateWatermark({ ...watermark, type: 'monogram' })
                        }
                        className="accent-[#003D8E]"
                      />
                      <span className="font-medium text-[#0F172A]">
                        Biểu tượng chữ LTL cách điệu tối giản
                      </span>
                    </label>

                    {watermark.customDataUrl && (
                      <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#A0E9F8] bg-white/75 cursor-pointer">
                        <input
                          type="radio"
                          name="wm-type"
                          checked={watermark.type === 'custom'}
                          onChange={() =>
                            onUpdateWatermark({ ...watermark, type: 'custom' })
                          }
                          className="accent-[#003D8E]"
                        />
                        <span className="font-medium text-[#0F172A]">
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
                      className="font-semibold text-[#003D8E]"
                    >
                      Độ mờ watermark
                    </label>
                    <span className="font-bold text-[#0079BC] tabular-nums">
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
                    className="w-full accent-[#003D8E]"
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
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Tải lên file ảnh watermark cá nhân (.png)</span>
                  </button>
                  <p className="text-[11px] text-[#334155]">
                    Khuyến nghị dùng file PNG nền trong suốt (tối đa 2,2 MB), tự động lưu base64 vào localStorage.
                  </p>
                </div>

                {wmNotice && (
                  <div
                    className={`rounded-md border px-3.5 py-2 text-xs flex items-center gap-2 ${
                      wmNotice.type === 'ok'
                        ? 'border-emerald-300 bg-emerald-50/95 text-emerald-800'
                        : 'border-rose-300 bg-rose-50/95 text-rose-800'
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

              {/* Preview paper frame */}
              <div className="relative rounded-lg border border-[#A0E9F8] bg-white h-72 flex items-center justify-center overflow-hidden p-6">
                {watermark.type === 'monogram' ? (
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
                    src={
                      watermark.type === 'custom' && watermark.customDataUrl
                        ? watermark.customDataUrl
                        : DEFAULT_WATERMARK_PATH
                    }
                    alt="Xem trước watermark"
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
    </div>
  );
};
