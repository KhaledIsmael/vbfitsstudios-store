import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const { fromCalls, updateSpy } = vi.hoisted(() => ({
  fromCalls: [] as string[],
  updateSpy: vi.fn(),
}));

function makeChain(table: string): any {
  const chain: any = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    single: vi.fn().mockResolvedValue({ data: { id: 'x' }, error: null }),
    insert: vi.fn(() => chain),
    delete: vi.fn(() => chain),
    upsert: vi.fn().mockResolvedValue({ error: null }),
    update: vi.fn((payload: any) => {
      updateSpy(table, payload);
      return chain;
    }),
    then: (resolve: any) => resolve({ data: null, error: null }),
  };
  return chain;
}

vi.mock('../lib/supabaseClient', () => {
  const client = {
    from: vi.fn((table: string) => {
      fromCalls.push(table);
      return makeChain(table);
    }),
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
    storage: { from: vi.fn() },
  };
  return { supabase: client, adminSupabase: client };
});

import {
  normalizeCompareAtPrice,
  getDiscountPercent,
} from '../lib/pricing';
import { PriceDisplay } from '../components/ui/PriceDisplay';
import { saveAdminProduct } from '../lib/adminProducts';

const PRODUCT_UUID = '3f8e2b0a-1c4d-4e6f-8a9b-0c1d2e3f4a5b';

describe('Sale / compare-at pricing', () => {
  describe('normalizeCompareAtPrice', () => {
    it('keeps a compare-at price only when it is strictly greater than the current price', () => {
      expect(normalizeCompareAtPrice(790, 990)).toBe(990);
      expect(normalizeCompareAtPrice(790, 790)).toBeNull();
      expect(normalizeCompareAtPrice(790, 500)).toBeNull();
    });

    it('rejects empty, null, NaN and non-positive values so no fake discount can appear', () => {
      expect(normalizeCompareAtPrice(790, null)).toBeNull();
      expect(normalizeCompareAtPrice(790, undefined)).toBeNull();
      expect(normalizeCompareAtPrice(790, '')).toBeNull();
      expect(normalizeCompareAtPrice(790, 'abc')).toBeNull();
      expect(normalizeCompareAtPrice(0, 990)).toBeNull();
      expect(normalizeCompareAtPrice(-5, 990)).toBeNull();
    });

    it('computes the discount percentage from the two prices', () => {
      expect(getDiscountPercent(790, 990)).toBe(20);
      expect(getDiscountPercent(500, 1000)).toBe(50);
      expect(getDiscountPercent(790, 790)).toBe(0);
    });
  });

  describe('PriceDisplay (what the customer sees)', () => {
    it('shows the struck-through original price AND the sale price when a discount is set', () => {
      const html = renderToStaticMarkup(
        React.createElement(PriceDisplay, { price: 790, compareAtPrice: 990 })
      );
      expect(html).toContain('<s ');
      expect(html).toContain('990.00 EGP');
      expect(html).toContain('790.00 EGP');
      // Original appears inside the strikethrough element, sale price outside it
      const struck = html.match(/<s [^>]*>(.*?)<\/s>/)?.[1] ?? '';
      expect(struck).toContain('990.00');
      expect(struck).not.toContain('790.00');
    });

    it('shows only the normal price when there is no discount', () => {
      const html = renderToStaticMarkup(React.createElement(PriceDisplay, { price: 790 }));
      expect(html).not.toContain('<s ');
      expect(html).toContain('790.00 EGP');
    });

    it('ignores an invalid compare-at price (lower than the current price)', () => {
      const html = renderToStaticMarkup(
        React.createElement(PriceDisplay, { price: 790, compareAtPrice: 400 })
      );
      expect(html).not.toContain('<s ');
      expect(html).not.toContain('400.00');
    });

    it('scales both prices by quantity for the sticky add-to-cart bar', () => {
      const html = renderToStaticMarkup(
        React.createElement(PriceDisplay, { price: 790, compareAtPrice: 990, multiplier: 2 })
      );
      expect(html).toContain('1,980.00 EGP');
      expect(html).toContain('1,580.00 EGP');
    });
  });

  describe('saveAdminProduct (admin dashboard -> storefront)', () => {
    beforeEach(() => {
      fromCalls.length = 0;
      updateSpy.mockClear();
    });

    it('keeps compare_at_price OUT of the core product update so saving never breaks before the optional column exists', async () => {
      await saveAdminProduct(
        {
          id: PRODUCT_UUID,
          name: 'Synthetic Tee',
          slug: 'synthetic-tee',
          price: 790,
          compare_at_price: 990,
        },
        [],
        []
      );

      const productUpdates = updateSpy.mock.calls.filter(([t]) => t === 'products').map(([, p]) => p);
      const core = productUpdates.find((p) => 'name' in p);
      expect(core).toBeDefined();
      expect(core).not.toHaveProperty('compare_at_price');
      expect(core.price).toBe(790);

      const compareOnly = productUpdates.find((p) => Object.keys(p).length === 1);
      expect(compareOnly).toEqual({ compare_at_price: 990 });
    });

    it('publishes the sale price to the storefront through the catalog override', async () => {
      const result = await saveAdminProduct(
        {
          id: PRODUCT_UUID,
          name: 'Synthetic Tee',
          slug: 'synthetic-tee',
          price: 790,
          compare_at_price: 990,
        },
        [],
        []
      );
      expect(result.error).toBeNull();
      expect(result.data?.price).toBe(790);
      expect(result.data?.compare_at_price).toBe(990);
    });

    it('drops an invalid compare-at price (not greater than price) instead of saving a fake discount', async () => {
      const result = await saveAdminProduct(
        {
          id: PRODUCT_UUID,
          name: 'Synthetic Tee',
          slug: 'synthetic-tee',
          price: 790,
          compare_at_price: 700,
        },
        [],
        []
      );
      expect(result.data?.compare_at_price).toBeNull();
      const compareOnly = updateSpy.mock.calls
        .filter(([t]) => t === 'products')
        .map(([, p]) => p)
        .find((p) => Object.keys(p).length === 1);
      expect(compareOnly).toEqual({ compare_at_price: null });
    });

    it('clears the discount when the admin turns it off (null overrides a previous value)', async () => {
      const result = await saveAdminProduct(
        {
          id: PRODUCT_UUID,
          name: 'Synthetic Tee',
          slug: 'synthetic-tee',
          price: 990,
          compare_at_price: null,
        },
        [],
        []
      );
      expect(result.data?.compare_at_price).toBeNull();
      expect(result.data?.price).toBe(990);
    });
  });
});
