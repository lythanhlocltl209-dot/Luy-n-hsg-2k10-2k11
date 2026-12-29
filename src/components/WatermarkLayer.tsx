import React, { useState } from 'react';
import { DEFAULT_WATERMARK_PATH, WatermarkConfig } from '../types';

interface WatermarkLayerProps {
  config: WatermarkConfig;
  className?: string;
}

export const WatermarkLayer: React.FC<WatermarkLayerProps> = ({
  config,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const src =
    config.type === 'custom' && config.customDataUrl
      ? config.customDataUrl
      : config.type === 'default-pisces'
      ? DEFAULT_WATERMARK_PATH
      : null;

  const opacity = Math.min(0.28, Math.max(0.06, config.opacity ?? 0.15));

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none fixed inset-0 flex items-center justify-center z-0 overflow-hidden print-watermark ${className}`}
    >
      {src && !imgError ? (
        <img
          src={src}
          alt=""
          onError={() => setImgError(true)}
          referrerPolicy="no-referrer"
          className="w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] md:w-[500px] md:h-[500px] object-contain"
          style={{ opacity }}
        />
      ) : (
        <div
          className="flex flex-col items-center justify-center border-2 border-[#003D8E] rounded-full w-[300px] h-[300px] sm:w-[380px] sm:h-[380px]"
          style={{ opacity }}
        >
          <span className="font-serif text-7xl sm:text-8xl font-bold tracking-[0.18em] text-[#003D8E] pl-[0.18em]">
            LTL
          </span>
          <span className="font-serif italic text-sm tracking-widest text-[#0079BC] mt-2">
            Lý Vân Phong
          </span>
        </div>
      )}
    </div>
  );
};
