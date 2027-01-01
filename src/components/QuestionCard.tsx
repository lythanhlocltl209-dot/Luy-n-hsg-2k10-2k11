import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Lock,
  AlertTriangle,
  BookOpen,
  Lightbulb,
  ListChecks,
  Check,
  PenLine,
  MessageSquareText,
} from 'lucide-react';
import {
  computeQuestionRubricMax,
  computeQuestionSelfScore,
  QuestionCommentaryItem,
  QuestionItem,
  UnderstandingLevel,
} from '../types';
import { formatVnScore } from '../utils/examParser';
import { formatTheoryLabel } from '../utils/theoryLabels';
import { MathText } from './MathText';

interface QuestionCardProps {
  question: QuestionItem;
  isDone: boolean;
  isFlagged: boolean;
  note: string;
  checkedRubricIndices: number[];
  solutionsLocked: boolean;
  isSubmitted: boolean;
  isPracticeSet?: boolean;
  understanding?: UnderstandingLevel;
  onChangeUnderstanding?: (level: UnderstandingLevel) => void;
  isAdminPreview?: boolean;
  sourceLabel?: string;
  onToggleDone: () => void;
  onToggleFlag: () => void;
  onChangeNote: (val: string) => void;
  onToggleRubricItem: (index: number) => void;
  onSetAllRubricItems: (indices: number[]) => void;
  onRequestSubmit?: () => void;
  defaultExpandAll?: boolean;
  showCommentarySection?: boolean;
  commentary?: QuestionCommentaryItem | null;
  commentaryLoading?: boolean;
  commentaryError?: string | null;
}

