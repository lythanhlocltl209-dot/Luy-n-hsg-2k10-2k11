import React, { useState } from 'react';
import { CalendarClock, X } from 'lucide-react';
import { ExamPaper } from '../types';
import {
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../utils/schedule';

interface ExamScheduleModalProps {
  item: ExamPaper;
  onSave: (patch: {
    startTime?: string;
    endTime?: string;
    autoUnlockAfterClose: boolean;
  }) => void;
  onClose: () => void;
}

export const ExamScheduleModal: React.FC<ExamScheduleModalProps> = ({
  item,
  onSave,
  onClose,
}) => {
  const [startLocal, setStartLocal] = useState(
    toDateTimeLocalValue(item.startTime)
  );
  const [endLocal, setEndLocal] = useState(toDateTimeLocalValue(item.endTime));
  const [autoUnlock, setAutoUnlock] = useState(
    Boolean(item.autoUnlockAfterClose)
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const startTime = fromDateTimeLocalValue(startLocal);
    const endTime = fromDateTimeLocalValue(endLocal);
    if (startTime && endTime && Date.parse(endTime) <= Date.parse(startTime)) {
      setError('Thời điểm đóng đề phải sau thời điểm mở đề.');
      return;
    }
    onSave({
      startTime,
      endTime,
      autoUnlockAfterClose: autoUnlock,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4 font-sans"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg border border-[#A0E9F8] dark:border-sky-400/35 bg-white dark:bg-[#111C30] p-5 shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#A0E9F8]/70 dark:border-sky-400/20">
          <div className="flex items-center gap-2 text-[#003D8E] dark:text-[#7DD3FC]">
            <CalendarClock className="w-4 h-4 shrink-0" />
            <h3 className="font-serif text-base font-bold">
              Lịch mở / đóng đề thi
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

        <p className="text-xs text-[#334155] dark:text-slate-300">
          Cấu hình cho:{' '}
          <strong className="text-[#003D8E] dark:text-[#7DD3FC]">
            {item.title}
          </strong>
          . Để trống nếu muốn mở tự do không giới hạn lịch.
        </p>

        <div className="space-y-3 text-xs">
          <div>
            <label
              htmlFor="sched-start"
              className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
            >
              Giờ mở đề (startTime)
            </label>
            <input
              id="sched-start"
              type="datetime-local"
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="sched-end"
              className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1"
            >
              Giờ đóng đề (endTime)
            </label>
            <input
              id="sched-end"
              type="datetime-local"
              value={endLocal}
              onChange={(e) => setEndLocal(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
            />
          </div>

          <label className="flex items-start gap-2.5 pt-1 text-[#334155] dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoUnlock}
              onChange={(e) => setAutoUnlock(e.target.checked)}
              className="mt-0.5 accent-[#003D8E] dark:accent-[#38BDF8]"
            />
            <span>
              Tự động mở đáp án, lời giải &amp; biểu điểm sau khi quá giờ đóng đề
              (<code className="text-[11px]">autoUnlockAfterClose</code>)
            </span>
          </label>
        </div>

        {error && (
          <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-500/40 rounded px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
          <button
            type="button"
            onClick={() => {
              setStartLocal('');
              setEndLocal('');
              setAutoUnlock(false);
            }}
            className="text-xs font-medium text-[#0079BC] dark:text-[#38BDF8] hover:underline cursor-pointer"
          >
            Xóa lịch
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 text-xs font-semibold text-[#334155] dark:text-slate-300 hover:bg-[#E0F8FA] dark:hover:bg-slate-800 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
            >
              Lưu lịch
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
