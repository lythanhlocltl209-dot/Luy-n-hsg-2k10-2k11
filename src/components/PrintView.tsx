import React, { useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import {
  BRAND_NAME,
  ExamPaper,
  PrintLayoutMode,
  WatermarkConfig,
} from '../types';
import { formatVnScore } from '../utils/examParser';
import { MathText } from './MathText';
import { OfficialHeaderBlock } from './OfficialHeaderBlock';
import { WatermarkLayer } from './WatermarkLayer';

interface PrintViewProps {
  exam: ExamPaper;
  watermark: WatermarkConfig;
  initialMode: PrintLayoutMode;
  canViewAnswers: boolean;
  onClose: () => void;
}

export const PrintView: React.FC<PrintViewProps> = ({
  exam,
  watermark,
  initialMode,
  canViewAnswers,
  onClose,
}) => {
  const [layoutMode, setLayoutMode] = useState<PrintLayoutMode>(
    canViewAnswers ? initialMode : 'lined-worksheet'
  );
  const [showOfficialHeader, setShowOfficialHeader] = useState<boolean>(
    exam.headerMeta.showOfficialHeader
  );
  const [autoLinesByDifficulty, setAutoLinesByDifficulty] = useState<boolean>(true);
  const [linesPerQuestion, setLinesPerQuestion] = useState<number>(10);
  const [includeRubric, setIncludeRubric] = useState<boolean>(true);
  const [includeHint, setIncludeHint] = useState<boolean>(false);

  const handlePrint = () => {
    window.print();
  };

  const effectiveHeaderMeta = {
    ...exam.headerMeta,
    showOfficialHeader,
  };

  return (
    <div className="min-h-screen bg-[#E9F5F9] print:bg-white relative text-[#0F172A]">
      {/* Watermark visible both on preview and printed pages */}
      <WatermarkLayer config={watermark} />

      {/* Control toolbar — hidden when printing */}
      <div className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#003D8E] px-4 py-3 shadow-sm font-sans">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#A0E9F8] text-xs font-semibold text-[#003D8E] hover:bg-[#E0F8FA] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại</span>
            </button>

            <div className="flex items-center p-1 rounded-md bg-[#E0F8FA]/80 border border-[#A0E9F8]">
              {canViewAnswers && (
                <button
                  type="button"
                  onClick={() => setLayoutMode('exam-with-answers')}
                  className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    layoutMode === 'exam-with-answers'
                      ? 'bg-[#003D8E] text-white'
                      : 'text-[#003D8E] hover:bg-white/70'
                  }`}
                >
                  In Đề + Đáp án
                </button>
              )}
              <button
                type="button"
                onClick={() => setLayoutMode('lined-worksheet')}
                className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  layoutMode === 'lined-worksheet'
                    ? 'bg-[#003D8E] text-white'
                    : 'text-[#003D8E] hover:bg-white/70'
                }`}
              >
                In Đề cách dòng
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#334155]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showOfficialHeader}
                onChange={(e) => setShowOfficialHeader(e.target.checked)}
                className="accent-[#003D8E]"
              />
              <span>Khối đầu đề 2 cột</span>
            </label>

            {layoutMode === 'lined-worksheet' ? (
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoLinesByDifficulty}
                    onChange={(e) => setAutoLinesByDifficulty(e.target.checked)}
                    className="accent-[#003D8E]"
                  />
                  <span className="font-medium text-[#003D8E]">
                    Tự động số dòng theo độ khó (8 / 14)
                  </span>
                </label>

                {!autoLinesByDifficulty && (
                  <label className="inline-flex items-center gap-1.5">
                    <span>Cố định:</span>
                    <select
                      value={linesPerQuestion}
                      onChange={(e) => setLinesPerQuestion(Number(e.target.value))}
                      className="px-2 py-1 rounded border border-[#A0E9F8] bg-white text-[#003D8E] font-semibold"
                    >
                      <option value={6}>6 dòng</option>
                      <option value={8}>8 dòng</option>
                      <option value={10}>10 dòng</option>
                      <option value={12}>12 dòng</option>
                      <option value={14}>14 dòng</option>
                      <option value={16}>16 dòng</option>
                    </select>
                  </label>
                )}
              </div>
            ) : (
              <>
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeRubric}
                    onChange={(e) => setIncludeRubric(e.target.checked)}
                    className="accent-[#003D8E]"
                  />
                  <span>Biểu điểm</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeHint}
                    onChange={(e) => setIncludeHint(e.target.checked)}
                    className="accent-[#003D8E]"
                  />
                  <span>Gợi ý</span>
                </label>
              </>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#003D8E] hover:bg-[#002e6b] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>In / Lưu PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Print-only fixed running header & footer */}
      <div className="print-only print-running-header px-1">
        <div className="flex items-center justify-between text-[10pt]">
          <span className="font-bold text-[#003D8E] truncate pr-4">
            ▸ {exam.title}
          </span>
          <span className="font-bold text-[#0079BC] whitespace-nowrap shrink-0">
            {BRAND_NAME}
          </span>
        </div>
      </div>

      <div className="print-only print-running-footer px-1">
        <div className="flex items-center justify-between text-[9.5pt]">
          <span className="italic text-[#0079BC]">{BRAND_NAME}</span>
          <span className="font-bold text-[#003D8E]">
            {exam.headerMeta.examCodeLabel} · Tổng {exam.totalPoints.toFixed(1).replace('.', ',')} điểm
          </span>
        </div>
      </div>

      {/* A4 paper preview sheet */}
      <div className="relative z-10 max-w-[210mm] mx-auto my-6 print:my-0 bg-white/95 print:bg-transparent shadow-md print:shadow-none px-6 py-8 sm:px-10 sm:py-10 print:px-0 print:py-8">
        {/* Screen preview running header with exactly 1 line 1pt #003D8E */}
        <div className="no-print flex items-center justify-between gap-4 pb-2 mb-4 ltl-header-rule text-xs sm:text-sm">
          <span className="font-bold text-[#003D8E] truncate">
            ▸ {exam.title}
          </span>
          <span className="font-bold text-[#0079BC] whitespace-nowrap shrink-0">
            {BRAND_NAME}
          </span>
        </div>

        {/* Optional Sở GD&ĐT 2-column header block (NO extra rule above it) */}
        <OfficialHeaderBlock meta={effectiveHeaderMeta} />

        {/* Question blocks */}
        <div className="space-y-6">
          {exam.questions.map((q) => (
            <section
              key={q.number}
              className="print-question-block pb-3"
            >
              <div className="font-serif text-[14.5px] sm:text-[15.5px] leading-[1.7] text-[#0F172A] font-normal">
                <span className="font-bold text-[#003D8E] mr-1.5">
                  Câu {q.number}:[LTL]
                </span>
                <span className="font-bold italic text-[#0079BC] mr-2 tabular-nums">
                  {formatVnScore(q.points)}
                </span>
                <MathText text={q.content} />
              </div>

              {q.imageUrl && (
                <div className="mt-3 flex justify-center">
                  <img
                    src={q.imageUrl}
                    alt={`Hình Câu ${q.number}`}
                    referrerPolicy="no-referrer"
                    className="max-h-56 object-contain"
                  />
                </div>
              )}
              {q.stemImages && q.stemImages.length > 0 && (
                <div className="mt-3 space-y-2">
                  {q.stemImages.map((src, imgIdx) => (
                    <div key={imgIdx} className="flex justify-center">
                      <img
                        src={src}
                        alt={`Hình minh họa Câu ${q.number}${q.stemImages && q.stemImages.length > 1 ? ` (${imgIdx + 1})` : ''}`}
                        referrerPolicy="no-referrer"
                        className="max-w-full max-h-[300px] object-contain bg-white border border-[#A0E9F8]/70 rounded p-1"
                      />
                    </div>
                  ))}
                </div>
              )}

              {layoutMode === 'lined-worksheet' ? (() => {
                const count = autoLinesByDifficulty
                  ? q.difficulty === 'Vận dụng cao / Phân loại HSG'
                    ? 14
                    : 8
                  : linesPerQuestion;
                return (
                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-serif font-bold text-[14px] text-[#003D8E]">
                        Lời giải:
                      </p>
                      <span className="no-print text-[11px] font-sans text-[#334155]/70">
                        {count} dòng
                      </span>
                    </div>
                    <div className="w-full">
                      {Array.from({ length: count }).map((_, i) => (
                        <div key={i} className="ltl-ruled-line" />
                      ))}
                    </div>
                  </div>
                );
              })() : (
                <div className="mt-3 ltl-card-tint rounded-md p-3.5 space-y-2.5">
                  {includeHint && (
                    <div className="text-[13.5px] leading-relaxed font-serif space-y-1">
                      {q.method && (
                        <div>
                          <span className="font-bold text-[#003D8E]">
                            Phương pháp:{' '}
                          </span>
                          <MathText text={q.method} />
                        </div>
                      )}
                      {q.idea && (
                        <div>
                          <span className="font-bold text-[#0079BC]">
                            Ý tưởng:{' '}
                          </span>
                          <MathText text={q.idea} />
                        </div>
                      )}
                      {(!q.idea || !q.hint.includes(q.idea)) && (
                        <div>
                          <span className="font-bold text-[#0079BC]">
                            Gợi ý:{' '}
                          </span>
                          <MathText text={q.hint} />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="text-[14px] leading-relaxed font-serif">
                    <span className="font-bold text-[#003D8E]">
                      Đáp án:{' '}
                    </span>
                    <span className="font-semibold text-[#003D8E]">
                      <MathText text={q.finalAnswer} />
                    </span>
                  </div>

                  <div className="text-[13.5px] leading-[1.68] font-serif space-y-1">
                    <p className="font-bold text-[#003D8E]">
                      Lời giải chi tiết:
                    </p>
                    {q.solutionSteps.map((step, idx) => (
                      <div key={idx} className="pl-2">
                        <MathText text={step} />
                      </div>
                    ))}
                    {q.solutionImages && q.solutionImages.length > 0 && (
                      <div className="pt-2 space-y-2">
                        {q.solutionImages.map((src, imgIdx) => (
                          <div key={imgIdx} className="flex justify-center">
                            <img
                              src={src}
                              alt={`Hình lời giải Câu ${q.number} (${imgIdx + 1})`}
                              referrerPolicy="no-referrer"
                              className="max-w-full max-h-[380px] object-contain bg-white border border-[#A0E9F8]/70 rounded p-1"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {includeRubric && q.rubric.length > 0 && (
                    <div className="pt-2 border-t border-[#A0E9F8]/80">
                      <p className="font-sans text-[11px] font-bold text-[#003D8E] mb-1">
                        Biểu điểm chi tiết:
                      </p>
                      <table className="w-full text-[12.5px] border-collapse">
                        <tbody>
                          {q.rubric.map((r, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-b border-[#A0E9F8]/50 last:border-b-0"
                            >
                              <td className="py-1 pr-2 font-serif">
                                <MathText text={r.criterion} />
                              </td>
                              <td className="py-1 pl-2 text-right font-bold italic text-[#0079BC] tabular-nums whitespace-nowrap align-top">
                                {r.points.toFixed(2).replace('.', ',')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          ))}
        </div>

        {/* End of paper marker */}
        <div className="mt-8 pt-3 text-center font-serif italic text-xs text-[#334155] space-y-1">
          <div className="font-semibold not-italic tracking-wide text-[#003D8E]">
            ——— HẾT ———
          </div>
          {exam.category === 'exam' && (
            <p>
              Thí sinh không được sử dụng tài liệu và máy tính cầm tay. Giám thị không giải thích gì thêm.
            </p>
          )}
        </div>

        {/* Screen preview footer */}
        <div className="no-print mt-8 pt-3 flex items-center justify-between text-xs sm:text-sm">
          <span className="italic text-[#0079BC]">{BRAND_NAME}</span>
          <span className="font-bold text-[#003D8E]">
            Trang 1 / 1 · {exam.questions.length} câu
          </span>
        </div>
      </div>
    </div>
  );
};
