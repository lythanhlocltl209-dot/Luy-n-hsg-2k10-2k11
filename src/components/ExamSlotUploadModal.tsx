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
import { ExamPaper } from '../types';
import {
  validateAndNormalizeExamJson,
  validateExamLatex,
} from '../utils/examParser';

interface ExamSlotUploadModalProps {
  slotNumber: number;
  padded: string;
  slotId: string;
  onClose: () => void;
  onSaveExam: (exam: ExamPaper) => Promise<void>;
}

interface CheckedResult {
  exam: ExamPaper;
  latexWarnings: string[];
}

export const ExamSlotUploadModal: React.FC<ExamSlotUploadModalProps> = ({
  slotNumber,
  padded,
  slotId,
  onClose,
  onSaveExam,
}) => {
  const [rawJson, setRawJson] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [checked, setChecked] = useState<CheckedResult | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalizeForSlot = (parsed: ExamPaper): ExamPaper => {
    const rawCode = parsed.headerMeta.examCodeLabel?.trim() ?? '';
    const isGenericCode =
      !rawCode || /XX/i.test(rawCode) || rawCode === 'ĐỀ THI HSG';

    return {
      ...parsed,
      id: slotId,
      category: 'exam',
      examNumber: slotNumber,
      title: parsed.title?.trim() || `Đề minh họa số ${padded}`,
      isStatic: false,
      isLoaded: true,
      solutionsLoaded: true,
      headerMeta: {
        ...parsed.headerMeta,
        examCodeLabel: isGenericCode
          ? `ĐỀ MINH HỌA SỐ ${padded}`
          : rawCode,
      },
    };
  };

  const runValidation = (source: string): CheckedResult | null => {
    setSaveError(null);
    const trimmed = source.trim();
    if (!trimmed) {
      setParseErrors(['Vui lòng chọn file .json hoặc dán nội dung JSON đề thi.']);
      setChecked(null);
      return null;
    }
    const res = validateAndNormalizeExamJson(trimmed, 'exam');
    if (!res.ok) {
      setParseErrors(res.errors);
      setChecked(null);
      return null;
    }
    const normalized = normalizeForSlot(res.data);
    const latexWarnings = validateExamLatex(normalized);
    setParseErrors([]);
    const result: CheckedResult = { exam: normalized, latexWarnings };
    setChecked(result);
    return result;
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
      setParseErrors(['Không thể đọc file đã chọn. Vui lòng thử lại.']);
      setChecked(null);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const performSave = async (exam: ExamPaper) => {
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveExam(exam);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể lưu đề thi lên máy chủ. Vui lòng kiểm tra kết nối và thử lại.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePrimarySubmit = async () => {
    const result = runValidation(rawJson);
    if (!result) return;
    if (result.latexWarnings.length > 0) {
      return;
    }
    await performSave(result.exam);
  };

  const handleForceSave = async () => {
    if (!checked) return;
    await performSave(checked.exam);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="slot-upload-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-[#0F172A] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-4 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-[#0079BC] dark:text-[#38BDF8]">
              ĐỀ MINH HỌA SỐ {padded}
            </p>
            <h2
              id="slot-upload-title"
              className="font-serif text-lg sm:text-xl font-bold text-[#003D8E] dark:text-[#7DD3FC] mt-0.5"
            >
              Nạp dữ liệu JSON cho Đề {padded}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-md text-[#334155] dark:text-slate-400 hover:bg-[#E0F8FA] dark:hover:bg-slate-800 hover:text-[#003D8E] dark:hover:text-[#7DD3FC] cursor-pointer disabled:opacity-50"
            aria-label="Đóng hộp thoại"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Storage destination note */}
          <div className="flex items-start gap-2.5 p-3 rounded-md border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-[#E0F8FA]/45 dark:bg-sky-950/30 text-xs text-[#334155] dark:text-slate-300">
            {isFirebaseConfigured ? (
              <>
                <CloudUpload className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                <span>
                  Dữ liệu sẽ được lưu trực tiếp lên <strong>Cloud Firestore</strong> (
                  <code className="font-mono text-[11px] text-[#003D8E] dark:text-[#7DD3FC]">
                    exams/{slotId}
                  </code>{' '}
                  và tách riêng đáp án tại{' '}
                  <code className="font-mono text-[11px] text-[#003D8E] dark:text-[#7DD3FC]">
                    exam_solutions/{slotId}
                  </code>
                  ).
                </span>
              </>
            ) : (
              <>
                <HardDrive className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <span>
                  Chưa cấu hình Firebase — dữ liệu tạm lưu trong trình duyệt (
                  <strong>localStorage</strong>).
                </span>
              </>
            )}
          </div>

          {/* File upload area */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-md border border-dashed border-[#0079BC]/50 dark:border-sky-400/40 bg-slate-50/70 dark:bg-slate-900/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileJson className="w-5 h-5 text-[#003D8E] dark:text-[#7DD3FC] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC] truncate">
                  {fileName ?? `Chọn file de-${padded}.json từ máy tính`}
                </p>
                <p className="text-[11px] text-[#334155] dark:text-slate-400">
                  Hỗ trợ định dạng JSON chuẩn Kho đề (stem/content, solution/solutionSteps)
                </p>
              </div>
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
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0079BC] hover:bg-[#006399] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Chọn file .json</span>
            </button>
          </div>

          {/* Textarea paste */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="slot-json-textarea"
                className="text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC]"
              >
                Hoặc dán trực tiếp nội dung JSON:
              </label>
              <button
                type="button"
                onClick={() => runValidation(rawJson)}
                disabled={saving || !rawJson.trim()}
                className="text-xs font-semibold text-[#0079BC] dark:text-[#38BDF8] hover:underline cursor-pointer disabled:opacity-40"
              >
                Kiểm tra JSON &amp; LaTeX
              </button>
            </div>
            <textarea
              id="slot-json-textarea"
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setChecked(null);
                setParseErrors([]);
                setSaveError(null);
              }}
              placeholder={`{\n  "title": "Đề minh họa số ${padded}",\n  "durationMinutes": 180,\n  "questions": [ ... ]\n}`}
              rows={8}
              spellCheck={false}
              className="w-full p-3 rounded-md border border-[#A0E9F8] dark:border-sky-400/25 bg-white dark:bg-slate-900 font-mono text-xs text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/40"
            />
          </div>

          {/* Parse Errors */}
          {parseErrors.length > 0 && (
            <div className="rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-200">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Dữ liệu JSON chưa hợp lệ ({parseErrors.length} lỗi):</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-xs text-rose-700 dark:text-rose-300">
                {parseErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Parsed OK + LaTeX Check Result */}
          {checked && checked.latexWarnings.length === 0 && (
            <div className="rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35 p-3.5 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900 dark:text-emerald-100 space-y-0.5">
                <p className="font-bold">
                  JSON &amp; cú pháp LaTeX hợp lệ — sẵn sàng lưu cho Đề {padded}
                </p>
                <p className="text-emerald-800 dark:text-emerald-200">
                  {checked.exam.title} · {checked.exam.questions.length} câu ·{' '}
                  {checked.exam.totalPoints.toFixed(1).replace('.', ',')} điểm ·{' '}
                  {checked.exam.durationMinutes} phút
                </p>
              </div>
            </div>
          )}

          {checked && checked.latexWarnings.length > 0 && (
            <div className="rounded-md border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-2">
              <div className="flex items-start gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  JSON hợp lệ ({checked.exam.questions.length} câu), nhưng phát hiện{' '}
                  {checked.latexWarnings.length} cảnh báo LaTeX:
                </span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-amber-800 dark:text-amber-200 max-h-36 overflow-y-auto">
                {checked.latexWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
              <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
                Khuyến nghị kiểm tra lại các hệ phương trình{' '}
                <code className="font-mono">\begin&#123;cases&#125;...\end&#123;cases&#125;</code>{' '}
                hoặc bấm <strong>Vẫn lưu bỏ qua cảnh báo</strong> nếu bạn đã xác nhận đúng.
              </p>
            </div>
          )}

          {/* Save error */}
          {saveError && (
            <div className="rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
              <strong>Lỗi lưu dữ liệu:</strong> {saveError}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xs">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-xs font-semibold text-[#334155] dark:text-slate-200 cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>

          {checked && checked.latexWarnings.length > 0 && (
            <button
              type="button"
              onClick={handleForceSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-amber-400 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>Vẫn lưu bỏ qua cảnh báo</span>
            </button>
          )}

          <button
            type="button"
            onClick={handlePrimarySubmit}
            disabled={saving || !rawJson.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] dark:hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CloudUpload className="w-3.5 h-3.5" />
            )}
            <span>
              {saving
                ? 'Đang lưu...'
                : isFirebaseConfigured
                ? `Lưu Đề ${padded} lên Firestore`
                : `Lưu Đề ${padded}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
