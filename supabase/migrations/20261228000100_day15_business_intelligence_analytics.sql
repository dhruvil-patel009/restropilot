-- Migration: Day 15 Advanced Business Intelligence, Reports & Analytics Studio
-- Incremental, non-destructive migration reusing existing operational tables.

-- 1. Enums for Day 15 BI & Expense Management
DO $$ BEGIN
  CREATE TYPE public.expense_type AS ENUM ('OPERATING', 'CAPITAL', 'INVENTORY_ADJUSTMENT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.expense_approval_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CORRECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.export_format AS ENUM ('CSV', 'XLSX', 'PDF');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.export_job_status AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.insight_severity AS ENUM ('INFO', 'POSITIVE', 'WARNING', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.insight_status AS ENUM ('ACTIVE', 'ACKNOWLEDGED', 'DISMISSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.inventory_valuation_method AS ENUM ('WEIGHTED_AVERAGE', 'FIFO', 'FEFO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Expense Categories
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  expense_type public.expense_type NOT NULL DEFAULT 'OPERATING',
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, slug)
);

ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_expense_categories_updated_at ON public.expense_categories;
CREATE TRIGGER trg_expense_categories_updated_at
  BEFORE UPDATE ON public.expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Extend existing public.expenses table
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS category_id UUID,
  ADD COLUMN IF NOT EXISTS expense_type public.expense_type NOT NULL DEFAULT 'OPERATING',
  ADD COLUMN IF NOT EXISTS payment_method public.payment_method NOT NULL DEFAULT 'CASH',
  ADD COLUMN IF NOT EXISTS vendor_reference TEXT,
  ADD COLUMN IF NOT EXISTS approval_status public.expense_approval_status NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS correction_of_id UUID REFERENCES public.expenses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dedupe_hash TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_expenses_restaurant_dedupe_hash
  ON public.expenses (restaurant_id, dedupe_hash)
  WHERE dedupe_hash IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_expenses_restaurant_incurred
  ON public.expenses (restaurant_id, incurred_at DESC)
  WHERE deleted_at IS NULL;

-- 4. Expense Attachments
CREATE TABLE IF NOT EXISTS public.expense_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  expense_id UUID NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL CHECK (char_length(trim(storage_path)) >= 3),
  file_name TEXT NOT NULL CHECK (char_length(trim(file_name)) >= 1),
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.expense_attachments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_expense_attachments_expense
  ON public.expense_attachments (restaurant_id, expense_id);

