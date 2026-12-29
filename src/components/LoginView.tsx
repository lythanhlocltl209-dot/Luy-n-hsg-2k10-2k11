import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Moon,
  Sun,
  UserPlus,
} from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import { mapFirebaseAuthErrorVi } from '../services/cloudSync';
import {
  AccountStatus,
  BRAND_NAME,
  DEFAULT_LOGO_PATH,
  ThemeMode,
  UserAccount,
  WatermarkConfig,
} from '../types';
import { BrandMark } from './BrandMark';

type AuthTab = 'login' | 'signup';

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

interface LoginViewProps {
  users: UserAccount[];
  signupDefaultStatus: AccountStatus;
  watermark: WatermarkConfig;
  theme: ThemeMode;
  noticeMessage?: string | null;
  onToggleTheme: () => void;
  onLoginCloud?: (username: string, password: string) => Promise<UserAccount>;
  onRegisterCloud?: (payload: {
    username: string;
    fullName: string;
    password: string;
  }) => Promise<{ user: UserAccount; status: AccountStatus }>;
  onRegisterLocal: (payload: {
    username: string;
    fullName: string;
    password: string;
  }) => { user: UserAccount; status: AccountStatus };
  onLoginSuccess: (user: UserAccount) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  signupDefaultStatus,
  watermark,
  theme,
  noticeMessage = null,
  onToggleTheme,
  onLoginCloud,
  onRegisterCloud,
  onRegisterLocal,
  onLoginSuccess,
}) => {
  const [authTab, setAuthTab] = useState<AuthTab>('login');

  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Sign-up fields
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(noticeMessage);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (noticeMessage) {
      setAuthTab('login');
      setErrorMsg(noticeMessage);
      setSuccessMsg(null);
    }
  }, [noticeMessage]);

  const crestSrc =
    watermark.type === 'custom' && watermark.customDataUrl
      ? watermark.customDataUrl
      : DEFAULT_LOGO_PATH;
  const [crestFailed, setCrestFailed] = useState(false);

  useEffect(() => {
    setCrestFailed(false);
  }, [crestSrc]);

  const switchTab = (next: AuthTab) => {
    if (next === authTab) return;
    setAuthTab(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    if (isFirebaseConfigured && onLoginCloud) {
      setSubmitting(true);
      try {
        const account = await onLoginCloud(trimmedUser, password);
        onLoginSuccess(account);
      } catch (err: unknown) {
        setErrorMsg(mapFirebaseAuthErrorVi(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Local fallback when Firebase env vars are not configured
    const found = users.find(
      (u) => u.username.toLowerCase() === trimmedUser.toLowerCase()
    );

    if (!found || found.password !== password) {
      setErrorMsg('Tên đăng nhập hoặc mật khẩu chưa chính xác.');
      return;
    }

    if (found.status === 'locked') {
      if (found.pendingApproval) {
        setErrorMsg('Tài khoản của bạn đang chờ giáo viên duyệt mở khóa.');
      } else {
        setErrorMsg('Tài khoản của bạn đã bị khóa, vui lòng liên hệ giáo viên');
      }
      return;
    }

    onLoginSuccess(found);
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanFullName = regFullName.trim();
    const rawUsername = regUsername.trim();

    if (!cleanFullName || cleanFullName.length < 2) {
      setErrorMsg('Vui lòng nhập họ và tên đầy đủ (tối thiểu 2 ký tự).');
      return;
    }
    if (cleanFullName.length > 80) {
      setErrorMsg('Họ và tên không được vượt quá 80 ký tự.');
      return;
    }
    if (!rawUsername) {
      setErrorMsg('Vui lòng nhập tên đăng nhập.');
      return;
    }
    if (/\s/.test(rawUsername) || !USERNAME_REGEX.test(rawUsername)) {
      setErrorMsg(
        'Tên đăng nhập chỉ được chứa chữ thường (a–z), số (0–9) và dấu gạch dưới (_), từ 3–24 ký tự, không có dấu cách.'
      );
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Mật khẩu phải có tối thiểu 6 ký tự.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.');
      return;
    }

    if (isFirebaseConfigured && onRegisterCloud) {
      setSubmitting(true);
      try {
        const result = await onRegisterCloud({
          username: rawUsername,
          fullName: cleanFullName,
          password: regPassword,
        });
        if (result.status === 'active') {
          onLoginSuccess(result.user);
        } else {
          setUsername(rawUsername);
          setPassword('');
          setRegFullName('');
          setRegUsername('');
          setRegPassword('');
          setRegConfirmPassword('');
          setSuccessMsg(
            'Đăng ký thành công! Tài khoản đang chờ giáo viên duyệt mở khóa.'
          );
        }
      } catch (err: unknown) {
        setErrorMsg(mapFirebaseAuthErrorVi(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Local fallback registration with duplicate username check
    const duplicated = users.some(
      (u) => u.username.toLowerCase() === rawUsername.toLowerCase()
    );
    if (duplicated) {
      setErrorMsg(
        `Tên đăng nhập "${rawUsername}" đã được sử dụng. Vui lòng chọn tên khác.`
      );
      return;
    }

    const result = onRegisterLocal({
      username: rawUsername,
      fullName: cleanFullName,
      password: regPassword,
    });

    if (result.status === 'active') {
      onLoginSuccess(result.user);
    } else {
      setUsername(rawUsername);
      setPassword('');
      setRegFullName('');
      setRegUsername('');
      setRegPassword('');
      setRegConfirmPassword('');
      setSuccessMsg(
        'Đăng ký thành công! Tài khoản đang chờ giáo viên duyệt mở khóa.'
      );
    }
  };

  const quickFill = (u: string, p: string) => {
    setAuthTab('login');
    setUsername(u);
    setPassword(p);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const usernameFormatInvalid =
    regUsername.length > 0 && !USERNAME_REGEX.test(regUsername);

  return (
    <div className="min-h-screen flex flex-col justify-between relative z-10 px-4 py-4 sm:px-8 sm:py-6">
      {/* Minimal running header with mini ltl-logo.webp and single 1pt #003D8E rule */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3 pb-2.5 ltl-header-rule">
        <div className="text-xs sm:text-[15px] font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
          ▸ Đề thi HSG Toán tự luận
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <BrandMark size="sm" />
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
            title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển chế độ tối'}
            aria-label="Đổi giao diện sáng/tối"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Main compact 2-column centered auth frame fitting cleanly on mobile */}
      <main className="max-w-5xl w-full mx-auto my-4 sm:my-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-12 items-center">
        {/* Left editorial identity column with crisp prominent ltl-logo.webp */}
        <section className="lg:col-span-6 space-y-3 sm:space-y-4 text-center lg:text-left">
          <div className="flex justify-center lg:justify-start">
            {watermark.type === 'monogram' || crestFailed ? (
              <div
                aria-label="Biểu trưng LTL"
                className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-2 border-[#003D8E] dark:border-[#38BDF8] flex flex-col items-center justify-center bg-white/90 dark:bg-slate-800/90 shadow-sm"
              >
                <span className="font-serif text-3xl sm:text-4xl font-bold text-[#003D8E] dark:text-[#7DD3FC] tracking-widest pl-1">
                  LTL
                </span>
              </div>
            ) : (
              <img
                src={crestSrc}
                alt="Biểu trưng Song Ngư – LTL"
                onError={() => setCrestFailed(true)}
                referrerPolicy="no-referrer"
                className="w-24 h-24 sm:w-36 sm:h-36 object-contain drop-shadow-sm rounded-full bg-white/85 p-1.5 border border-[#A0E9F8]/80"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[#003D8E] dark:text-[#7DD3FC] leading-tight text-balance">
              Luyện thi Học sinh giỏi Toán
            </h1>
            <p className="font-serif text-sm sm:text-base text-[#0079BC] dark:text-[#38BDF8] font-semibold">
              {BRAND_NAME}
            </p>
            <p className="font-serif text-[13.5px] sm:text-[15px] leading-relaxed text-[#334155] dark:text-slate-300 max-w-md mx-auto lg:mx-0">
              Hệ thống 10 câu tự luận chuẩn thang điểm 20,0 — tự chấm biểu điểm 0,25đ, đồng bộ tiến độ và in đề cách dòng A4.
            </p>
          </div>
        </section>

        {/* Right Login / Sign-up card */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
          <div className="ltl-card rounded-lg p-5 sm:p-7 shadow-sm border-l-4 border-l-[#003D8E] dark:border-l-[#38BDF8]">
            {/* Smooth 2-tab switcher: Đăng nhập | Đăng ký */}
            <div
              role="tablist"
              aria-label="Chuyển đổi đăng nhập và đăng ký"
              className="grid grid-cols-2 p-1 mb-4 rounded-md bg-[#E0F8FA]/80 dark:bg-slate-800/90 border border-[#A0E9F8] dark:border-sky-400/25 font-sans"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => switchTab('login')}
                className={`py-2 px-3 rounded text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  authTab === 'login'
                    ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white shadow-xs'
                    : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700/70'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'signup'}
                onClick={() => switchTab('signup')}
                className={`py-2 px-3 rounded text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  authTab === 'signup'
                    ? 'bg-[#003D8E] dark:bg-[#0284C7] text-white shadow-xs'
                    : 'text-[#003D8E] dark:text-[#7DD3FC] hover:bg-white/70 dark:hover:bg-slate-700/70'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Đăng ký</span>
              </button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-3.5 font-sans">
                <p className="text-xs text-[#334155] dark:text-slate-300">
                  Nhập tài khoản học sinh hoặc giáo viên để vào làm bài.
                </p>

                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
                  >
                    Tên đăng nhập
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Ví dụ: hs01 hoặc admin"
                    className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/90 dark:bg-slate-800/85 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
                  >
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/90 dark:bg-slate-800/85 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#334155] dark:text-slate-300 hover:text-[#003D8E] cursor-pointer"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className={`flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-xs sm:text-[13px] ${
                      errorMsg.includes('chờ giáo viên duyệt')
                        ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50/95 dark:bg-amber-950/55 text-amber-900 dark:text-amber-200'
                        : 'border-rose-300 dark:border-rose-500/40 bg-rose-50/95 dark:bg-rose-950/55 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    {errorMsg.includes('chờ giáo viên duyệt') ? (
                      <Clock className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                    ) : errorMsg.includes('bị khóa') ? (
                      <Lock className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5" />
                    )}
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignupSubmit} className="space-y-3 font-sans">
                <p className="text-xs text-[#334155] dark:text-slate-300">
                  Tạo tài khoản <strong className="text-[#003D8E] dark:text-[#7DD3FC]">Học sinh</strong> mới.{' '}
                  {signupDefaultStatus === 'locked'
                    ? 'Sau khi đăng ký, giáo viên sẽ duyệt mở khóa tài khoản.'
                    : 'Đăng ký xong có thể vào làm bài ngay.'}
                </p>

                <div>
                  <label
                    htmlFor="reg-fullname"
                    className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
                  >
                    Họ và tên
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    autoComplete="name"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Minh Khôi"
                    className="w-full px-3.5 py-2 text-sm rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/90 dark:bg-slate-800/85 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-username"
                    className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
                  >
                    Tên đăng nhập
                  </label>
                  <input
                    id="reg-username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value.toLowerCase())}
                    placeholder="Ví dụ: khoi_12a1 (chữ thường, số, _)"
                    className={`w-full px-3.5 py-2 text-sm rounded-md border bg-white/90 dark:bg-slate-800/85 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                      usernameFormatInvalid
                        ? 'border-amber-400 focus:ring-amber-300/40 focus:border-amber-500'
                        : 'border-[#A0E9F8] dark:border-sky-400/30 focus:ring-[#0079BC]/30 focus:border-[#0079BC]'
                    }`}
                  />
                  {usernameFormatInvalid && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
                      Chỉ dùng chữ thường (a–z), số (0–9), dấu gạch dưới (_), 3–24 ký tự, không dấu cách.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
                    >
                      Mật khẩu
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full px-3 py-2 pr-9 text-sm rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/90 dark:bg-slate-800/85 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#334155] dark:text-slate-300 hover:text-[#003D8E] cursor-pointer"
                        aria-label={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-confirm-password"
                      className="block text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
                    >
                      Xác nhận mật khẩu
                    </label>
                    <div className="relative">
                      <input
                        id="reg-confirm-password"
                        type={showRegConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu"
                        className="w-full px-3 py-2 pr-9 text-sm rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white/90 dark:bg-slate-800/85 text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/50 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirm((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#334155] dark:text-slate-300 hover:text-[#003D8E] cursor-pointer"
                        aria-label={
                          showRegConfirm ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'
                        }
                      >
                        {showRegConfirm ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50/95 dark:bg-rose-950/55 px-3.5 py-2.5 text-xs sm:text-[13px] text-rose-800 dark:text-rose-200"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/95 dark:bg-emerald-950/55 px-3.5 py-2.5 text-xs sm:text-[13px] text-emerald-800 dark:text-emerald-200 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
                      <span>{successMsg}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab('login')}
                      className="text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] underline cursor-pointer"
                    >
                      Chuyển sang màn hình Đăng nhập →
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{submitting ? 'Đang tạo tài khoản...' : 'Đăng ký tài khoản học sinh'}</span>
                </button>
              </form>
            )}

            {/* Sample accounts reference for testing (dev or explicitly enabled only, non-Cloud mode) */}
            {authTab === 'login' &&
              !isFirebaseConfigured &&
              (import.meta.env.DEV ||
                import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true') && (
                <div className="mt-5 pt-3.5 border-t border-[#A0E9F8]/80 dark:border-sky-400/20 font-sans">
                  <p className="text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-2">
                    Tài khoản mẫu kiểm thử (bấm để điền nhanh):
                  </p>
                  <div className="space-y-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => quickFill('admin', 'admin123')}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/25 bg-white/70 dark:bg-slate-800/70 hover:bg-[#E0F8FA]/80 dark:hover:bg-slate-700 text-left transition-colors cursor-pointer"
                    >
                      <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                        admin / admin123
                      </span>
                      <span className="text-[#0079BC] dark:text-[#38BDF8]">Giáo viên</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => quickFill('hs01', '123456')}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/25 bg-white/70 dark:bg-slate-800/70 hover:bg-[#E0F8FA]/80 dark:hover:bg-slate-700 text-left transition-colors cursor-pointer"
                    >
                      <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                        hs01 / 123456
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                        Học sinh · Mở
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => quickFill('hs02', '123456')}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/25 bg-white/70 dark:bg-slate-800/70 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 text-left transition-colors cursor-pointer"
                    >
                      <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                        hs02 / 123456
                      </span>
                      <span className="text-rose-700 dark:text-rose-300 font-medium">
                        Học sinh · Khóa
                      </span>
                    </button>
                  </div>
                </div>
              )}
          </div>
        </section>
      </main>

      {/* Clean footer */}
      <footer className="max-w-5xl w-full mx-auto flex items-center justify-between pt-2 text-xs sm:text-sm">
        <span className="italic text-[#0079BC] dark:text-[#38BDF8]">{BRAND_NAME}</span>
        <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC]">LTL · HSG Toán</span>
      </footer>
    </div>
  );
};
