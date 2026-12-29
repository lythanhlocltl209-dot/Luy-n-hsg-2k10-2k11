import { ExamPaper } from '../types';

export type SchedulePhase = 'none' | 'upcoming' | 'open' | 'closed';

export interface ScheduleState {
  phase: SchedulePhase;
  startMs: number | null;
  endMs: number | null;
  startsInSeconds: number;
  endsInSeconds: number | null;
  autoUnlocked: boolean;
}

export function getExamScheduleState(
  exam: Pick<ExamPaper, 'startTime' | 'endTime' | 'autoUnlockAfterClose'>,
  nowMs: number = Date.now()
): ScheduleState {
  const startParsed = exam.startTime ? Date.parse(exam.startTime) : NaN;
  const endParsed = exam.endTime ? Date.parse(exam.endTime) : NaN;
  const startMs = Number.isNaN(startParsed) ? null : startParsed;
  const endMs = Number.isNaN(endParsed) ? null : endParsed;

  if (startMs === null && endMs === null) {
    return {
      phase: 'none',
      startMs: null,
      endMs: null,
      startsInSeconds: 0,
      endsInSeconds: null,
      autoUnlocked: false,
    };
  }

  if (startMs !== null && nowMs < startMs) {
    return {
      phase: 'upcoming',
      startMs,
      endMs,
      startsInSeconds: Math.max(0, Math.ceil((startMs - nowMs) / 1000)),
      endsInSeconds:
        endMs !== null ? Math.max(0, Math.floor((endMs - nowMs) / 1000)) : null,
      autoUnlocked: false,
    };
  }

  if (endMs !== null && nowMs >= endMs) {
    return {
      phase: 'closed',
      startMs,
      endMs,
      startsInSeconds: 0,
      endsInSeconds: 0,
      autoUnlocked: Boolean(exam.autoUnlockAfterClose),
    };
  }

  return {
    phase: 'open',
    startMs,
    endMs,
    startsInSeconds: 0,
    endsInSeconds:
      endMs !== null ? Math.max(0, Math.floor((endMs - nowMs) / 1000)) : null,
    autoUnlocked: false,
  };
}

/** Cap remaining timer so it never exceeds time left until endTime */
export function capRemainingBySchedule(
  remainingSeconds: number,
  schedule: ScheduleState
): number {
  if (schedule.endsInSeconds === null) return remainingSeconds;
  return Math.max(0, Math.min(remainingSeconds, schedule.endsInSeconds));
}

export function formatScheduleVi(iso?: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Date(ms).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/** Convert ISO string to HTML datetime-local input value (local timezone) */
export function toDateTimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function fromDateTimeLocalValue(localValue: string): string | undefined {
  if (!localValue.trim()) return undefined;
  const d = new Date(localValue);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

export function formatCountdownVi(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const hhmmss = `${String(h).padStart(2, '0')}:${String(m).padStart(
    2,
    '0'
  )}:${String(sec).padStart(2, '0')}`;
  return days > 0 ? `${days} ngày ${hhmmss}` : hhmmss;
}
