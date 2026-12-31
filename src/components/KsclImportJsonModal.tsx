import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  FileJson,
  HardDrive,
  Loader2,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  KsclJsonValidationSuccess,
  parseAndValidateKsclJson,
} from '../services/ksclSync';
import { KsclExam, KsclStatus, KsclVideoUnlockMode } from '../types';

interface KsclImportJsonModalProps {
  suggestedNumber: number;
  onClose: () => void;
  onImport: (exam: KsclExam) => Promise<void>;
}

const SAMPLE_SCHEMA = `{
  "examNumber": 1,
  "title": "Đề khảo sát chất lượng số 01",
  "durationMinutes": 180,
  "status": "published",
  "videoUnlockMode": "after_submit",
  "videos": [
    { "title": "Chữa toàn đề", "url": "https://drive.google.com/file/d/<FILE_ID>/view" }
  ],
  "questions": [
    {
      "number": 1,
      "topic": "Phương trình hàm",
      "points": 2.0,
      "stem": "Nội dung đề bài có LaTeX $x^2 + 1$...",
      "solution": "Bước 1... (1,0 điểm)\\nBước 2... (1,0 điểm)",
      "finalAnswer": "Đáp số...",
      "videoUrl": "https://drive.google.com/file/d/<FILE_ID>/view"
    }
  ]
}`;

