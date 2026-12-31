import React, { useState } from 'react';
import { BRAND_NAME, DEFAULT_LOGO_PATH } from '../types';

interface BrandMarkProps {
  className?: string;
  size?: 'sm' | 'md';
}

/** Compact header brand mark pairing ltl-logo.webp (24px-28px) with "Lý Thành Lộc – LTL" */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = '',
  size = 'sm',
}) => {
  const [failed, setFailed] = useState(false);
  const imgSize = size === 'md' ? 'w-7 h-7' : 'w-6 h-6';

  return (
    <div
      className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${className}`}
    >
      {!failed ? (
        <img
          src={DEFAULT_LOGO_PATH}
          alt="Logo LTL"
          onError={() => setFailed(true)}
          className={`${imgSize} rounded-full object-contain bg-white/90 p-0.5 border border-[#A0E9F8]/80 shrink-0`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${imgSize} rounded-full border border-[#003D8E] dark:border-[#38BDF8] bg-white/90 dark:bg-slate-800/90 flex items-center justify-center font-serif text-[9px] font-bold text-[#003D8E] dark:text-[#7DD3FC] shrink-0`}
        >
          LTL
        </span>
      )}
      <span className="font-serif text-[13px] sm:text-[15px] font-bold text-[#0079BC] dark:text-[#38BDF8] whitespace-nowrap">
        {BRAND_NAME}
      </span>
    </div>
  );
};
