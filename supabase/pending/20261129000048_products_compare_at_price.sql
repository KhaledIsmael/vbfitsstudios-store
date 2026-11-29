-- ==============================================================================
-- VB FITS STUDIOS — Product sale ("compare-at") price column
-- File: supabase/pending/20261129000048_products_compare_at_price.sql
-- Status: PENDING / OPTIONAL — NOT APPLIED. Run manually in the Supabase SQL Editor
--         only after you have reviewed it.
--
-- What it does:
--   Adds a nullable `compare_at_price` column to public.products. When it is set and
--   greater than `price`, the storefront shows it struck-through next to the current
--   (discounted) price.
--
-- Why it is optional:
--   The feature already works WITHOUT this migration: the admin dashboard also stores the
--   value in the existing catalog override (store_settings.catalog_products_override),
--   which the storefront merges on every read. The column simply makes the value a
--   first-class database field (visible in the Table Editor and to future queries).
--
-- Safety:
--   - Purely additive, nullable, no default, no data rewrite, no RLS change.
--   - `price` remains the amount charged at checkout. compare_at_price is display-only.
--   - No CHECK constraint on purpose, so editing `price` can never fail on a stale
--     compare_at_price; the app ignores any value that is not strictly greater than price.
-- ==============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS compare_at_price numeric(10, 2);

COMMENT ON COLUMN public.products.compare_at_price IS
  'Optional original price shown struck-through on the storefront. Display only; must be > price to be shown.';

-- Rollback:
--   ALTER TABLE public.products DROP COLUMN IF EXISTS compare_at_price;