export const KsclImportJsonModal: React.FC<KsclImportJsonModalProps> = ({
  suggestedNumber,
  onClose,
  onImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawJson, setRawJson] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [validated, setValidated] = useState<KsclJsonValidationSuccess | null>(
    null
  );
  const [statusOverride, setStatusOverride] = useState<KsclStatus>('published');
  const [videoModeOverride, setVideoModeOverride] =
    useState<KsclVideoUnlockMode>('after_submit');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const runValidation = (text: string) => {
    setSaveError(null);
    const res = parseAndValidateKsclJson(text);
    if (!res.ok) {
      setErrors(res.errors);
      setValidated(null);
      return;
    }
    setErrors([]);
    setValidated(res);
    setStatusOverride(res.exam.status);
    setVideoModeOverride(res.exam.videoUnlockMode);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawJson(content);
      runValidation(content);
    };
    reader.onerror = () => {
      setErrors(['Không thể đọc file JSON đã chọn. Vui lòng thử lại.']);
      setValidated(null);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validated) {
      runValidation(rawJson);
      return;
    }

    setSaveError(null);
    setSaving(true);
    try {
      const finalExam: KsclExam = {
        ...validated.exam,
        examNumber: validated.exam.examNumber || suggestedNumber,
        status: statusOverride,
        videoUnlockMode: videoModeOverride,
        updatedAt: new Date().toISOString(),
      };
      await onImport(finalExam);
      onClose();
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu đề KSCL lên Firestore. Vui lòng kiểm tra kết nối hoặc quyền truy cập.'
      );
    } finally {
      setSaving(false);
    }
  };

  const qVideoCount = validated
    ? validated.exam.questions.filter((q) => Boolean(q.videoUrl)).length
    : 0;
  const totalVideoCount = validated
    ? validated.exam.videos.length + qVideoCount
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kscl-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-lg border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-[#0F172A] shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-4 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-[#0079BC] dark:text-[#38BDF8]">
              KHẢO SÁT CHẤT LƯỢNG
            </p>
            <h2
              id="kscl-import-title"
              className="font-serif text-lg sm:text-xl font-bold text-[#003D8E] dark:text-[#7DD3FC]"
            >
              Nhập JSON đề Khảo sát chất lượng
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-md text-[#334155] dark:text-slate-400 hover:bg-[#E0F8FA] dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Storage note */}
          <div className="flex items-start gap-2.5 p-3 rounded-md border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-[#E0F8FA]/45 dark:bg-sky-950/30 text-[#334155] dark:text-slate-300">
            {isFirebaseConfigured ? (
              <>
                <CloudUpload className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                <span>
                  Dữ liệu sau khi kiểm tra hợp lệ sẽ lưu thẳng vào collection{' '}
                  <code className="font-mono text-[11px] text-[#003D8E] dark:text-[#7DD3FC]">
                    kscl_exams
                  </code>{' '}
                  trên Firestore (không đụng tới Kho đề và Kho luyện tập).
                </span>
              </>
            ) : (
              <>
                <HardDrive className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <span>Chưa cấu hình Firebase — tạm lưu vào localStorage trình duyệt.</span>
              </>
            )}
          </div>

          {/* File picker row */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-md border border-dashed border-[#0079BC]/60 dark:border-sky-400/40 bg-slate-50/70 dark:bg-slate-900/45">
            <div className="flex items-center gap-2 text-[#003D8E] dark:text-[#7DD3FC]">
              <FileJson className="w-4 h-4 shrink-0" />
              <span className="font-semibold">
                {fileName ? `Đã chọn: ${fileName}` : 'Chọn file .json từ máy tính'}
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#0079BC] hover:bg-[#006399] text-white font-semibold cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Chọn file .json</span>
            </button>
          </div>

          {/* Paste textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="kscl-json-textarea"
                className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]"
              >
                Hoặc dán trực tiếp nội dung JSON
              </label>
              <button
                type="button"
                onClick={() => runValidation(rawJson)}
                disabled={!rawJson.trim()}
                className="px-3 py-1 rounded border border-[#0079BC] text-[#003D8E] dark:text-[#7DD3FC] font-semibold hover:bg-[#E0F8FA] dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                Kiểm tra JSON
              </button>
            </div>
            <textarea
              id="kscl-json-textarea"
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setValidated(null);
              }}
              rows={8}
              spellCheck={false}
              placeholder="Dán nội dung JSON đề KSCL vào đây..."
              className="w-full p-3 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-950 font-mono text-[11px] leading-relaxed text-[#0F172A] dark:text-slate-100"
            />
          </div>

          {/* Error Box (exact line/column & schema errors) */}
          {errors.length > 0 && (
            <div className="rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-3.5 space-y-1.5 text-rose-800 dark:text-rose-200">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Phát hiện {errors.length} lỗi trong JSON:</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 font-mono text-[11px] break-words">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Success Validation Summary */}
          {validated && (
            <div className="space-y-3">
              <div className="rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35 p-3.5 space-y-1.5 text-emerald-900 dark:text-emerald-200">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Đã kiểm tra hợp lệ: {validated.questionCount} câu tự luận ·{' '}
                    {validated.totalPoints.toFixed(1).replace('.', ',')} điểm ·{' '}
                    {totalVideoCount} video Drive ({(validated.sizeBytes / 1024).toFixed(0)} KB)
                  </span>
                </div>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  Tên đề: <strong>{validated.exam.title}</strong> · Mã lưu:{' '}
                  <code className="font-mono">{validated.exam.id}</code>
                </p>
              </div>

              {/* Warnings */}
              {validated.warnings.length > 0 && (
                <div className="rounded-md border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-1 text-amber-900 dark:text-amber-200">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Lưu ý kiểm tra ({validated.warnings.length}):</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 max-h-28 overflow-y-auto text-[11px]">
                    {validated.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Quick publish & video unlock overrides */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-md border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-slate-50/60 dark:bg-slate-900/45">
                <div>
                  <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                    Trạng thái sau khi nạp
                  </label>
                  <select
                    value={statusOverride}
                    onChange={(e) => setStatusOverride(e.target.value as KsclStatus)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 font-semibold"
                  >
                    <option value="published">Phát hành ngay (published)</option>
                    <option value="draft">Lưu nháp (draft)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                    Quy tắc mở video Drive
                  </label>
                  <select
                    value={videoModeOverride}
                    onChange={(e) =>
                      setVideoModeOverride(e.target.value as KsclVideoUnlockMode)
                    }
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 font-medium"
                  >
                    <option value="after_submit">Sau khi nộp bài (after_submit)</option>
                    <option value="always">Luôn mở (always)</option>
                    <option value="after_end">Sau giờ đóng đề (after_end)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Save error */}
          {saveError && (
            <div className="rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200">
              <strong>Lỗi lưu lên kscl_exams:</strong> {saveError}
            </div>
          )}

          {/* Optional schema helper */}
          <details className="rounded-md border border-[#A0E9F8]/70 dark:border-sky-400/20 bg-white/60 dark:bg-slate-900/30 px-3 py-2 text-[11px] text-[#334155] dark:text-slate-400">
            <summary className="cursor-pointer font-semibold text-[#0079BC] dark:text-[#38BDF8]">
              Xem cấu trúc JSON KSCL mẫu
            </summary>
            <pre className="mt-2 p-2.5 rounded bg-slate-900 text-slate-100 overflow-x-auto text-[10px] leading-relaxed">
              {SAMPLE_SCHEMA}
            </pre>
          </details>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xs">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-xs font-semibold text-[#334155] dark:text-slate-200 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving || !validated}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer disabled:opacity-45"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CloudUpload className="w-3.5 h-3.5" />
            )}
            <span>
              {saving
                ? 'Đang lưu...'
                : validated
                ? `Lưu ${validated.questionCount} câu vào kscl_exams`
                : 'Lưu đề KSCL'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
