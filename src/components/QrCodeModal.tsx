import React, { useRef, useState } from 'react';
import { Check, Copy, Download, QrCode, X } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { BRAND_NAME, ExamPaper } from '../types';

interface QrCodeModalProps {
  item: ExamPaper;
  shareUrl: string;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  item,
  shareUrl,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    const slug = item.id.replace(/[^a-zA-Z0-9_-]/g, '-');
    a.download = `qr-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4 font-sans"
    >
      <div className="w-full max-w-sm rounded-lg border border-[#A0E9F8] dark:border-sky-400/35 bg-white dark:bg-[#111C30] p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#A0E9F8]/70 dark:border-sky-400/20">
          <div className="flex items-center gap-2 text-[#003D8E] dark:text-[#7DD3FC]">
            <QrCode className="w-4 h-4 shrink-0" />
            <h3 className="font-serif text-base font-bold">
              Mã QR truy cập đề
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#E0F8FA] dark:hover:bg-slate-800 text-[#334155] dark:text-slate-300 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-center space-y-1">
          <p className="font-serif text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC]">
            {item.title}
          </p>
          <p className="text-[11px] text-[#0079BC] dark:text-[#38BDF8]">
            {BRAND_NAME} · Quét để mở thẳng bài trên điện thoại
          </p>
        </div>

        <div
          ref={canvasWrapRef}
          className="flex justify-center p-4 rounded-lg bg-white border border-[#A0E9F8] mx-auto w-fit"
        >
          <QRCodeCanvas
            value={shareUrl}
            size={220}
            level="H"
            marginSize={2}
            fgColor="#003D8E"
            bgColor="#FFFFFF"
          />
        </div>

        <div className="rounded-md bg-[#E0F8FA]/55 dark:bg-slate-900/70 border border-[#A0E9F8] dark:border-sky-400/25 px-3 py-2 text-[11px] text-[#334155] dark:text-slate-300 break-all font-mono">
          {shareUrl}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/35 bg-white dark:bg-slate-800 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Đã copy</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải ảnh QR (PNG)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
