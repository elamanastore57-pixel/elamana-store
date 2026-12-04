import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { isSafeDisplayUrl } from '../utils/format';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  outOfStock?: boolean;
}

export function ProductImage({
  src,
  alt,
  className = '',
  outOfStock = false,
}: ProductImageProps) {
  const [hasError, setHasError] = useState(false);
  const validSrc = isSafeDisplayUrl(src) ? src : '';

  if (!validSrc || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E2E8F0] text-[#475569] p-6 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Lightbulb className="w-8 h-8 mb-2 text-[#1E3A8A] opacity-80" strokeWidth={1.5} />
        <span className="text-xs font-medium line-clamp-2 max-w-[18ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${className} ${outOfStock ? 'grayscale-[55%] opacity-75' : ''}`}
    />
  );
}
