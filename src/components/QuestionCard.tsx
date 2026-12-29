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
} from 'lucide-react';
import { QuestionItem } from '../types';
import { formatVnScore } from '../utils/examParser';
import { MathText } from './MathText';

interface QuestionCardProps {
  question: QuestionItem;
  isDone: boolean;
  isFlagged: boolean;
  note: string;
  solutionsLocked: boolean;
  isAdminPreview?: boolean;
  onToggleDone: () => void;
  onToggleFlag: () => void;
  onChangeNote: (val: string) => void;
  defaultExpandAll?: boolean;
}

type SectionKey = 'hint' | 'answer' | 'solution' | 'rubric' | 'extension';

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  isDone,
  isFlagged,
  note,
  solutionsLocked,
  isAdminPreview = false,
  onToggleDone,
  onToggleFlag,
  onChangeNote,
  defaultExpandAll = false,
}) => {
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    hint: defaultExpandAll,
    answer: defaultExpandAll,
    solution: defaultExpandAll,
    rubric: defaultExpandAll,
    extension: defaultExpandAll,
  });

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const canViewSolutions = !solutionsLocked || isAdminPreview;
  const rubricSum = Number(
    question.rubric.reduce((s, r) => s + r.points, 0).toFixed(2)
  );

  return (
    <article
      id={`cau-${question.number}`}
      className="ltl-card rounded-lg p-4 sm:p-6 transition-colors duration-150"
    >
      {/* Question metadata line — clean unboxed typography, zero pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#A0E9F8]/70 font-sans">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#334155]">
          <span className="font-semibold text-[#003D8E]">{question.topic}</span>
          <span aria-hidden="true" className="text-[#90DDF2]">
            ·
          </span>
          <span
            className={
              question.difficulty === 'Vận dụng cao / Phân loại HSG'
                ? 'font-medium text-[#B45309]'
                : 'font-medium text-[#0079BC]'
            }
          >
            {question.difficulty}
          </span>
          {question.skill && (
            <>
              <span aria-hidden="true" className="hidden sm:inline text-[#90DDF2]">
                ·
              </span>
              <span className="hidden sm:inline text-[#334155]/90">
                {question.skill}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleFlag}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFlagged
                ? 'bg-amber-50/90 border-amber-300 text-amber-800'
                : 'bg-white/60 border-[#A0E9F8] text-[#334155] hover:border-[#0079BC] hover:text-[#003D8E]'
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
                ? 'bg-[#003D8E] border-[#003D8E] text-white'
                : 'bg-white/60 border-[#A0E9F8] text-[#003D8E] hover:bg-[#E0F8FA]/80'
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
      <div className="font-serif text-[15.5px] sm:text-[16.5px] leading-[1.75] text-[#0F172A] font-normal">
        <span className="font-bold text-[#003D8E] mr-1.5">
          Câu {question.number}:[LTL]
        </span>
        <span className="font-bold italic text-[#0079BC] mr-2 tabular-nums">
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
            className="max-h-72 w-auto rounded border border-[#A0E9F8] bg-white/80 p-2 object-contain"
          />
          <figcaption className="mt-1.5 text-xs italic text-[#334155]">
            Hình minh họa Câu {question.number}
          </figcaption>
        </figure>
      )}

      {/* Quick draft / note area with #90DDF2 horizontal ruled lines */}
      <div className="mt-5 pt-4 border-t border-[#A0E9F8]/60">
        <div className="flex items-center justify-between gap-2 mb-2 font-sans">
          <label
            htmlFor={`note-${question.number}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003D8E]"
          >
            <PenLine className="w-3.5 h-3.5 text-[#0079BC]" />
            <span>Nháp & ghi chú cá nhân</span>
          </label>
          <span className="text-[11px] text-[#334155]/80">
            Tự động lưu theo tài khoản
          </span>
        </div>
        <textarea
          id={`note-${question.number}`}
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          rows={4}
          placeholder="Ghi hướng giải, biến đổi nháp, điều kiện xác định hoặc lưu ý cho câu này..."
          className="ltl-ruled-textarea w-full rounded-md border border-[#A0E9F8] px-3 text-[14.5px] font-serif text-[#0F172A] placeholder:text-[#334155]/45 focus:outline-none focus:ring-2 focus:ring-[#0079BC]/30 focus:border-[#0079BC] resize-y"
        />
      </div>

      {/* Progressive disclosure solution panels OR locked exam state */}
      <div className="mt-5">
        {!canViewSolutions ? (
          <div className="ltl-card-tint rounded-md px-4 py-3.5 flex items-center gap-3 font-sans">
            <Lock className="w-4 h-4 text-[#003D8E] shrink-0" />
            <div className="text-xs sm:text-sm text-[#334155]">
              <span className="font-semibold text-[#003D8E]">
                Chế độ Thi thử đang khóa đáp án & lời giải.
              </span>{' '}
              Hãy bấm <strong className="text-[#003D8E]">Nộp bài</strong> ở thanh công cụ phía trên (hoặc chờ giáo viên mở khóa) để đối chiếu lời giải chi tiết.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {isAdminPreview && solutionsLocked && (
              <p className="text-xs font-sans text-[#0079BC] italic">
                Bạn đang xem với quyền Giáo viên (học sinh đang bị khóa đáp án ở chế độ Thi thử).
              </p>
            )}

            {/* 1. Nhận diện & Gợi ý */}
            <AccordionItem
              title="1. Nhận diện & Gợi ý"
              icon={<Lightbulb className="w-4 h-4 text-[#0079BC]" />}
              open={openSections.hint}
              onToggle={() => toggleSection('hint')}
            >
              <div className="text-[15px] leading-[1.7] font-serif text-[#0F172A]">
                <MathText text={question.hint} />
              </div>
            </AccordionItem>

            {/* 2. Đáp án cuối */}
            <AccordionItem
              title="2. Đáp án cuối"
              icon={<Check className="w-4 h-4 text-[#003D8E]" />}
              open={openSections.answer}
              onToggle={() => toggleSection('answer')}
            >
              <div className="text-[15.5px] leading-[1.7] font-serif font-semibold text-[#003D8E]">
                <MathText text={question.finalAnswer} />
              </div>
            </AccordionItem>

            {/* 3. Lời giải chi tiết */}
            <AccordionItem
              title="3. Lời giải chi tiết"
              icon={<BookOpen className="w-4 h-4 text-[#003D8E]" />}
              open={openSections.solution}
              onToggle={() => toggleSection('solution')}
            >
              <div className="space-y-2.5 text-[15px] leading-[1.75] font-serif text-[#0F172A]">
                {question.solutionSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="pb-2 border-b border-[#A0E9F8]/50 last:border-b-0 last:pb-0"
                  >
                    <MathText text={step} />
                  </div>
                ))}
              </div>
            </AccordionItem>

            {/* 4. Biểu điểm chi tiết */}
            <AccordionItem
              title={`Biểu điểm chi tiết (tổng ${formatVnScore(rubricSum).replace(/[()]/g, '')})`}
              icon={<ListChecks className="w-4 h-4 text-[#0079BC]" />}
              open={openSections.rubric}
              onToggle={() => toggleSection('rubric')}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#003D8E]/40 text-left font-sans text-xs font-semibold text-[#003D8E]">
                      <th className="py-2 pr-3">Nội dung yêu cầu chấm</th>
                      <th className="py-2 pl-3 text-right w-24 whitespace-nowrap">
                        Điểm
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-serif text-[14.5px]">
                    {question.rubric.map((item, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-[#A0E9F8]/60 last:border-b-0"
                      >
                        <td className="py-2 pr-3 text-[#0F172A] leading-relaxed">
                          <MathText text={item.criterion} />
                        </td>
                        <td className="py-2 pl-3 text-right font-bold italic text-[#0079BC] tabular-nums whitespace-nowrap align-top">
                          {item.points.toFixed(2).replace('.', ',')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </AccordionItem>

            {/* 5. Mở rộng & Bẫy thường gặp */}
            <AccordionItem
              title="Mở rộng & Bẫy thường gặp"
              icon={<AlertTriangle className="w-4 h-4 text-amber-700" />}
              open={openSections.extension}
              onToggle={() => toggleSection('extension')}
            >
              <div className="text-[15px] leading-[1.7] font-serif text-[#0F172A]">
                <MathText text={question.extensionOrPitfall} />
              </div>
            </AccordionItem>
          </div>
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
    <div className="ltl-card-tint rounded-md overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left font-sans text-xs sm:text-[13px] font-semibold text-[#003D8E] hover:bg-[#E0F8FA]/70 transition-colors cursor-pointer"
        aria-expanded={open}
      >
        <span className="inline-flex items-center gap-2">
          {icon}
          <span>{title}</span>
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#0079BC] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#0079BC] shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-4 py-3 border-t border-[#A0E9F8]/70 bg-white/55">
          {children}
        </div>
      )}
    </div>
  );
};
