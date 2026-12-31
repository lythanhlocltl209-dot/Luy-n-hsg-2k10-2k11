import React from 'react';
import { ExternalLink, Lock, PlayCircle, AlertCircle } from 'lucide-react';
import { KsclVideoUnlockMode } from '../types';
import { getDriveEmbedUrls } from '../utils/driveUrl';
import { formatScheduleVi } from '../utils/schedule';

interface DriveVideoEmbedProps {
  url: string;
  title?: string;
  description?: string;
  locked?: boolean;
  lockReason?: string;
  adminBadge?: string;
  compact?: boolean;
}

export function canUnlockKsclVideo(params: {
  isAdmin: boolean;
  videoUnlockMode: KsclVideoUnlockMode;
  isSubmitted: boolean;
  endTime?: string;
  nowMs?: number;
}): { unlocked: boolean; reason: string } {
  const { isAdmin, videoUnlockMode, isSubmitted, endTime, nowMs = Date.now() } = params;

  if (isAdmin) {
    const modeLabel =
      videoUnlockMode === 'always'
        ? 'Luôn mở với học sinh'
        : videoUnlockMode === 'after_submit'
        ? 'Học sinh xem sau khi nộp bài'
        : `Học sinh xem sau giờ đóng đề${endTime ? ` (${formatScheduleVi(endTime)})` : ''}`;
    return { unlocked: true, reason: modeLabel };
  }

  if (videoUnlockMode === 'always') {
    return { unlocked: true, reason: '' };
  }

  if (videoUnlockMode === 'after_submit') {
    if (isSubmitted) return { unlocked: true, reason: '' };
    return {
      unlocked: false,
      reason: 'Video hướng dẫn sẽ mở sau khi bạn bấm Nộp bài.',
    };
  }

  // after_end
  const endMs = endTime ? Date.parse(endTime) : NaN;
  if (!Number.isNaN(endMs) && nowMs >= endMs) {
    return { unlocked: true, reason: '' };
  }
  return {
    unlocked: false,
    reason: !Number.isNaN(endMs)
      ? `Video hướng dẫn sẽ mở sau khi hết thời gian làm bài (${formatScheduleVi(endTime)}).`
      : 'Video hướng dẫn đang tạm khóa cho đến khi giáo viên đặt giờ đóng đề hoặc mở quyền xem.',
  };
}

export const DriveVideoEmbed: React.FC<DriveVideoEmbedProps> = ({
  url,
  title,
  description,
  locked = false,
  lockReason,
  adminBadge,
  compact = false,
}) => {
  if (locked) {
    return (
      <div className="rounded-lg border border-dashed border-[#A0E9F8] dark:border-sky-400/30 bg-[#E0F8FA]/35 dark:bg-sky-950/25 p-4 flex items-start gap-3">
        <Lock className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0 mt-0.5" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs sm:text-[13px] font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
            {title || 'Video chữa bài trên Google Drive'}
          </p>
          <p className="text-xs text-[#334155] dark:text-slate-300">
            {lockReason || 'Video đang được khóa theo cấu hình của đề khảo sát.'}
          </p>
        </div>
      </div>
    );
  }

  const embed = getDriveEmbedUrls(url);
  if (!embed) {
    return (
      <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50/80 dark:bg-rose-950/35 p-3.5 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="font-semibold">Đường dẫn Google Drive chưa hợp lệ</p>
          <p className="mt-0.5 break-all opacity-90">
            Không nhận diện được mã tệp video từ: <code>{url}</code>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-white/85 dark:bg-[#111C30]/85 overflow-hidden ${
        compact ? 'mt-4' : ''
      }`}
    >
      <div className="px-4 py-2.5 border-b border-[#A0E9F8]/60 dark:border-sky-400/20 bg-[#E0F8FA]/40 dark:bg-sky-950/30 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <PlayCircle className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0" />
          <div className="min-w-0">
            <h4 className="font-serif text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC] truncate">
              {title || 'Video chữa bài (Google Drive)'}
            </h4>
            {adminBadge && (
              <p className="text-[11px] font-medium text-[#0079BC] dark:text-[#38BDF8]">
                Chế độ Admin · {adminBadge}
              </p>
            )}
          </div>
        </div>

        <a
          href={embed.viewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0079BC] dark:border-[#38BDF8] bg-white dark:bg-slate-900 hover:bg-[#0079BC] dark:hover:bg-sky-600 text-[#003D8E] dark:text-[#7DD3FC] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <span>Mở trên Google Drive</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {description && (
        <p className="px-4 pt-2.5 text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
          {description}
        </p>
      )}

      <div className={description ? 'p-3 sm:p-4 pt-2.5' : 'p-3 sm:p-4'}>
        <div className="relative w-full aspect-video rounded-md overflow-hidden bg-slate-950 border border-[#A0E9F8]/50 dark:border-sky-400/20">
          <iframe
            src={embed.previewUrl}
            title={title || 'Video Google Drive'}
            allow="autoplay; fullscreen"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
};
