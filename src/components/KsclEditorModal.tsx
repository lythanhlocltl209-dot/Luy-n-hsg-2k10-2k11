import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  FileJson,
  HardDrive,
  Info,
  Loader2,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import { buildKsclHeaderMeta } from '../services/ksclSync';
import {
  KsclExam,
  KsclStatus,
  KsclVideoItem,
  KsclVideoUnlockMode,
  QuestionItem,
} from '../types';
import { DRIVE_SHARING_REMINDER, getDriveEmbedUrls } from '../utils/driveUrl';
import {
  validateAndNormalizeExamJson,
  validateExamLatex,
} from '../utils/examParser';
import {
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../utils/schedule';

interface KsclEditorModalProps {
  initialExam?: KsclExam | null;
  suggestedNumber: number;
  onClose: () => void;
  onSave: (exam: KsclExam) => Promise<void>;
}

export const KsclEditorModal: React.FC<KsclEditorModalProps> = ({
  initialExam,
  suggestedNumber,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialExam);
  const [examNumber, setExamNumber] = useState<number>(
    initialExam?.examNumber ?? suggestedNumber
  );
  const [title, setTitle] = useState<string>(
    initialExam?.title ??
      `Khảo sát chất lượng số ${String(suggestedNumber).padStart(2, '0')}`
  );
  const [subtitle, setSubtitle] = useState<string>(initialExam?.subtitle ?? '');
  const [status, setStatus] = useState<KsclStatus>(
    initialExam?.status ?? 'draft'
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(
    initialExam?.durationMinutes ?? 180
  );
  const [examDate, setExamDate] = useState<string>(
    initialExam?.headerMeta?.examDate ?? 'Khóa ngày .../.../2026'
  );
  const [startLocal, setStartLocal] = useState<string>(
    toDateTimeLocalValue(initialExam?.startTime)
  );
  const [endLocal, setEndLocal] = useState<string>(
    toDateTimeLocalValue(initialExam?.endTime)
  );
  const [videoUnlockMode, setVideoUnlockMode] = useState<KsclVideoUnlockMode>(
    initialExam?.videoUnlockMode ?? 'after_submit'
  );
  const [autoUnlockAfterClose, setAutoUnlockAfterClose] = useState<boolean>(
    initialExam?.autoUnlockAfterClose ?? false
  );
  const [answersUnlocked, setAnswersUnlocked] = useState<boolean>(
    initialExam?.answersUnlocked ?? false
  );
  const [videos, setVideos] = useState<KsclVideoItem[]>(
    initialExam?.videos ?? []
  );
  const [questions, setQuestions] = useState<QuestionItem[]>(
    initialExam?.questions ?? []
  );

  const [rawJson, setRawJson] = useState('');
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [latexWarnings, setLatexWarnings] = useState<string[]>([]);
  const [jsonOkMessage, setJsonOkMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const applyJsonText = (text: string) => {
    setSaveError(null);
    const trimmed = text.trim();
    if (!trimmed) {
      setParseErrors(['Vui lòng chọn file .json hoặc dán nội dung JSON câu hỏi.']);
      setJsonOkMessage(null);
      return;
    }
    const res = validateAndNormalizeExamJson(trimmed, 'exam');
    if (!res.ok) {
      setParseErrors(res.errors);
      setJsonOkMessage(null);
      setLatexWarnings([]);
      return;
    }
    const parsed = res.data;
    const warnings = validateExamLatex(parsed);
    // Preserve existing per-question videoUrls when re-importing same question number
    const existingVideoMap = new Map<number, string>();
    questions.forEach((q) => {
      if (q.videoUrl) existingVideoMap.set(q.number, q.videoUrl);
    });
    const mergedQuestions = parsed.questions.map((q) => ({
      ...q,
      videoUrl: q.videoUrl || existingVideoMap.get(q.number),
    }));
    setQuestions(mergedQuestions);
    if (parsed.title && !isEditing) {
      setTitle(parsed.title);
    }
    if (parsed.durationMinutes > 0 && !isEditing) {
      setDurationMinutes(parsed.durationMinutes);
    }
    setParseErrors([]);
    setLatexWarnings(warnings);
    setJsonOkMessage(
      `Đã nạp ${mergedQuestions.length} câu hỏi (${mergedQuestions
        .reduce((s, q) => s + q.points, 0)
        .toFixed(1)
        .replace('.', ',')} điểm).`
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawJson(content);
      applyJsonText(content);
    };
    reader.onerror = () => {
      setParseErrors(['Không thể đọc file đã chọn.']);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleAddVideo = () => {
    setVideos((prev) => [
      ...prev,
      {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `Video chữa đề #${prev.length + 1}`,
        url: '',
        description: '',
      },
    ]);
  };

  const handleUpdateVideo = (
    id: string,
    patch: Partial<KsclVideoItem>
  ) => {
    setVideos((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const handleRemoveVideo = (id: string) => {
    setVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const handleQuestionVideoChange = (qNumber: number, videoUrl: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.number === qNumber
          ? { ...q, videoUrl: videoUrl.trim() ? videoUrl : undefined }
          : q
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    if (!title.trim()) {
      setSaveError('Vui lòng nhập tiêu đề đề KSCL.');
      return;
    }
    if (questions.length === 0) {
      setSaveError('Vui lòng nạp ít nhất 1 câu hỏi từ file JSON hoặc dán JSON.');
      return;
    }

    const startTime = fromDateTimeLocalValue(startLocal);
    const endTime = fromDateTimeLocalValue(endLocal);
    if (startTime && endTime && Date.parse(endTime) <= Date.parse(startTime)) {
      setSaveError('Giờ đóng đề phải lớn hơn giờ mở đề.');
      return;
    }

    const cleanedVideos: KsclVideoItem[] = videos
      .map((v, idx) => ({
        id: v.id || `vid-${idx + 1}`,
        title: v.title.trim() || `Video chữa đề #${idx + 1}`,
        url: v.url.trim(),
        description: v.description?.trim() || undefined,
      }))
      .filter((v) => v.url.length > 0);

    for (const v of cleanedVideos) {
      if (!getDriveEmbedUrls(v.url)) {
        setSaveError(
          `Link Google Drive của "${v.title}" không hợp lệ. Vui lòng dán link /file/d/<ID>/view, /open?id=<ID>, uc?id=<ID> hoặc ID tệp.`
        );
        return;
      }
    }

    for (const q of questions) {
      if (q.videoUrl && q.videoUrl.trim() && !getDriveEmbedUrls(q.videoUrl)) {
        setSaveError(
          `Link video Google Drive của Câu ${q.number} chưa hợp lệ.`
        );
        return;
      }
    }

    const padded = String(Math.max(1, examNumber)).padStart(2, '0');
    const examId = initialExam?.id ?? `kscl-${padded}-${Date.now().toString(36)}`;
    const totalPoints = Number(
      questions.reduce((s, q) => s + q.points, 0).toFixed(2)
    );

    const payload: KsclExam = {
      id: examId,
      examNumber: Math.max(1, examNumber),
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      status,
      durationMinutes: Math.max(10, Number(durationMinutes) || 180),
      totalPoints,
      questionCount: questions.length,
      mode: 'mock',
      answersUnlocked,
      autoUnlockAfterClose,
      startTime,
      endTime,
      videoUnlockMode,
      videos: cleanedVideos,
      headerMeta: buildKsclHeaderMeta({
        examNumber: Math.max(1, examNumber),
        questionCount: questions.length,
        durationMinutes: Math.max(10, Number(durationMinutes) || 180),
        examDate,
      }),
      questions: questions.map((q) => ({
        ...q,
        videoUrl: q.videoUrl?.trim() || undefined,
      })),
      createdAt: initialExam?.createdAt ?? new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
      isStatic: false,
      isLoaded: true,
      solutionsLoaded: true,
    };

    setSaving(true);
    try {
      await onSave(payload);
      onClose();
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu đề KSCL. Vui lòng kiểm tra kết nối.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kscl-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-lg border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-[#0F172A] shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-4 border-b border-[#A0E9F8]/80 dark:border-sky-400/20 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-[#0079BC] dark:text-[#38BDF8]">
              KHẢO SÁT CHẤT LƯỢNG
            </p>
            <h2
              id="kscl-editor-title"
              className="font-serif text-lg sm:text-xl font-bold text-[#003D8E] dark:text-[#7DD3FC]"
            >
              {isEditing ? `Chỉnh sửa đề KSCL` : 'Tạo đề Khảo sát chất lượng mới'}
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

        <div className="p-5 space-y-5 text-xs">
          {/* Storage mode badge */}
          <div className="flex items-start gap-2.5 p-3 rounded-md border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-[#E0F8FA]/45 dark:bg-sky-950/30 text-[#334155] dark:text-slate-300">
            {isFirebaseConfigured ? (
              <>
                <CloudUpload className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                <span>
                  Lưu riêng vào collection Firestore{' '}
                  <code className="font-mono text-[11px] text-[#003D8E] dark:text-[#7DD3FC]">
                    kscl_exams
                  </code>{' '}
                  (tách biệt hoàn toàn với Kho đề và Kho luyện tập).
                </span>
              </>
            ) : (
              <>
                <HardDrive className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <span>Chưa cấu hình Firebase — tạm lưu trong localStorage.</span>
              </>
            )}
          </div>

          {/* Basic info */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                Số thứ tự đề
              </label>
              <input
                type="number"
                min={1}
                max={99}
                value={examNumber}
                onChange={(e) => setExamNumber(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                Tiêu đề đề KSCL
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Khảo sát chất lượng lần 1"
                className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                Trạng thái phát hành
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as KsclStatus)}
                className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 font-semibold"
              >
                <option value="draft">Bản nháp (draft)</option>
                <option value="published">Phát hành (published)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                Thời gian làm bài (phút)
              </label>
              <input
                type="number"
                min={10}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 180)}
                className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                Dòng ngày thi (góc phải header 2 cột)
              </label>
              <input
                type="text"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                placeholder="VD: Khóa ngày 15/01/2027"
                className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
              Mô tả ngắn (tuỳ chọn)
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="VD: Đề khảo sát đợt 1 bám sát cấu trúc HSG tỉnh..."
              className="w-full px-3 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
            />
          </div>

          {/* Schedule & Unlock controls */}
          <div className="p-4 rounded-md border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-slate-50/60 dark:bg-slate-900/45 space-y-3">
            <h3 className="font-serif text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC]">
              Lịch mở đề &amp; quy tắc mở video Google Drive
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#334155] dark:text-slate-300 mb-1">
                  Bắt đầu (startTime)
                </label>
                <input
                  type="datetime-local"
                  value={startLocal}
                  onChange={(e) => setStartLocal(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] dark:text-slate-300 mb-1">
                  Đóng đề (endTime)
                </label>
                <input
                  type="datetime-local"
                  value={endLocal}
                  onChange={(e) => setEndLocal(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] dark:text-slate-300 mb-1">
                  Mở video chữa bài
                </label>
                <select
                  value={videoUnlockMode}
                  onChange={(e) =>
                    setVideoUnlockMode(e.target.value as KsclVideoUnlockMode)
                  }
                  className="w-full px-2.5 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 font-medium"
                >
                  <option value="always">Luôn mở (always)</option>
                  <option value="after_submit">Sau khi nộp bài (after_submit)</option>
                  <option value="after_end">Sau khi hết giờ đóng đề (after_end)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#334155] dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={autoUnlockAfterClose}
                  onChange={(e) => setAutoUnlockAfterClose(e.target.checked)}
                  className="rounded border-[#0079BC]"
                />
                <span>Tự mở đáp án sau giờ đóng đề</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#334155] dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={answersUnlocked}
                  onChange={(e) => setAnswersUnlocked(e.target.checked)}
                  className="rounded border-[#0079BC]"
                />
                <span>Mở sẵn gợi ý trước khi nộp</span>
              </label>
            </div>
          </div>

          {/* Exam-wide Google Drive Videos */}
          <div className="p-4 rounded-md border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-white/70 dark:bg-slate-900/45 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#003D8E] dark:text-[#7DD3FC]">
                <Video className="w-4 h-4" />
                <h3 className="font-serif text-sm font-bold">
                  Video chữa chung cả đề (Google Drive)
                </h3>
              </div>
              <button
                type="button"
                onClick={handleAddVideo}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#0079BC] dark:border-[#38BDF8] text-[#003D8E] dark:text-[#7DD3FC] hover:bg-[#E0F8FA] dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm video</span>
              </button>
            </div>

            <div className="flex items-start gap-2 p-2.5 rounded bg-amber-50/80 dark:bg-amber-950/35 border border-amber-300/70 dark:border-amber-500/35 text-[11px] text-amber-900 dark:text-amber-200">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{DRIVE_SHARING_REMINDER}</span>
            </div>

            {videos.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Chưa có video chung nào. Bấm <strong>Thêm video</strong> để gắn link Google Drive (`/file/d/&lt;ID&gt;/view`, `/open?id=&lt;ID&gt;`, `uc?id=&lt;ID&gt;` hoặc mã `&lt;ID&gt;`).
              </p>
            ) : (
              <div className="space-y-2.5">
                {videos.map((v, idx) => {
                  const valid = !v.url.trim() || Boolean(getDriveEmbedUrls(v.url));
                  return (
                    <div
                      key={v.id}
                      className="p-3 rounded-md border border-[#A0E9F8]/70 dark:border-sky-400/20 bg-slate-50/70 dark:bg-slate-900 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                          Video #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveVideo(v.id)}
                          className="text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={v.title}
                          onChange={(e) =>
                            handleUpdateVideo(v.id, { title: e.target.value })
                          }
                          placeholder="Tiêu đề video (VD: Chữa câu 1 – 5)"
                          className="px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={v.url}
                          onChange={(e) =>
                            handleUpdateVideo(v.id, { url: e.target.value })
                          }
                          placeholder="Link Google Drive hoặc file ID..."
                          className={`px-2.5 py-1.5 rounded border bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 ${
                            valid
                              ? 'border-[#A0E9F8] dark:border-sky-400/30'
                              : 'border-rose-400 dark:border-rose-500'
                          }`}
                        />
                      </div>
                      {!valid && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400">
                          Không nhận diện được mã tệp Google Drive từ đường dẫn này.
                        </p>
                      )}
                      <input
                        type="text"
                        value={v.description ?? ''}
                        onChange={(e) =>
                          handleUpdateVideo(v.id, { description: e.target.value })
                        }
                        placeholder="Ghi chú ngắn (tuỳ chọn)..."
                        className="w-full px-2.5 py-1.5 rounded border border-[#A0E9F8]/70 dark:border-sky-400/20 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 10-question JSON Import */}
          <div className="p-4 rounded-md border border-dashed border-[#0079BC]/50 dark:border-sky-400/35 bg-slate-50/70 dark:bg-slate-900/45 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#003D8E] dark:text-[#7DD3FC]">
                <FileJson className="w-4 h-4" />
                <h3 className="font-serif text-sm font-bold">
                  Nội dung câu hỏi (JSON — hiện có {questions.length} câu)
                </h3>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0079BC] hover:bg-[#006399] text-white font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Nạp file .json</span>
              </button>
            </div>

            <textarea
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              rows={5}
              spellCheck={false}
              placeholder="Hoặc dán JSON đề 10 câu vào đây rồi bấm 'Áp dụng JSON'..."
              className="w-full p-2.5 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-950 font-mono text-[11px] text-[#0F172A] dark:text-slate-100"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => applyJsonText(rawJson)}
                disabled={!rawJson.trim()}
                className="px-3 py-1.5 rounded-md border border-[#0079BC] text-[#003D8E] dark:text-[#7DD3FC] font-semibold hover:bg-[#E0F8FA] dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                Áp dụng JSON
              </button>
            </div>

            {parseErrors.length > 0 && (
              <div className="rounded border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-3 space-y-1 text-rose-800 dark:text-rose-200">
                <div className="flex items-center gap-1.5 font-bold">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Lỗi JSON:</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {parseErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {jsonOkMessage && (
              <div className="rounded border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35 p-2.5 flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{jsonOkMessage}</span>
              </div>
            )}

            {latexWarnings.length > 0 && (
              <div className="rounded border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-1 text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Cảnh báo LaTeX ({latexWarnings.length}):</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 max-h-28 overflow-y-auto">
                  {latexWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Per-question Drive video URL mapping */}
          {questions.length > 0 && (
            <div className="p-4 rounded-md border border-[#A0E9F8]/80 dark:border-sky-400/25 bg-white/70 dark:bg-slate-900/45 space-y-2.5">
              <h3 className="font-serif text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                Gắn link video Google Drive riêng từng câu (tuỳ chọn)
              </h3>
              <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1">
                {questions.map((q) => {
                  const hasUrl = Boolean(q.videoUrl?.trim());
                  const isValid = !hasUrl || Boolean(getDriveEmbedUrls(q.videoUrl!));
                  return (
                    <div
                      key={q.number}
                      className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 rounded border border-[#A0E9F8]/60 dark:border-sky-400/20 bg-slate-50/60 dark:bg-slate-950/50"
                    >
                      <span className="font-serif font-bold text-[#003D8E] dark:text-[#7DD3FC] sm:w-28 shrink-0">
                        Câu {q.number}:[LTL]
                      </span>
                      <input
                        type="text"
                        value={q.videoUrl ?? ''}
                        onChange={(e) =>
                          handleQuestionVideoChange(q.number, e.target.value)
                        }
                        placeholder="Dán link Google Drive hoặc mã ID video..."
                        className={`flex-1 px-2.5 py-1.5 rounded border bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 ${
                          isValid
                            ? 'border-[#A0E9F8] dark:border-sky-400/25'
                            : 'border-rose-400 dark:border-rose-500'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {saveError && (
            <div className="rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200">
              <strong>Lỗi lưu đề KSCL:</strong> {saveError}
            </div>
          )}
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
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CloudUpload className="w-3.5 h-3.5" />
            )}
            <span>{saving ? 'Đang lưu...' : isEditing ? 'Cập nhật đề KSCL' : 'Lưu đề KSCL'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