type SectionKey =
  | 'hint'
  | 'answer'
  | 'solution'
  | 'commentary'
  | 'rubric'
  | 'extension';

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  isDone,
  isFlagged,
  note,
  checkedRubricIndices,
  solutionsLocked,
  isSubmitted,
  isPracticeSet = false,
  understanding,
  onChangeUnderstanding,
  isAdminPreview = false,
  sourceLabel,
  onToggleDone,
  onToggleFlag,
  onChangeNote,
  onToggleRubricItem,
  onSetAllRubricItems,
  onRequestSubmit,
  defaultExpandAll = false,
  showCommentarySection = false,
  commentary = null,
  commentaryLoading = false,
  commentaryError = null,
}) => {
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    hint: defaultExpandAll,
    answer: defaultExpandAll,
    solution: defaultExpandAll,
    commentary: defaultExpandAll,
    rubric: defaultExpandAll,
    extension: defaultExpandAll,
  });

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const canViewHint = !solutionsLocked || isAdminPreview;
  const canViewPostSubmit = isSubmitted;
  const rubricSum = Number(
    question.rubric.reduce((s, r) => s + r.points, 0).toFixed(2)
  );
  const selfScore = computeQuestionSelfScore(question, checkedRubricIndices);
  const maxScore = computeQuestionRubricMax(question);
  const allChecked =
    question.rubric.length > 0 &&
    checkedRubricIndices.length === question.rubric.length;

  return (
    <article
      id={`cau-${question.number}`}
      className="bg-white/80 dark:bg-[#111C30]/82 border border-[#A0E9F8]/70 dark:border-sky-400/20 rounded-lg p-5 sm:p-7 transition-colors duration-150"
    >
      {/* Question metadata line — clean unboxed typography, zero pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#A0E9F8]/70 dark:border-sky-400/20 font-sans">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#334155] dark:text-slate-300">
          {sourceLabel && (
            <>
              <span className="font-medium text-[#0079BC] dark:text-[#38BDF8]">
                {sourceLabel}
              </span>
              <span aria-hidden="true" className="text-[#90DDF2] dark:text-slate-600">
                ·
              </span>
            </>
          )}
          <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
            {question.topic}
          </span>
          {question.rawDifficulty && (
            <>
              <span aria-hidden="true" className="text-[#90DDF2] dark:text-slate-600">
                ·
              </span>
              <span className="text-[#334155] dark:text-slate-300">
                {question.rawDifficulty}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canViewPostSubmit && checkedRubricIndices.length > 0 && (
            <span className="text-xs font-bold italic text-[#003D8E] dark:text-[#7DD3FC] tabular-nums mr-1">
              Tự chấm: {selfScore.toFixed(2).replace('.', ',')} / {question.points.toFixed(1).replace('.', ',')} đ
            </span>
          )}

          <button
            type="button"
            onClick={onToggleFlag}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFlagged
                ? 'bg-amber-50/90 dark:bg-amber-900/40 border-amber-300 dark:border-amber-500/50 text-amber-800 dark:text-amber-200'
                : 'bg-white/60 dark:bg-slate-800/70 border-[#A0E9F8] dark:border-sky-400/25 text-[#334155] dark:text-slate-200 hover:border-[#0079BC] hover:text-[#003D8E] dark:hover:text-[#7DD3FC]'
            }`}
            title="Đánh dấu xem lại"
          >
            <Flag className="w-3.5 h-3.5" fill={isFlagged ? 'currentColor' : 'none'} />
            <span>{isFlagged ? 'Đã đánh dấu' : 'Xem lại'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDone}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDone
                ? 'bg-[#003D8E] dark:bg-[#0284C7] border-[#003D8E] dark:border-[#0284C7] text-white'
                : 'bg-white/60 dark:bg-slate-800/70 border-[#A0E9F8] dark:border-sky-400/25 text-[#003D8E] dark:text-[#7DD3FC] hover:bg-[#E0F8FA]/80 dark:hover:bg-slate-700/80'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isDone ? 'Đã làm' : 'Đánh dấu xong'}</span>
          </button>
        </div>
      </div>

      {/* Exact LTL Question Formatting:
          ONLY "Câu <n>:[LTL]" bold #003D8E and "(X,Y điểm)" bold-italic #0079BC.
          Entire stem in upright Noto Serif Regular (400). */}
      <div className="font-serif text-[15.5px] sm:text-[16.5px] leading-[1.75] text-[#0F172A] dark:text-slate-100 font-normal">
        <span className="font-bold text-[#003D8E] dark:text-[#7DD3FC] mr-1.5">
          Câu {question.number}:[LTL]
        </span>
        <span className="font-bold italic text-[#0079BC] dark:text-[#38BDF8] mr-2 tabular-nums">
          {formatVnScore(question.points)}
        </span>
        <MathText text={question.content} />
      </div>

      {/* Optional attached figure/diagram */}
      {question.imageUrl && (
        <figure className="mt-4 flex flex-col items-center">
          <img
            src={question.imageUrl}
            alt={`Hình minh họa Câu ${question.number}`}
            referrerPolicy="no-referrer"
            className="max-h-72 w-auto rounded border border-[#A0E9F8] bg-white/95 p-2 object-contain"
          />
          <figcaption className="mt-1.5 text-xs italic text-[#334155] dark:text-slate-400">
            Hình minh họa Câu {question.number}
          </figcaption>
        </figure>
      )}
      {question.stemImages && question.stemImages.length > 0 && (
        <div className="mt-4 space-y-3">
          {question.stemImages.map((src, imgIdx) => (
            <figure key={imgIdx} className="flex flex-col items-center">
              <img
                src={src}
                alt={`Hình minh họa Câu ${question.number}${question.stemImages && question.stemImages.length > 1 ? ` (${imgIdx + 1})` : ''}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="max-w-full max-h-[420px] w-auto rounded border border-[#A0E9F8] bg-white p-2 object-contain"
              />
              <figcaption className="mt-1.5 text-xs italic text-[#334155] dark:text-slate-400">
                Hình minh họa Câu {question.number}
                {question.stemImages && question.stemImages.length > 1 ? ` (${imgIdx + 1})` : ''}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {/* Quick draft / note area with #90DDF2 horizontal ruled lines */}
      <div className="mt-5 pt-4 border-t border-[#A0E9F8]/60 dark:border-sky-400/20">
        <div className="flex items-center justify-between gap-2 mb-2 font-sans">
          <label
            htmlFor={`note-${sourceLabel ?? 'exam'}-${question.number}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003D8E] dark:text-[#7DD3FC]"
          >
            <PenLine className="w-3.5 h-3.5 text-[#0079BC] dark:text-[#38BDF8]" />
            <span>Nháp & ghi chú cá nhân</span>
          </label>
          <span className="text-[11px] text-[#334155]/80 dark:text-slate-400">
            Tự động lưu theo tài khoản
          </span>
        </div>
        <textarea
          id={`note-${sourceLabel ?? 'exam'}-${question.number}`}
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          rows={4}
          placeholder="Ghi hướng giải, biến đổi nháp, điều kiện xác định hoặc lưu ý cho câu này..."
          className="ltl-ruled-textarea w-full rounded-md border border-[#A0E9F8] dark:border-sky-400/25 px-3 text-[14.5px] font-serif text-[#0F172A] dark:text-slate-100 placeholder:text-[#334155]/45 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC] resize-y"
        />
      </div>

      {/* Understanding self-check row for Practice sets (after submission) */}
      {isPracticeSet && isSubmitted && onChangeUnderstanding && (
        <div className="mt-4 pt-3 border-t border-[#A0E9F8]/60 dark:border-sky-400/20 flex flex-wrap items-center justify-between gap-2 font-sans text-xs">
          <span className="font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
            Mức độ hiểu bài:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: 'unfamiliar', label: 'Chưa hiểu' },
                { value: 'practicing', label: 'Đang luyện' },
                { value: 'mastered', label: 'Thành thạo' },
              ] as const
            ).map((opt) => {
              const active = understanding === opt.value;
              const style =
                opt.value === 'mastered'
                  ? active
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'bg-white/75 dark:bg-slate-800/75 border-[#A0E9F8] dark:border-sky-400/25 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                  : opt.value === 'practicing'
                  ? active
                    ? 'bg-[#0079BC] border-[#0079BC] text-white'
                    : 'bg-white/75 dark:bg-slate-800/75 border-[#A0E9F8] dark:border-sky-400/25 text-[#0079BC] dark:text-[#38BDF8] hover:bg-[#E0F8FA] dark:hover:bg-sky-950/40'
                  : active
                  ? 'bg-amber-600 border-amber-600 text-white'
                  : 'bg-white/75 dark:bg-slate-800/75 border-[#A0E9F8] dark:border-sky-400/25 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40';
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeUnderstanding(opt.value)}
                  className={`px-2.5 py-1 rounded border text-xs font-semibold transition-colors cursor-pointer ${style}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 1. Nhận diện & Gợi ý stays available while working (respects Mock lock);
          the 4 answer/solution/rubric/extension sections only appear AFTER submission */}
      <div className="mt-5 space-y-2.5">
        {!canViewHint ? (
          <div className="ltl-card-tint rounded-md px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 font-sans">
            <div className="flex items-center gap-2.5 text-xs sm:text-[13px] text-[#334155] dark:text-slate-300">
              <Lock className="w-4 h-4 text-[#003D8E] dark:text-[#7DD3FC] shrink-0" />
              <span>
                <strong className="text-[#003D8E] dark:text-[#7DD3FC]">
                  Chế độ Thi thử đang khóa gợi ý, đáp án &amp; lời giải.
                </strong>{' '}
                Hãy bấm <strong className="text-[#003D8E] dark:text-[#7DD3FC]">Nộp bài</strong> để xem toàn bộ đáp án và tự chấm điểm.
              </span>
            </div>
            {onRequestSubmit && (
              <button
                type="button"
                onClick={onRequestSubmit}
                className="px-3 py-1.5 rounded-md bg-[#003D8E] dark:bg-[#0284C7] hover:bg-[#002e6b] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Nộp bài để xem
              </button>
            )}
          </div>
        ) : (
          <AccordionItem
            title="1. Nhận diện & Gợi ý"
            icon={<Lightbulb className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8]" />}
            open={openSections.hint}
            onToggle={() => toggleSection('hint')}
          >
            <div className="space-y-2 text-[15px] leading-[1.7] font-serif text-[#0F172A] dark:text-slate-100">
              {question.method && (
                <div>
                  <span className="font-sans text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC] mr-1.5">
                    Phương pháp:
                  </span>
                  <MathText text={question.method} />
                </div>
              )}
              {question.idea && (
                <div>
                  <span className="font-sans text-xs font-bold text-[#0079BC] dark:text-[#38BDF8] mr-1.5">
                    Ý tưởng:
                  </span>
                  <MathText text={question.idea} />
                </div>
              )}
              {(!question.idea || !question.hint.includes(question.idea)) && (
                <div>
                  {(question.method || question.idea) && (
                    <span className="font-sans text-xs font-bold text-[#0079BC] dark:text-[#38BDF8] mr-1.5">
                      Nhận diện &amp; gợi ý:
                    </span>
                  )}
                  <MathText text={question.hint} />
                </div>
              )}
            </div>
          </AccordionItem>
        )}

        {canViewPostSubmit && (
          <>
            {/* 2. Đáp án cuối */}
            <AccordionItem
              title="2. Đáp án cuối"
              icon={<Check className="w-4 h-4 text-[#003D8E] dark:text-[#7DD3FC]" />}
              open={openSections.answer}
              onToggle={() => toggleSection('answer')}
            >
              <div className="text-[15.5px] leading-[1.7] font-serif font-semibold text-[#003D8E] dark:text-[#7DD3FC]">
                <MathText text={question.finalAnswer} />
              </div>
            </AccordionItem>

            {/* 3. Lời giải chi tiết */}
            <AccordionItem
              title="3. Lời giải chi tiết"
              icon={<BookOpen className="w-4 h-4 text-[#003D8E] dark:text-[#7DD3FC]" />}
              open={openSections.solution}
              onToggle={() => toggleSection('solution')}
            >
              <div className="space-y-2.5 text-[15px] leading-[1.75] font-serif text-[#0F172A] dark:text-slate-100">
                {question.strategy && (
                  <div className="mb-3 rounded-lg border border-sky-200 dark:border-sky-500/35 bg-sky-50/90 dark:bg-sky-950/45 px-4 py-3">
                    <div className="flex items-center gap-1.5 font-sans text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC] mb-1">
                      <Lightbulb className="w-3.5 h-3.5 text-[#0079BC] dark:text-[#38BDF8] shrink-0" />
                      <span>Định hướng giải</span>
                    </div>
                    <div className="text-[14.5px] leading-[1.7] text-[#1E3A5F] dark:text-sky-100">
                      <MathText text={question.strategy} />
                    </div>
                  </div>
                )}
                {question.solutionSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="pb-2 border-b border-[#A0E9F8]/50 dark:border-sky-400/15 last:border-b-0 last:pb-0"
                  >
                    <MathText text={step} />
                  </div>
                ))}
                {question.solutionImages && question.solutionImages.length > 0 && (
                  <div className="pt-2 space-y-3">
                    {question.solutionImages.map((src, imgIdx) => (
                      <figure key={imgIdx} className="flex flex-col items-center">
                        <img
                          src={src}
                          alt={`Hình lời giải Câu ${question.number} (${imgIdx + 1})`}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="max-w-full max-h-[520px] w-auto rounded border border-[#A0E9F8] bg-white p-2 object-contain"
                        />
                      </figure>
                    ))}
                  </div>
                )}
              </div>
            </AccordionItem>

            {/* 4. Bình luận & Định hướng (only for exam papers) */}
            {showCommentarySection && (
              <AccordionItem
                title="4. Bình luận"
                icon={
                  <MessageSquareText className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8]" />
                }
                open={openSections.commentary}
                onToggle={() => toggleSection('commentary')}
              >
                {commentaryLoading ? (
                  <p className="text-xs font-sans text-[#334155] dark:text-slate-300">
                    Đang tải bình luận...
                  </p>
                ) : commentary ? (
                  <div className="space-y-3.5">
                    {(commentary.topic || commentary.theories.length > 0) && (
                      <div className="flex flex-wrap items-center gap-2 pb-2.5 border-b border-[#A0E9F8]/70 dark:border-sky-400/20 font-sans">
                        {commentary.topic && (
                          <span className="text-xs font-bold text-[#003D8E] dark:text-[#7DD3FC]">
                            {commentary.topic}
                          </span>
                        )}
                        {commentary.theories.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {commentary.theories.map((theoryKey) => (
                              <span
                                key={theoryKey}
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#A0E9F8]/45 dark:bg-sky-900/50 border border-[#90DDF2] dark:border-sky-400/30 text-[#334155] dark:text-sky-100"
                              >
                                {formatTheoryLabel(theoryKey)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {commentary.points.length > 0 ? (
                      <ul className="space-y-3 text-[15px] leading-[1.72] font-serif text-[#0F172A] dark:text-slate-100">
                        {commentary.points.map((pt, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className="mt-[0.62em] h-1.5 w-1.5 rounded-full bg-[#0079BC] dark:bg-[#38BDF8] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <MathText text={pt} />
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs font-sans text-[#334155] dark:text-slate-400">
                        Chưa có nhận xét chi tiết cho câu hỏi này.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs font-sans text-[#334155] dark:text-slate-400">
                    {commentaryError || 'Chưa có bình luận cho câu hỏi này.'}
                  </p>
                )}
              </AccordionItem>
            )}

            {/* 5. Biểu điểm chi tiết — Self-Grading Checklist */}
            <AccordionItem
              title={`Biểu điểm chi tiết & Tự chấm (${selfScore.toFixed(2).replace('.', ',')} / ${rubricSum.toFixed(2).replace('.', ',')} điểm)`}
              icon={<ListChecks className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8]" />}
              open={openSections.rubric}
              onToggle={() => toggleSection('rubric')}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#A0E9F8]/70 dark:border-sky-400/20 font-sans text-xs">
                  <span className="text-[#334155] dark:text-slate-300">
                    Đánh dấu từng ý bạn làm được để tự tính điểm:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onSetAllRubricItems(
                          allChecked ? [] : question.rubric.map((_, i) => i)
                        )
                      }
                      className="px-2.5 py-1 rounded border border-[#A0E9F8] dark:border-sky-400/30 bg-white/80 dark:bg-slate-800/80 hover:bg-[#E0F8FA] dark:hover:bg-slate-700 text-[#003D8E] dark:text-[#7DD3FC] font-semibold transition-colors cursor-pointer"
                    >
                      {allChecked ? 'Bỏ chọn tất cả' : 'Tick tất cả'}
                    </button>
                  </div>
                </div>

                <ul className="divide-y divide-[#A0E9F8]/60 dark:divide-sky-400/15 font-serif text-[14.5px]">
                  {question.rubric.map((item, idx) => {
                    const checked = checkedRubricIndices.includes(idx);
                    return (
                      <li key={idx} className="py-2 first:pt-0 last:pb-0">
                        <label className="flex items-start gap-3 cursor-pointer select-none group">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleRubricItem(idx)}
                            className="mt-1 h-4 w-4 rounded accent-[#003D8E] dark:accent-[#38BDF8] shrink-0 cursor-pointer"
                          />
                          <span
                            className={`flex-1 leading-relaxed transition-colors ${
                              checked
                                ? 'text-[#003D8E] dark:text-[#E0F2FE]'
                                : 'text-[#0F172A] dark:text-slate-200 group-hover:text-[#003D8E] dark:group-hover:text-white'
                            }`}
                          >
                            <MathText text={item.criterion} />
                          </span>
                          <span
                            className={`font-bold italic tabular-nums whitespace-nowrap shrink-0 pl-2 ${
                              checked
                                ? 'text-[#003D8E] dark:text-[#38BDF8]'
                                : 'text-[#0079BC]/80 dark:text-[#38BDF8]/70'
                            }`}
                          >
                            +{item.points.toFixed(2).replace('.', ',')}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                <div className="pt-2.5 border-t border-[#003D8E]/30 dark:border-sky-400/25 flex items-center justify-between font-sans text-xs">
                  <span className="text-[#334155] dark:text-slate-300">
                    Điểm tự chấm câu {question.number}:
                  </span>
                  <span className="text-sm font-bold text-[#003D8E] dark:text-[#7DD3FC] tabular-nums">
                    {selfScore.toFixed(2).replace('.', ',')} / {maxScore.toFixed(2).replace('.', ',')} điểm
                  </span>
                </div>
              </div>
            </AccordionItem>

            {/* 5. Mở rộng & Bẫy thường gặp */}
            <AccordionItem
              title="Mở rộng & Bẫy thường gặp"
              icon={<AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300" />}
              open={openSections.extension}
              onToggle={() => toggleSection('extension')}
            >
              <div className="text-[15px] leading-[1.7] font-serif text-[#0F172A] dark:text-slate-100">
                <MathText text={question.extensionOrPitfall} />
              </div>
            </AccordionItem>
          </>
        )}
      </div>
    </article>
  );
};

interface AccordionItemProps {
  title: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const AccordionItem: React.FC<AccordionItemProps> = ({
  title,
  icon,
  open,
  onToggle,
  children,
}) => {
  return (
    <div
      className={`rounded-r-md rounded-l-[2px] overflow-hidden border border-[#A0E9F8]/80 dark:border-sky-400/20 bg-[#E0F8FA]/45 dark:bg-slate-800/55 border-l-4 transition-colors ${
        open
          ? 'border-l-[#003D8E] dark:border-l-[#38BDF8]'
          : 'border-l-[#0079BC]/70 dark:border-l-sky-500/60'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left font-sans text-xs sm:text-[13px] font-semibold text-[#003D8E] dark:text-[#7DD3FC] hover:bg-[#E0F8FA]/75 dark:hover:bg-sky-900/35 transition-colors cursor-pointer"
        aria-expanded={open}
      >
        <span className="inline-flex items-center gap-2">
          {icon}
          <span>{title}</span>
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#0079BC] dark:text-[#38BDF8] shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-4 py-3 border-t border-[#A0E9F8]/70 dark:border-sky-400/20 bg-white/60 dark:bg-slate-900/55">
          {children}
        </div>
      )}
    </div>
  );
};
