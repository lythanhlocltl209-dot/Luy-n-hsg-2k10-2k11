import React, { useState } from 'react';
import { Lock, LogIn, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { BRAND_NAME, DEFAULT_WATERMARK_PATH, UserAccount, WatermarkConfig } from '../types';

interface LoginViewProps {
  users: UserAccount[];
  watermark: WatermarkConfig;
  onLoginSuccess: (user: UserAccount) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  watermark,
  onLoginSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const crestSrc =
    watermark.type === 'custom' && watermark.customDataUrl
      ? watermark.customDataUrl
      : DEFAULT_WATERMARK_PATH;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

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
    <div className="min-h-screen flex flex-col justify-between relative z-10 px-4 py-6 sm:px-8">
      {/* Minimal running header matching LTL identity */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4 pb-2.5 ltl-header-rule">
        <div className="text-sm sm:text-base font-bold text-[#003D8E] truncate">
          ▸ Hệ thống Đề thi HSG Toán tự luận
        </div>
        <div className="text-sm sm:text-base font-bold text-[#0079BC] whitespace-nowrap shrink-0">
          {BRAND_NAME}
        </div>
      </header>

      {/* Main 2-column centered login frame */}
      <main className="max-w-5xl w-full mx-auto my-8 sm:my-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left editorial identity column */}
        <section className="lg:col-span-6 space-y-5 text-center lg:text-left">
          <div className="flex justify-center lg:justify-start">
            {watermark.type === 'monogram' ? (
              <div className="w-24 h-24 rounded-full border-2 border-[#003D8E] flex flex-col items-center justify-center bg-white/70">
                <span className="font-serif text-3xl font-bold text-[#003D8E] tracking-widest pl-1">
                  LTL
                </span>
              </div>
            ) : (
              <img
                src={crestSrc}
                alt="Biểu trưng Song Ngư – LTL"
                referrerPolicy="no-referrer"
                className="w-28 h-28 sm:w-32 sm:h-32 object-contain opacity-90"
              />
            )}
          </div>

          <div className="space-y-2.5">
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#003D8E] leading-tight text-balance">
              Luyện thi Học sinh giỏi môn Toán
            </h1>
            <p className="font-serif text-base sm:text-lg text-[#0079BC] font-semibold">
              {BRAND_NAME}
            </p>
            <p className="font-serif text-[15px] leading-relaxed text-[#334155] max-w-md mx-auto lg:mx-0">
              Cấu trúc chuẩn 10 câu tự luận thang điểm 20,0 dành cho học sinh THPT. Hỗ trợ trình bày công thức LaTeX, lưu nháp tự động, đối chiếu biểu điểm chi tiết và in đề cách dòng.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1 text-xs font-sans text-[#334155]">
            <span>10 câu tự luận</span>
            <span aria-hidden="true" className="text-[#0079BC]">·</span>
            <span>Thang điểm 20,0</span>
            <span aria-hidden="true" className="text-[#0079BC]">·</span>
            <span>180 phút làm bài</span>
            <span aria-hidden="true" className="text-[#0079BC]">·</span>
            <span>Chuẩn in ấn A4</span>
          </div>
        </section>

        {/* Right login form column */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
          <div className="ltl-card rounded-lg p-6 sm:p-8 shadow-sm">
            <div className="mb-6 pb-3 border-b border-[#A0E9F8]/80">
              <h2 className="font-serif text-xl font-bold text-[#003D8E]">
                Đăng nhập hệ thống
              </h2>
              <p className="font-sans text-xs text-[#334155] mt-1">
                Vui lòng đăng nhập bằng tài khoản học sinh hoặc giáo viên để xem đề thi và đáp án.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 font-sans">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-[#003D8E] mb-1.5"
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
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#A0E9F8] bg-white/85 text-[#0F172A] placeholder:text-[#334155]/50 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#003D8E] mb-1.5"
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
                    className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-md border border-[#A0E9F8] bg-white/85 text-[#0F172A] placeholder:text-[#334155]/50 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#334155] hover:text-[#003D8E] cursor-pointer"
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
                  className="flex items-start gap-2.5 rounded-md border border-rose-300 bg-rose-50/95 px-3.5 py-2.5 text-xs sm:text-[13px] text-rose-800"
                >
                  {errorMsg.includes('bị khóa') ? (
                    <Lock className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  )}
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập</span>
              </button>
            </form>

            {/* Sample accounts reference for testing */}
            <div className="mt-6 pt-4 border-t border-[#A0E9F8]/80 font-sans">
              <p className="text-xs font-semibold text-[#003D8E] mb-2">
                Tài khoản mẫu để kiểm thử (bấm để điền nhanh):
              </p>
              <div className="space-y-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => quickFill('admin', 'admin123')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded border border-[#A0E9F8] bg-white/70 hover:bg-[#E0F8FA]/80 text-left transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-[#003D8E]">
                    admin / admin123
                  </span>
                  <span className="text-[#0079BC]">Giáo viên · Quản trị</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickFill('hs01', '123456')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded border border-[#A0E9F8] bg-white/70 hover:bg-[#E0F8FA]/80 text-left transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-[#003D8E]">
                    hs01 / 123456
                  </span>
                  <span className="text-emerald-700 font-medium">Học sinh · Đang mở</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickFill('hs02', '123456')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded border border-[#A0E9F8] bg-white/70 hover:bg-rose-50/70 text-left transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-[#003D8E]">
                    hs02 / 123456
                  </span>
                  <span className="text-rose-700 font-medium">Học sinh · Đang khóa</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean footer */}
      <footer className="max-w-5xl w-full mx-auto flex items-center justify-between pt-3 text-xs sm:text-sm">
        <span className="italic text-[#0079BC]">{BRAND_NAME}</span>
        <span className="font-bold text-[#003D8E]">Đăng nhập hệ thống</span>
      </footer>
    </div>
  );
};