-- 5. Menu Item Recipes
CREATE TABLE IF NOT EXISTS public.menu_item_recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL,
  variant_id UUID,
  inventory_item_id UUID NOT NULL,
  quantity_required NUMERIC(12, 4) NOT NULL CHECK (quantity_required > 0),
  unit TEXT NOT NULL CHECK (char_length(trim(unit)) >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES public.menu_items(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, variant_id)
    REFERENCES public.menu_item_variants(restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES public.inventory_items(restaurant_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.menu_item_recipes ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_menu_item_recipes_updated_at ON public.menu_item_recipes;
CREATE TRIGGER trg_menu_item_recipes_updated_at
  BEFORE UPDATE ON public.menu_item_recipes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_menu_item_recipes_item
  ON public.menu_item_recipes (restaurant_id, menu_item_id, variant_id);

-- 6. Indexes on existing Day 14 Credit Notes, Refunds, and Cash Register Sessions
CREATE INDEX IF NOT EXISTS idx_credit_notes_restaurant_issued
  ON public.credit_notes (restaurant_id, issued_at DESC);

CREATE INDEX IF NOT EXISTS idx_refunds_restaurant_created
  ON public.refunds (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cash_register_sessions_restaurant_opened
  ON public.cash_register_sessions (restaurant_id, opened_at DESC);

-- 8. Analytics Settings
CREATE TABLE IF NOT EXISTS public.analytics_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  business_day_cutoff_hour SMALLINT NOT NULL DEFAULT 0 CHECK (business_day_cutoff_hour BETWEEN 0 AND 6),
  inventory_valuation_method public.inventory_valuation_method NOT NULL DEFAULT 'WEIGHTED_AVERAGE',
  menu_eng_popularity_threshold_pct NUMERIC(5, 2) NOT NULL DEFAULT 70.00 CHECK (menu_eng_popularity_threshold_pct BETWEEN 10 AND 100),
  menu_eng_margin_threshold_pct NUMERIC(5, 2) NOT NULL DEFAULT 50.00 CHECK (menu_eng_margin_threshold_pct BETWEEN 10 AND 100),
  kds_delay_threshold_minutes INTEGER NOT NULL DEFAULT 20 CHECK (kds_delay_threshold_minutes BETWEEN 1 AND 180),
  insight_sales_spike_pct NUMERIC(5, 2) NOT NULL DEFAULT 20.00,
  insight_sales_drop_pct NUMERIC(5, 2) NOT NULL DEFAULT 15.00,
  insight_food_cost_warn_pct NUMERIC(5, 2) NOT NULL DEFAULT 35.00,
  insight_wastage_warn_pct NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
  insight_expense_spike_pct NUMERIC(5, 2) NOT NULL DEFAULT 25.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.analytics_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_analytics_settings_updated_at ON public.analytics_settings;
CREATE TRIGGER trg_analytics_settings_updated_at
  BEFORE UPDATE ON public.analytics_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Dashboard Preferences
CREATE TABLE IF NOT EXISTS public.dashboard_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  preferred_date_range TEXT NOT NULL DEFAULT '7d',
  preferred_chart_type TEXT NOT NULL DEFAULT 'area',
  widget_layout JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (restaurant_id, user_id)
);

ALTER TABLE public.dashboard_preferences ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_dashboard_preferences_updated_at ON public.dashboard_preferences;
CREATE TRIGGER trg_dashboard_preferences_updated_at
  BEFORE UPDATE ON public.dashboard_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. Saved Reports
CREATE TABLE IF NOT EXISTS public.saved_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('SALES', 'ORDERS', 'PAYMENTS', 'EXPENSES', 'MENU', 'INVENTORY', 'KITCHEN', 'STAFF', 'GST')),
  definition JSONB NOT NULL,
  is_shared BOOLEAN NOT NULL DEFAULT false,
  is_template BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.saved_reports ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_saved_reports_updated_at ON public.saved_reports;
CREATE TRIGGER trg_saved_reports_updated_at
  BEFORE UPDATE ON public.saved_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_saved_reports_restaurant
  ON public.saved_reports (restaurant_id, updated_at DESC);

-- 11. Report Export Jobs
CREATE TABLE IF NOT EXISTS public.report_export_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  report_name TEXT NOT NULL CHECK (char_length(trim(report_name)) >= 1),
  export_format public.export_format NOT NULL,
  status public.export_job_status NOT NULL DEFAULT 'QUEUED',
  filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  row_count INTEGER NOT NULL DEFAULT 0 CHECK (row_count >= 0),
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  storage_path TEXT,
  expires_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.report_export_jobs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_report_export_jobs_restaurant_created
  ON public.report_export_jobs (restaurant_id, created_at DESC);

-- 12. Business Insights
CREATE TABLE IF NOT EXISTS public.business_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  rule_key TEXT NOT NULL,
  category TEXT NOT NULL,
  severity public.insight_severity NOT NULL DEFAULT 'INFO',
  title TEXT NOT NULL,
  explanation TEXT NOT NULL,
  supporting_metric_label TEXT NOT NULL,
  supporting_metric_value TEXT NOT NULL,
  comparison_period TEXT,
  recommended_action TEXT NOT NULL,
  target_route TEXT NOT NULL,
  dedupe_key TEXT NOT NULL,
  status public.insight_status NOT NULL DEFAULT 'ACTIVE',
  acknowledged_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  expires_at TIMESTAMPTZ,
  UNIQUE (restaurant_id, dedupe_key)
);

ALTER TABLE public.business_insights ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_business_insights_restaurant_status
  ON public.business_insights (restaurant_id, status, generated_at DESC);

-- 13. Analytics Performance Indexes
CREATE INDEX IF NOT EXISTS idx_orders_restaurant_created
  ON public.orders (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_restaurant_status_created
  ON public.orders (restaurant_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_invoices_restaurant_issued
  ON public.invoices (restaurant_id, issued_at DESC)
  WHERE status <> 'VOID';

CREATE INDEX IF NOT EXISTS idx_payments_restaurant_status_verified
  ON public.payments (restaurant_id, status, verified_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_restaurant_type_created
  ON public.stock_movements (restaurant_id, movement_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_table_sessions_restaurant_opened
  ON public.table_sessions (restaurant_id, opened_at DESC);

-- 14. RLS Policies
DROP POLICY IF EXISTS expense_categories_select_scoped ON public.expense_categories;
CREATE POLICY expense_categories_select_scoped
  ON public.expense_categories FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'expense.manage') OR public.has_permission(restaurant_id, 'report.read'));

DROP POLICY IF EXISTS expense_categories_write_scoped ON public.expense_categories;
CREATE POLICY expense_categories_write_scoped
  ON public.expense_categories FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'expense.manage'))
  WITH CHECK (public.has_permission(restaurant_id, 'expense.manage'));

DROP POLICY IF EXISTS expenses_write_scoped ON public.expenses;
CREATE POLICY expenses_write_scoped
  ON public.expenses FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'expense.manage'))
  WITH CHECK (public.has_permission(restaurant_id, 'expense.manage'));

