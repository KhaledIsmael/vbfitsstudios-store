/**
 * Sale / "compare-at" pricing helpers.
 *
 * `price` is ALWAYS the real amount the customer pays (checkout, cart and orders use it).
 * `compareAtPrice` is display-only: the original price shown struck-through next to it.
 * It is only honoured when it is a finite number strictly greater than `price`,
 * so a stale or mistyped value can never display a fake "discount".
 */

export function normalizeCompareAtPrice(
  price: number | null | undefined,
  compareAt: unknown
): number | null {
  const current = Number(price);
  const compare = Number(compareAt);
  if (compareAt === null || compareAt === undefined || compareAt === '') return null;
  if (!Number.isFinite(current) || !Number.isFinite(compare)) return null;
  if (current <= 0 || compare <= current) return null;
  return Math.round(compare * 100) / 100;
}

export function getDiscountPercent(price: number, compareAt: number | null | undefined): number {
  const valid = normalizeCompareAtPrice(price, compareAt);
  if (!valid) return 0;
  return Math.round(((valid - price) / valid) * 100);
}

export function formatEgp(value: number, minFraction = 2): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: minFraction,
    maximumFractionDigits: 2,
  });
}
