import React from 'react';
import { ExamHeaderMeta } from '../types';

interface OfficialHeaderBlockProps {
  meta: ExamHeaderMeta;
}

/**
 * Centered 2-column Sở GD&ĐT official exam heading block.
 * Intentionally omits short intermediate dividing lines per LTL specification.
 */
export const OfficialHeaderBlock: React.FC<OfficialHeaderBlockProps> = ({
  meta,
}) => {
  if (!meta.showOfficialHeader) return null;

  return (
    <div className="w-full py-4 sm:py-5 mb-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 text-center font-serif">
        <div className="flex flex-col items-center justify-start space-y-0.5">
          <p className="text-[13px] sm:text-[14px] font-normal text-[#0F172A] tracking-wide uppercase">
            {meta.departmentLine1}
          </p>
          <p className="text-[13px] sm:text-[14px] font-bold text-[#003D8E] tracking-wide uppercase">
            {meta.departmentLine2}
          </p>
          <p className="text-[13px] sm:text-[14px] font-bold text-[#003D8E] pt-1">
            {meta.examCodeLabel}
          </p>
          <p className="text-[12.5px] sm:text-[13px] italic text-[#334155]">
            {meta.pageCountLabel}
          </p>
        </div>

        <div className="flex flex-col items-center justify-start space-y-0.5">
          <p className="text-[13px] sm:text-[14px] font-bold text-[#003D8E] tracking-wide uppercase">
            {meta.contestTitle}
          </p>
          <p className="text-[13px] sm:text-[13.5px] font-normal text-[#334155]">
            {meta.examDate}
          </p>
          <p className="text-[13.5px] sm:text-[14px] font-bold text-[#0079BC] pt-1">
            {meta.subjectLine}
          </p>
          <p className="text-[12.5px] sm:text-[13px] italic text-[#334155]">
            {meta.durationLine}
          </p>
        </div>
      </div>
    </div>
  );
};