DROP POLICY IF EXISTS expense_attachments_select_scoped ON public.expense_attachments;
CREATE POLICY expense_attachments_select_scoped
  ON public.expense_attachments FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'expense.manage') OR public.has_permission(restaurant_id, 'report.read'));

DROP POLICY IF EXISTS expense_attachments_write_scoped ON public.expense_attachments;
CREATE POLICY expense_attachments_write_scoped
  ON public.expense_attachments FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'expense.manage'))
  WITH CHECK (public.has_permission(restaurant_id, 'expense.manage'));

DROP POLICY IF EXISTS menu_item_recipes_select_scoped ON public.menu_item_recipes;
CREATE POLICY menu_item_recipes_select_scoped
  ON public.menu_item_recipes FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'menu.read') OR public.has_permission(restaurant_id, 'report.read'));

-- Existing Day 14 credit_notes, refunds, and cash_register_sessions already have RLS policies.

DROP POLICY IF EXISTS analytics_settings_select_scoped ON public.analytics_settings;
CREATE POLICY analytics_settings_select_scoped
  ON public.analytics_settings FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'report.read'));

DROP POLICY IF EXISTS analytics_settings_write_scoped ON public.analytics_settings;
CREATE POLICY analytics_settings_write_scoped
  ON public.analytics_settings FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'restaurant.update'))
  WITH CHECK (public.has_permission(restaurant_id, 'restaurant.update'));

DROP POLICY IF EXISTS dashboard_preferences_own ON public.dashboard_preferences;
CREATE POLICY dashboard_preferences_own
  ON public.dashboard_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.is_restaurant_member(restaurant_id))
  WITH CHECK (auth.uid() = user_id AND public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS saved_reports_select_scoped ON public.saved_reports;
CREATE POLICY saved_reports_select_scoped
  ON public.saved_reports FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'report.read')
    AND (created_by = auth.uid() OR is_shared = true OR is_template = true)
  );

DROP POLICY IF EXISTS saved_reports_write_scoped ON public.saved_reports;
CREATE POLICY saved_reports_write_scoped
  ON public.saved_reports FOR ALL TO authenticated
  USING (public.has_permission(restaurant_id, 'report.read') AND created_by = auth.uid())
  WITH CHECK (public.has_permission(restaurant_id, 'report.read') AND created_by = auth.uid());

DROP POLICY IF EXISTS report_export_jobs_select_scoped ON public.report_export_jobs;
CREATE POLICY report_export_jobs_select_scoped
  ON public.report_export_jobs FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'report.read'));

DROP POLICY IF EXISTS report_export_jobs_insert_scoped ON public.report_export_jobs;
CREATE POLICY report_export_jobs_insert_scoped
  ON public.report_export_jobs FOR INSERT TO authenticated
  WITH CHECK (public.has_permission(restaurant_id, 'report.read') AND requested_by = auth.uid());

DROP POLICY IF EXISTS business_insights_select_scoped ON public.business_insights;
CREATE POLICY business_insights_select_scoped
  ON public.business_insights FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'report.read'));

DROP POLICY IF EXISTS business_insights_update_scoped ON public.business_insights;
CREATE POLICY business_insights_update_scoped
  ON public.business_insights FOR UPDATE TO authenticated
  USING (public.has_permission(restaurant_id, 'report.read'))
  WITH CHECK (public.has_permission(restaurant_id, 'report.read'));

