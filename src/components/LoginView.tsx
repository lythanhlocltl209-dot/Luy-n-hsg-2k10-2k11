import React, { useEffect, useState } from 'react';
import { Lock, LogIn, Eye, EyeOff, AlertCircle, Moon, Sun } from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  BRAND_NAME,
  DEFAULT_LOGO_PATH,
  ThemeMode,
  UserAccount,
  WatermarkConfig,
} from '../types';
import { BrandMark } from './BrandMark';

interface LoginViewProps {
  users: UserAccount[];
  watermark: WatermarkConfig;
  theme: ThemeMode;
  noticeMessage?: string | null;
  onToggleTheme: () => void;
  onLoginCloud?: (username: string, password: string) => Promise<UserAccount>;
  onLoginSuccess: (user: UserAccount) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  watermark,
  theme,
  noticeMessage = null,
  onToggleTheme,
  onLoginCloud,
  onLoginSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(noticeMessage);

  useEffect(() => {
    if (noticeMessage) setErrorMsg(noticeMessage);
  }, [noticeMessage]);

  const crestSrc =
    watermark.type === 'custom' && watermark.customDataUrl
      ? watermark.customDataUrl
      : DEFAULT_LOGO_PATH;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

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
      } catch (err: any) {
        const msg = String(err?.message ?? '');
        const code = String(err?.code ?? '');
        if (msg.includes('bị khóa')) {
          setErrorMsg('Tài khoản của bạn đã bị khóa, vui lòng liên hệ giáo viên');
        } else if (
          code.includes('invalid-credential') ||
          code.includes('wrong-password') ||
          code.includes('user-not-found')
        ) {
          setErrorMsg('Tên đăng nhập hoặc mật khẩu chưa chính xác.');
        } else if (code.includes('too-many-requests')) {
          setErrorMsg('Thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.');
        } else {
          setErrorMsg(msg || 'Không thể đăng nhập lúc này. Vui lòng kiểm tra mạng.');
        }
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
      setErrorMsg('Tài khoản của bạn đã bị khóa, vui lòng liên hệ giáo viên');
      return;
    }

    onLoginSuccess(found);
  };

  const quickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setErrorMsg(null);
  };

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
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Main compact 2-column centered login frame fitting comfortably on 1 phone screen */}
      <main className="max-w-5xl w-full mx-auto my-4 sm:my-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-12 items-center">
        {/* Left editorial identity column with crisp prominent ltl-logo.webp */}
        <section className="lg:col-span-6 space-y-3 sm:space-y-4 text-center lg:text-left">
          <div className="flex justify-center lg:justify-start">
            {watermark.type === 'monogram' ? (
              <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-2 border-[#003D8E] flex flex-col items-center justify-center bg-white/85 shadow-sm">
                <span className="font-serif text-3xl sm:text-4xl font-bold text-[#003D8E] tracking-widest pl-1">
                  LTL
                </span>
              </div>
            ) : (
              <img
                src={crestSrc}
                alt="Biểu trưng Song Ngư – LTL"
                referrerPolicy="no-referrer"
                className="w-28 h-28 sm:w-36 sm:h-36 object-contain drop-shadow-sm rounded-full bg-white/85 p-1.5 border border-[#A0E9F8]/80"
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

        {/* Right login form column */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
          <div className="ltl-card rounded-lg p-5 sm:p-7 shadow-sm border-l-4 border-l-[#003D8E] dark:border-l-[#38BDF8]">
            <div className="mb-4 pb-2.5 border-b border-[#A0E9F8]/80 dark:border-sky-400/20">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                Đăng nhập
              </h2>
              <p className="font-sans text-xs text-[#334155] dark:text-slate-300 mt-0.5">
                Nhập tài khoản học sinh hoặc giáo viên để vào làm bài.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 font-sans">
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
                  className="flex items-start gap-2.5 rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50/95 dark:bg-rose-950/55 px-3.5 py-2.5 text-xs sm:text-[13px] text-rose-800 dark:text-rose-200"
                >
                  {errorMsg.includes('bị khóa') ? (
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

            {/* Sample accounts reference for testing (dev or explicitly enabled only, non-Cloud mode) */}
            {!isFirebaseConfigured &&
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
                      <span className="text-emerald-700 dark:text-emerald-300 font-medium">Học sinh · Mở</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => quickFill('hs02', '123456')}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/25 bg-white/70 dark:bg-slate-800/70 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 text-left transition-colors cursor-pointer"
                    >
                      <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                        hs02 / 123456
                      </span>
                      <span className="text-rose-700 dark:text-rose-300 font-medium">Học sinh · Khóa</span>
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
