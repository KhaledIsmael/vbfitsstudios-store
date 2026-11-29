import React from 'react';
import { formatEgp, normalizeCompareAtPrice } from '../../lib/pricing';

interface PriceDisplayProps {
  price: number;
  compareAtPrice?: number | null;
  /** Multiplier (e.g. quantity) applied to both prices. */
  multiplier?: number;
  minFraction?: number;
  className?: string;
  currencyLabel?: string;
}

/**
 * Renders the current price, and — when a valid compare-at price exists —
 * the original price struck through beside it with the sale price highlighted.
 */
export const PriceDisplay: React.FC<PriceDisplayProps> = ({
  price,
  compareAtPrice,
  multiplier = 1,
  minFraction = 2,
  className = '',
  currencyLabel = 'EGP',
}) => {
  const compare = normalizeCompareAtPrice(price, compareAtPrice);
  const current = `${formatEgp(price * multiplier, minFraction)} ${currencyLabel}`;

  if (!compare) {
    return <span className={className}>{current}</span>;
  }

  const original = `${formatEgp(compare * multiplier, minFraction)} ${currencyLabel}`;

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className="sr-only">Original price {original}. Sale price {current}.</span>
      <s aria-hidden="true" className="line-through decoration-1 text-[#111111] opacity-90">
        {original}
      </s>
      <span aria-hidden="true" className="text-[#B85C5C] font-semibold">
        {current}
      </span>
    </span>
  );
};