-- 15. Secure Aggregate RPCs
CREATE OR REPLACE FUNCTION public.get_restaurant_analytics_summary(
  p_restaurant_id UUID,
  p_start_at TIMESTAMPTZ,
  p_end_at TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_gross_sales_paise BIGINT := 0;
  v_discounts_paise BIGINT := 0;
  v_net_sales_excl_tax_paise BIGINT := 0;
  v_tax_collected_paise BIGINT := 0;
  v_invoice_total_paise BIGINT := 0;
  v_confirmed_cash_paise BIGINT := 0;
  v_confirmed_upi_paise BIGINT := 0;
  v_confirmed_card_paise BIGINT := 0;
  v_unverified_payment_paise BIGINT := 0;
  v_refunds_paise BIGINT := 0;
  v_credit_notes_paise BIGINT := 0;
  v_total_orders INTEGER := 0;
  v_completed_orders INTEGER := 0;
  v_cancelled_orders INTEGER := 0;
  v_qr_orders INTEGER := 0;
  v_waiter_orders INTEGER := 0;
  v_active_tables INTEGER := 0;
  v_operating_expenses_paise BIGINT := 0;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'report.read') THEN
    RAISE EXCEPTION 'Forbidden: report.read permission required for restaurant %', p_restaurant_id
      USING ERRCODE = '42501';
  END IF;

  SELECT
    COALESCE(SUM(subtotal_paise), 0)::BIGINT,
    COALESCE(SUM(discount_paise), 0)::BIGINT,
    COALESCE(SUM(GREATEST(0, subtotal_paise - discount_paise)), 0)::BIGINT,
    COALESCE(SUM(tax_paise), 0)::BIGINT,
    COALESCE(SUM(total_paise), 0)::BIGINT
  INTO
    v_gross_sales_paise,
    v_discounts_paise,
    v_net_sales_excl_tax_paise,
    v_tax_collected_paise,
    v_invoice_total_paise
  FROM public.invoices
  WHERE restaurant_id = p_restaurant_id
    AND status IN ('ISSUED', 'PAYMENT_PENDING', 'PAID')
    AND COALESCE(issued_at, created_at) >= p_start_at
    AND COALESCE(issued_at, created_at) < p_end_at;

  SELECT
    COALESCE(SUM(amount_paise) FILTER (WHERE status = 'VERIFIED' AND method = 'CASH'), 0)::BIGINT,
    COALESCE(SUM(amount_paise) FILTER (WHERE status = 'VERIFIED' AND method = 'UPI'), 0)::BIGINT,
    COALESCE(SUM(amount_paise) FILTER (WHERE status = 'VERIFIED' AND method = 'CARD'), 0)::BIGINT,
    COALESCE(SUM(amount_paise) FILTER (WHERE status = 'PENDING'), 0)::BIGINT
  INTO
    v_confirmed_cash_paise,
    v_confirmed_upi_paise,
    v_confirmed_card_paise,
    v_unverified_payment_paise
  FROM public.payments
  WHERE restaurant_id = p_restaurant_id
    AND COALESCE(verified_at, created_at) >= p_start_at
    AND COALESCE(verified_at, created_at) < p_end_at;

  SELECT COALESCE(SUM(amount_paise), 0)::BIGINT
  INTO v_refunds_paise
  FROM public.refunds
  WHERE restaurant_id = p_restaurant_id
    AND COALESCE(confirmed_at, created_at) >= p_start_at
    AND COALESCE(confirmed_at, created_at) < p_end_at;

  SELECT COALESCE(SUM(total_paise), 0)::BIGINT
  INTO v_credit_notes_paise
  FROM public.credit_notes
  WHERE restaurant_id = p_restaurant_id
    AND issued_at >= p_start_at
    AND issued_at < p_end_at;

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE status = 'SERVED')::INTEGER,
    COUNT(*) FILTER (WHERE status = 'CANCELLED')::INTEGER,
    COUNT(*) FILTER (WHERE source = 'CUSTOMER_QR')::INTEGER,
    COUNT(*) FILTER (WHERE source = 'WAITER_MANUAL')::INTEGER
  INTO
    v_total_orders,
    v_completed_orders,
    v_cancelled_orders,
    v_qr_orders,
    v_waiter_orders
  FROM public.orders
  WHERE restaurant_id = p_restaurant_id
    AND created_at >= p_start_at
    AND created_at < p_end_at;

  SELECT COUNT(*)::INTEGER
  INTO v_active_tables
  FROM public.table_sessions
  WHERE restaurant_id = p_restaurant_id
    AND status IN ('ACTIVE', 'BILL_REQUESTED', 'BILLING_LOCKED', 'PAYMENT_PENDING');

  SELECT COALESCE(SUM(amount_paise), 0)::BIGINT
  INTO v_operating_expenses_paise
  FROM public.expenses
  WHERE restaurant_id = p_restaurant_id
    AND deleted_at IS NULL
    AND approval_status = 'APPROVED'
    AND expense_type = 'OPERATING'
    AND incurred_at >= p_start_at
    AND incurred_at < p_end_at;

  RETURN jsonb_build_object(
    'grossSalesPaise', v_gross_sales_paise,
    'discountsPaise', v_discounts_paise,
    'netSalesExclTaxPaise', v_net_sales_excl_tax_paise,
    'taxCollectedPaise', v_tax_collected_paise,
    'invoiceTotalPaise', v_invoice_total_paise,
    'confirmedCashPaise', v_confirmed_cash_paise,
    'confirmedUpiPaise', v_confirmed_upi_paise,
    'confirmedCardPaise', v_confirmed_card_paise,
    'confirmedCollectionsPaise', v_confirmed_cash_paise + v_confirmed_upi_paise + v_confirmed_card_paise,
    'unverifiedPaymentPaise', v_unverified_payment_paise,
    'refundsPaise', v_refunds_paise,
    'creditNotesPaise', v_credit_notes_paise,
    'totalOrders', v_total_orders,
    'completedOrders', v_completed_orders,
    'cancelledOrders', v_cancelled_orders,
    'qrOrders', v_qr_orders,
    'waiterOrders', v_waiter_orders,
    'activeTables', v_active_tables,
    'operatingExpensesPaise', v_operating_expenses_paise
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_restaurant_analytics_summary(UUID, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_restaurant_analytics_summary(UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;

-- 16. Super Admin Platform Analytics RPC
CREATE OR REPLACE FUNCTION public.get_super_admin_platform_analytics()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_total_restaurants INTEGER := 0;
  v_active_restaurants INTEGER := 0;
  v_pending_restaurants INTEGER := 0;
  v_suspended_restaurants INTEGER := 0;
  v_active_subscriptions INTEGER := 0;
  v_trial_subscriptions INTEGER := 0;
  v_expiring_7d INTEGER := 0;
  v_expiring_30d INTEGER := 0;
  v_estimated_mrr_paise BIGINT := 0;
  v_plan_distribution JSONB := '[]'::jsonb;
  v_onboarding_trend JSONB := '[]'::jsonb;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Forbidden: platform admin access required'
      USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE status = 'ACTIVE')::INTEGER,
    COUNT(*) FILTER (WHERE status = 'PENDING')::INTEGER,
    COUNT(*) FILTER (WHERE status = 'SUSPENDED')::INTEGER
  INTO
    v_total_restaurants,
    v_active_restaurants,
    v_pending_restaurants,
    v_suspended_restaurants
  FROM public.restaurants
  WHERE deleted_at IS NULL;

  SELECT
    COUNT(*) FILTER (WHERE status = 'ACTIVE')::INTEGER,
    COUNT(*) FILTER (WHERE status IN ('TRIAL', 'TRIALING'))::INTEGER,
    COUNT(*) FILTER (WHERE status IN ('ACTIVE', 'TRIAL', 'TRIALING') AND current_period_end BETWEEN timezone('utc', now()) AND timezone('utc', now()) + INTERVAL '7 days')::INTEGER,
    COUNT(*) FILTER (WHERE status IN ('ACTIVE', 'TRIAL', 'TRIALING') AND current_period_end BETWEEN timezone('utc', now()) AND timezone('utc', now()) + INTERVAL '30 days')::INTEGER
  INTO
    v_active_subscriptions,
    v_trial_subscriptions,
    v_expiring_7d,
    v_expiring_30d
  FROM public.subscriptions;

  SELECT COALESCE(SUM(
    CASE
      WHEN sp.billing_interval = 'ANNUAL' THEN (sp.price_paise / 12)
      WHEN sp.billing_interval = 'MONTHLY' THEN sp.price_paise
      ELSE 0
    END
  ), 0)::BIGINT
  INTO v_estimated_mrr_paise
  FROM public.subscriptions s
  JOIN public.subscription_plans sp ON sp.plan_code = s.plan_code
  WHERE s.status = 'ACTIVE';

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_plan_distribution
  FROM (
    SELECT plan_code AS "planCode", COUNT(*)::INTEGER AS "count"
    FROM public.subscriptions
    WHERE status IN ('ACTIVE', 'TRIAL', 'TRIALING')
    GROUP BY plan_code
    ORDER BY COUNT(*) DESC
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_onboarding_trend
  FROM (
    SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS "month", COUNT(*)::INTEGER AS "count"
    FROM public.restaurants
    WHERE deleted_at IS NULL
    GROUP BY date_trunc('month', created_at)
    ORDER BY date_trunc('month', created_at) ASC
    LIMIT 12
  ) t;

  RETURN jsonb_build_object(
    'totalRestaurants', v_total_restaurants,
    'activeRestaurants', v_active_restaurants,
    'pendingRestaurants', v_pending_restaurants,
    'suspendedRestaurants', v_suspended_restaurants,
    'activeSubscriptions', v_active_subscriptions,
    'trialSubscriptions', v_trial_subscriptions,
    'expiring7d', v_expiring_7d,
    'expiring30d', v_expiring_30d,
    'estimatedMrrPaise', v_estimated_mrr_paise,
    'planDistribution', v_plan_distribution,
    'onboardingTrend', v_onboarding_trend
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_super_admin_platform_analytics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_super_admin_platform_analytics() TO authenticated;

-- 17. Secure Expense Upsert RPC
CREATE OR REPLACE FUNCTION public.upsert_restaurant_expense(
  p_restaurant_id UUID,
  p_expense_id UUID DEFAULT NULL,
  p_title TEXT DEFAULT NULL,
  p_category TEXT DEFAULT 'Other operating expenses',
  p_category_id UUID DEFAULT NULL,
  p_expense_type public.expense_type DEFAULT 'OPERATING',
  p_amount_paise BIGINT DEFAULT 0,
  p_incurred_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  p_payment_method public.payment_method DEFAULT 'CASH',
  p_vendor_reference TEXT DEFAULT NULL,
  p_description TEXT DEFAULT '',
  p_notes TEXT DEFAULT NULL,
  p_dedupe_hash TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'expense.manage') THEN
    RAISE EXCEPTION 'Forbidden: expense.manage permission required'
      USING ERRCODE = '42501';
  END IF;

  IF p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Expense amount must be greater than zero'
      USING ERRCODE = '22023';
  END IF;

  IF p_expense_id IS NULL THEN
    INSERT INTO public.expenses (
      restaurant_id, title, category, category_id, expense_type,
      amount_paise, incurred_at, payment_method, vendor_reference,
      description, notes, dedupe_hash, recorded_by, approval_status
    )
    VALUES (
      p_restaurant_id,
      COALESCE(NULLIF(trim(p_title), ''), trim(p_category)),
      trim(p_category),
      p_category_id,
      p_expense_type,
      p_amount_paise,
      p_incurred_at,
      p_payment_method,
      NULLIF(trim(COALESCE(p_vendor_reference, '')), ''),
      COALESCE(NULLIF(trim(p_description), ''), COALESCE(NULLIF(trim(p_title), ''), trim(p_category))),
      p_notes,
      p_dedupe_hash,
      auth.uid(),
      'APPROVED'
    )
    RETURNING id INTO v_id;

    PERFORM public.record_audit_log(
      p_restaurant_id, auth.uid(), 'EXPENSE_CREATED', 'expense', v_id, NULL,
      jsonb_build_object('amount_paise', p_amount_paise, 'category', p_category, 'expense_type', p_expense_type)
    );
  ELSE
    UPDATE public.expenses
    SET
      title = COALESCE(NULLIF(trim(p_title), ''), title),
      category = trim(p_category),
      category_id = p_category_id,
      expense_type = p_expense_type,
      amount_paise = p_amount_paise,
      incurred_at = p_incurred_at,
      payment_method = p_payment_method,
      vendor_reference = NULLIF(trim(COALESCE(p_vendor_reference, '')), ''),
      description = COALESCE(NULLIF(trim(p_description), ''), description),
      notes = p_notes
    WHERE id = p_expense_id
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Expense record not found in restaurant scope'
        USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.record_audit_log(
      p_restaurant_id, auth.uid(), 'EXPENSE_UPDATED', 'expense', v_id, NULL,
      jsonb_build_object('amount_paise', p_amount_paise, 'category', p_category)
    );
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_restaurant_expense(UUID, UUID, TEXT, TEXT, UUID, public.expense_type, BIGINT, TIMESTAMPTZ, public.payment_method, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_restaurant_expense(UUID, UUID, TEXT, TEXT, UUID, public.expense_type, BIGINT, TIMESTAMPTZ, public.payment_method, TEXT, TEXT, TEXT, TEXT) TO authenticated;
