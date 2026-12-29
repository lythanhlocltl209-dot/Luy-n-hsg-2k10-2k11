import React, { useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { DifficultyTier, QuestionItem, RubricItem } from '../types';
import { formatVnScore } from '../utils/examParser';
import { MathText } from './MathText';

interface QuestionEditorModalProps {
  question: QuestionItem;
  onSave: (updated: QuestionItem) => void;
  onCancel: () => void;
}

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  question,
  onSave,
  onCancel,
}) => {
  const [draft, setDraft] = useState<QuestionItem>(() => ({
    ...question,
    solutionSteps: [...question.solutionSteps],
    rubric: question.rubric.map((r) => ({ ...r })),
  }));

  const rubricSum = Number(
    draft.rubric.reduce((s, r) => s + (Number(r.points) || 0), 0).toFixed(2)
  );
  const rubricMismatch = Math.abs(rubricSum - draft.points) >= 0.005;

  const updateStep = (idx: number, val: string) => {
    const next = [...draft.solutionSteps];
    next[idx] = val;
    setDraft({ ...draft, solutionSteps: next });
  };

  const addStep = () => {
    setDraft({ ...draft, solutionSteps: [...draft.solutionSteps, ''] });
  };

  const removeStep = (idx: number) => {
    setDraft({
      ...draft,
      solutionSteps: draft.solutionSteps.filter((_, i) => i !== idx),
    });
  };

  const updateRubric = (idx: number, patch: Partial<RubricItem>) => {
    const next = draft.rubric.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    setDraft({ ...draft, rubric: next });
  };

  const addRubric = () => {
    setDraft({
      ...draft,
      rubric: [...draft.rubric, { criterion: '', points: 0.25 }],
    });
  };

  const removeRubric = (idx: number) => {
    setDraft({
      ...draft,
      rubric: draft.rubric.filter((_, i) => i !== idx),
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      topic: draft.topic.trim() || 'Toán tổng hợp',
      points: Number(draft.points) > 0 ? Number(draft.points) : 1.0,
      imageUrl: draft.imageUrl?.trim() || undefined,
      solutionSteps: draft.solutionSteps.map((s) => s.trim()).filter(Boolean),
      rubric: draft.rubric
        .map((r) => ({
          criterion: r.criterion.trim(),
          points: Number(r.points) >= 0 ? Number(r.points) : 0,
        }))
        .filter((r) => r.criterion.length > 0),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-2 sm:p-5 font-sans"
    >
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-lg border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#A0E9F8] dark:border-sky-400/25 flex items-center justify-between gap-3 bg-[#F4FAFC] dark:bg-[#111C30]">
          <h3 className="font-serif text-base sm:text-lg font-bold text-[#003D8E] dark:text-[#7DD3FC]">
            Chỉnh sửa Câu {question.number}:[LTL] (Xem trước KaTeX trực tiếp)
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-[#334155] dark:text-slate-300 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 cursor-pointer"
            aria-label="Đóng trình sửa"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Split Form + Live KaTeX Preview */}
        <form
          onSubmit={handleSave}
          className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#A0E9F8]/80 dark:divide-sky-400/20"
        >
          {/* Left: Form */}
          <div className="p-4 sm:p-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                  Số câu
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.number}
                  onChange={(e) =>
                    setDraft({ ...draft, number: Number(e.target.value) || 1 })
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                  Điểm
                </label>
                <input
                  type="number"
                  min={0.25}
                  step={0.25}
                  value={draft.points}
                  onChange={(e) =>
                    setDraft({ ...draft, points: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                  Chuyên đề
                </label>
                <input
                  type="text"
                  value={draft.topic}
                  onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                  Độ khó
                </label>
                <select
                  value={draft.difficulty}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      difficulty: e.target.value as DifficultyTier,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                >
                  <option value="Lấy điểm chắc chắn">Lấy điểm chắc chắn</option>
                  <option value="Vận dụng cao / Phân loại HSG">
                    Vận dụng cao / Phân loại HSG
                  </option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                  URL ảnh hình vẽ (tùy chọn)
                </label>
                <input
                  type="text"
                  value={draft.imageUrl ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, imageUrl: e.target.value })
                  }
                  placeholder="https://... hoặc data:image/..."
                  className="w-full px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                Nội dung đề bài (LaTeX $...$, $$...$$)
              </label>
              <textarea
                rows={4}
                value={draft.content}
                onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 font-mono text-xs text-[#0F172A] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                1. Nhận diện & Gợi ý
              </label>
              <textarea
                rows={2}
                value={draft.hint}
                onChange={(e) => setDraft({ ...draft, hint: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 font-mono text-xs text-[#0F172A] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                2. Đáp án cuối
              </label>
              <input
                type="text"
                value={draft.finalAnswer}
                onChange={(e) =>
                  setDraft({ ...draft, finalAnswer: e.target.value })
                }
                className="w-full px-3 py-2 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 font-mono text-xs text-[#0F172A] dark:text-slate-100"
              />
            </div>

            {/* Solution Steps */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                  3. Các bước lời giải chi tiết
                </label>
                <button
                  type="button"
                  onClick={addStep}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-[#0079BC] dark:text-[#38BDF8] font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm bước</span>
                </button>
              </div>
              <div className="space-y-2">
                {draft.solutionSteps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={step}
                      onChange={(e) => updateStep(idx, e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 font-mono text-xs text-[#0F172A] dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => removeStep(idx)}
                      className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      aria-label="Xóa bước"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Rubric items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                  4. Biểu điểm (
                  <span
                    className={
                      rubricMismatch
                        ? 'text-rose-600 dark:text-rose-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }
                  >
                    {rubricSum.toFixed(2).replace('.', ',')} /{' '}
                    {draft.points.toFixed(2).replace('.', ',')} đ
                  </span>
                  )
                </label>
                <button
                  type="button"
                  onClick={addRubric}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-[#0079BC] dark:text-[#38BDF8] font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm ý chấm</span>
                </button>
              </div>
              <div className="space-y-2">
                {draft.rubric.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.criterion}
                      onChange={(e) =>
                        updateRubric(idx, { criterion: e.target.value })
                      }
                      placeholder="Nội dung ý chấm..."
                      className="flex-1 px-2.5 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-xs text-[#0F172A] dark:text-slate-100"
                    />
                    <input
                      type="number"
                      step={0.25}
                      min={0}
                      value={item.points}
                      onChange={(e) =>
                        updateRubric(idx, {
                          points: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-18 px-2 py-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 text-xs text-right tabular-nums text-[#0F172A] dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => removeRubric(idx)}
                      className="p-1.5 rounded border border-[#A0E9F8] dark:border-sky-400/30 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      aria-label="Xóa ý chấm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                5. Mở rộng & Bẫy thường gặp
              </label>
              <textarea
                rows={2}
                value={draft.extensionOrPitfall}
                onChange={(e) =>
                  setDraft({ ...draft, extensionOrPitfall: e.target.value })
                }
                className="w-full px-3 py-2 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white dark:bg-slate-800 font-mono text-xs text-[#0F172A] dark:text-slate-100"
              />
            </div>

            <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-[#A0E9F8]/80 dark:border-sky-400/20">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-md border border-[#A0E9F8] dark:border-sky-400/30 text-xs font-semibold text-[#334155] dark:text-slate-300 hover:bg-[#E0F8FA] dark:hover:bg-slate-800 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Lưu thay đổi</span>
              </button>
            </div>
          </div>

          {/* Right: Live KaTeX Preview */}
          <div className="p-4 sm:p-6 bg-[#F8FCFE] dark:bg-[#0B1220] space-y-4 overflow-y-auto">
            <p className="font-sans text-[11px] font-bold uppercase tracking-wider text-[#0079BC] dark:text-[#38BDF8]">
              Xem trước trực tiếp (KaTeX)
            </p>

            <div className="ltl-card rounded-lg p-4 space-y-3">
              <div className="text-xs font-sans text-[#334155] dark:text-slate-300">
                <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                  {draft.topic}
                </span>{' '}
                · {draft.difficulty}
              </div>

              <div className="font-serif text-[15px] leading-[1.75] text-[#0F172A] dark:text-slate-100">
                <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC] mr-1.5">
                  Câu {draft.number}:[LTL]
                </span>
                <span className="font-bold italic text-[#0079BC] dark:text-[#38BDF8] mr-2 tabular-nums">
                  {formatVnScore(draft.points)}
                </span>
                <MathText text={draft.content} />
              </div>

              {draft.imageUrl && (
                <img
                  src={draft.imageUrl}
                  alt="Xem trước hình minh họa"
                  referrerPolicy="no-referrer"
                  className="max-h-48 mx-auto rounded border border-[#A0E9F8] bg-white p-1 object-contain"
                />
              )}
            </div>

            <div className="ltl-card-tint rounded-lg p-4 space-y-2.5 text-[14px] font-serif text-[#0F172A] dark:text-slate-100">
              <div>
                <p className="font-sans text-[11px] font-bold text-[#0079BC] dark:text-[#38BDF8]">
                  Gợi ý
                </p>
                <MathText text={draft.hint} />
              </div>

              <div className="pt-2 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
                <p className="font-sans text-[11px] font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                  Đáp án cuối
                </p>
                <div className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                  <MathText text={draft.finalAnswer} />
                </div>
              </div>

              <div className="pt-2 border-t border-[#A0E9F8]/60 dark:border-sky-400/20 space-y-1">
                <p className="font-sans text-[11px] font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                  Lời giải chi tiết
                </p>
                {draft.solutionSteps.map((s, idx) => (
                  <div key={idx}>
                    <MathText text={s} />
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
                <p className="font-sans text-[11px] font-bold text-[#0079BC] dark:text-[#38BDF8] mb-1">
                  Biểu điểm ({rubricSum.toFixed(2).replace('.', ',')} đ)
                </p>
                <ul className="space-y-1 text-[13px]">
                  {draft.rubric.map((r, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span>
                        <MathText text={r.criterion} />
                      </span>
                      <span className="font-bold italic text-[#0079BC] dark:text-[#38BDF8] tabular-nums shrink-0">
                        +{Number(r.points).toFixed(2).replace('.', ',')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
                <p className="font-sans text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  Mở rộng & Bẫy thường gặp
                </p>
                <MathText text={draft.extensionOrPitfall} />
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
