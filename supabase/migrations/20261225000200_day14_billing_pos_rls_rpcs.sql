-- Migration 0032: Day 14 Billing, GST Calculation Engine, Smart POS, Direct UPI QR,
-- Cash Registers, Split Billing, Refunds, Credit Notes & Public Scoped Receipts (RBAC, RLS & RPCs)

ALTER TABLE public.payment_attempts
  ALTER COLUMN status SET DEFAULT 'AWAITING_VERIFICATION'::public.payment_status;

-- Prevent duplicate UTR / terminal reference recording for settled payments within a restaurant
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_verified_ref
  ON public.payments (restaurant_id, method, upper(trim(reference_number)))
  WHERE reference_number IS NOT NULL
    AND char_length(trim(reference_number)) >= 4
    AND status IN ('VERIFIED', 'CONFIRMED', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- 1. Granular Day 14 RBAC Permissions & Role Grants
INSERT INTO public.role_permissions (role, permission)
VALUES
  -- RESTAURANT_ADMIN: full billing, GST, UPI settings, discounts, refunds, voids, registers & reports
  ('RESTAURANT_ADMIN', 'billing.discount.apply'),
  ('RESTAURANT_ADMIN', 'billing.discount.approve'),
  ('RESTAURANT_ADMIN', 'billing.invoice.void'),
  ('RESTAURANT_ADMIN', 'billing.refund.create'),
  ('RESTAURANT_ADMIN', 'billing.refund.approve'),
  ('RESTAURANT_ADMIN', 'billing.register.manage'),
  ('RESTAURANT_ADMIN', 'billing.reports.read'),
  ('RESTAURANT_ADMIN', 'billing.settings.manage'),
  ('RESTAURANT_ADMIN', 'customer.read'),
  ('RESTAURANT_ADMIN', 'customer.manage'),
  -- MANAGER: billing operations, approvals, voids, refunds, register reviews, customers (never payment destination override)
  ('MANAGER', 'billing.discount.apply'),
  ('MANAGER', 'billing.discount.approve'),
  ('MANAGER', 'billing.invoice.void'),
  ('MANAGER', 'billing.refund.create'),
  ('MANAGER', 'billing.refund.approve'),
  ('MANAGER', 'billing.register.manage'),
  ('MANAGER', 'billing.reports.read'),
  ('MANAGER', 'customer.read'),
  ('MANAGER', 'customer.manage'),
  -- CASHIER: Smart POS (menu.read + order.create), invoicing, UPI verification, register drawer, capped discounts, refund requests
  ('CASHIER', 'menu.read'),
  ('CASHIER', 'order.create'),
  ('CASHIER', 'billing.discount.apply'),
  ('CASHIER', 'billing.refund.create'),
  ('CASHIER', 'billing.register.manage'),
  ('CASHIER', 'billing.reports.read'),
  ('CASHIER', 'customer.read'),
  ('CASHIER', 'customer.manage')
ON CONFLICT (role, permission) DO NOTHING;

-- 2. Strict Tenant-Scoped RLS Policies across all Day 14 Financial & Customer Tables
-- Note: invoice_counters has ZERO client policies (accessible strictly inside SECURITY DEFINER RPCs).

DROP POLICY IF EXISTS customers_select_scoped ON public.customers;
CREATE POLICY customers_select_scoped
  ON public.customers FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      public.has_permission(restaurant_id, 'customer.read')
      OR public.has_permission(restaurant_id, 'invoice.read')
    )
  );

DROP POLICY IF EXISTS invoice_tax_details_select_scoped ON public.invoice_tax_details;
CREATE POLICY invoice_tax_details_select_scoped
  ON public.invoice_tax_details FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS invoice_discounts_select_scoped ON public.invoice_discounts;
CREATE POLICY invoice_discounts_select_scoped
  ON public.invoice_discounts FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS invoice_splits_select_scoped ON public.invoice_splits;
CREATE POLICY invoice_splits_select_scoped
  ON public.invoice_splits FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS payment_attempts_select_scoped ON public.payment_attempts;
CREATE POLICY payment_attempts_select_scoped
  ON public.payment_attempts FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS refunds_select_scoped ON public.refunds;
CREATE POLICY refunds_select_scoped
  ON public.refunds FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS credit_notes_select_scoped ON public.credit_notes;
CREATE POLICY credit_notes_select_scoped
  ON public.credit_notes FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS credit_note_items_select_scoped ON public.credit_note_items;
CREATE POLICY credit_note_items_select_scoped
  ON public.credit_note_items FOR SELECT TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS cash_registers_select_scoped ON public.cash_registers;
CREATE POLICY cash_registers_select_scoped
  ON public.cash_registers FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      public.has_permission(restaurant_id, 'billing.register.manage')
      OR public.has_permission(restaurant_id, 'invoice.read')
    )
  );

DROP POLICY IF EXISTS cash_register_sessions_select_scoped ON public.cash_register_sessions;
CREATE POLICY cash_register_sessions_select_scoped
  ON public.cash_register_sessions FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'billing.register.manage')
    OR public.has_permission(restaurant_id, 'invoice.read')
  );

DROP POLICY IF EXISTS cash_movements_select_scoped ON public.cash_movements;
CREATE POLICY cash_movements_select_scoped
  ON public.cash_movements FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'billing.register.manage')
    OR public.has_permission(restaurant_id, 'invoice.read')
  );

DROP POLICY IF EXISTS billing_settings_select_scoped ON public.billing_settings;
CREATE POLICY billing_settings_select_scoped
  ON public.billing_settings FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'invoice.read')
    OR public.has_permission(restaurant_id, 'billing.settings.manage')
  );

DROP POLICY IF EXISTS receipt_templates_select_scoped ON public.receipt_templates;
CREATE POLICY receipt_templates_select_scoped
  ON public.receipt_templates FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'invoice.read')
    OR public.has_permission(restaurant_id, 'billing.settings.manage')
  );

DROP POLICY IF EXISTS billing_audit_logs_select_scoped ON public.billing_audit_logs;
CREATE POLICY billing_audit_logs_select_scoped
  ON public.billing_audit_logs FOR SELECT TO authenticated
  USING (
    public.has_permission(restaurant_id, 'invoice.read')
    OR public.has_permission(restaurant_id, 'audit.read')
  );

-- 3. Realtime Publication Enrollment for Billing, Payments, Registers & Splits
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.invoices; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.invoice_splits; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.payments; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_attempts; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.refunds; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.credit_notes; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.cash_register_sessions; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.cash_movements; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.billing_settings; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_payment_settings; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4. Immutability Guards on Finalized Invoices & Line Items
CREATE OR REPLACE FUNCTION public.day14_protect_finalized_invoice()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status::text <> 'DRAFT' THEN
      RAISE EXCEPTION 'Finalized or historical invoices cannot be deleted. Use VOID or Credit Note.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status::text <> 'DRAFT' THEN
    IF current_setting('app.billing_rpc', true) IS DISTINCT FROM '1' THEN
      RAISE EXCEPTION 'Direct mutation of finalized invoices is forbidden. Use trusted billing RPCs.'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.invoice_number IS DISTINCT FROM OLD.invoice_number
       OR NEW.financial_year_code IS DISTINCT FROM OLD.financial_year_code
       OR NEW.subtotal_paise IS DISTINCT FROM OLD.subtotal_paise
       OR NEW.tax_paise IS DISTINCT FROM OLD.tax_paise
       OR NEW.discount_paise IS DISTINCT FROM OLD.discount_paise
       OR NEW.total_paise IS DISTINCT FROM OLD.total_paise
       OR NEW.taxable_subtotal_paise IS DISTINCT FROM OLD.taxable_subtotal_paise
       OR NEW.cgst_total_paise IS DISTINCT FROM OLD.cgst_total_paise
       OR NEW.sgst_total_paise IS DISTINCT FROM OLD.sgst_total_paise
       OR NEW.igst_total_paise IS DISTINCT FROM OLD.igst_total_paise
       OR NEW.round_off_paise IS DISTINCT FROM OLD.round_off_paise
       OR NEW.issued_at IS DISTINCT FROM OLD.issued_at
       OR NEW.gst_enabled_snapshot IS DISTINCT FROM OLD.gst_enabled_snapshot
       OR NEW.supplier_gstin_snapshot IS DISTINCT FROM OLD.supplier_gstin_snapshot THEN
      RAISE EXCEPTION 'Finalized invoice numbers, totals, and tax snapshots are immutable.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoices_protect_finalized ON public.invoices;
CREATE TRIGGER trg_invoices_protect_finalized
  BEFORE UPDATE OR DELETE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.day14_protect_finalized_invoice();

CREATE OR REPLACE FUNCTION public.day14_protect_finalized_invoice_child()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_inv_id UUID;
  v_status TEXT;
BEGIN
  v_inv_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
  SELECT status::text INTO v_status FROM public.invoices WHERE id = v_inv_id;
  IF v_status IS NOT NULL AND v_status <> 'DRAFT' THEN
    IF current_setting('app.billing_rpc', true) IS DISTINCT FROM '1' THEN
      RAISE EXCEPTION 'Line items, taxes, and discounts on finalized invoices are immutable'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_invoice_items_immutable ON public.invoice_items;
CREATE TRIGGER trg_invoice_items_immutable
  BEFORE UPDATE OR DELETE ON public.invoice_items
  FOR EACH ROW EXECUTE FUNCTION public.day14_protect_finalized_invoice_child();

DROP TRIGGER IF EXISTS trg_invoice_tax_details_immutable ON public.invoice_tax_details;
CREATE TRIGGER trg_invoice_tax_details_immutable
  BEFORE UPDATE OR DELETE ON public.invoice_tax_details
  FOR EACH ROW EXECUTE FUNCTION public.day14_protect_finalized_invoice_child();

DROP TRIGGER IF EXISTS trg_invoice_discounts_immutable ON public.invoice_discounts;
CREATE TRIGGER trg_invoice_discounts_immutable
  BEFORE UPDATE OR DELETE ON public.invoice_discounts
  FOR EACH ROW EXECUTE FUNCTION public.day14_protect_finalized_invoice_child();

-- 5. Authoritative Integer-Minor-Unit Calculation Helpers (Zero Floating-Point Drift)
CREATE OR REPLACE FUNCTION public.day14_build_upi_uri(
  p_upi_id TEXT,
  p_payee_name TEXT,
  p_amount_paise BIGINT,
  p_tr TEXT,
  p_tn TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_amt TEXT;
  v_uri TEXT;
  v_encode_pa TEXT;
  v_encode_pn TEXT;
  v_encode_tr TEXT;
  v_encode_tn TEXT;
BEGIN
  IF p_upi_id IS NULL OR char_length(trim(p_upi_id)) < 3 OR p_amount_paise <= 0 THEN
    RETURN NULL;
  END IF;

  v_amt := to_char((p_amount_paise::numeric / 100.0), 'FM9999999990.00');
  v_encode_pa := replace(replace(replace(trim(p_upi_id), '%', '%25'), '@', '%40'), ' ', '%20');
  v_encode_pn := replace(replace(replace(trim(COALESCE(p_payee_name, 'Restaurant')), '%', '%25'), '&', '%26'), ' ', '+');
  v_encode_tr := replace(replace(replace(trim(COALESCE(p_tr, 'RP')), '%', '%25'), '/', '%2F'), ' ', '+');
  v_uri := 'upi://pay?pa=' || v_encode_pa || '&pn=' || v_encode_pn || '&am=' || v_amt || '&cu=INR&tr=' || v_encode_tr;

  IF p_tn IS NOT NULL AND char_length(trim(p_tn)) > 0 THEN
    v_encode_tn := replace(replace(replace(trim(p_tn), '%', '%25'), '&', '%26'), ' ', '+');
    v_uri := v_uri || '&tn=' || v_encode_tn;
  END IF;

  RETURN v_uri;
END;
$$;

CREATE OR REPLACE FUNCTION public.day14_calc_gst_line(
  p_gross_line_paise BIGINT,
  p_total_discount_paise BIGINT,
  p_rate_bps INTEGER,
  p_gst_enabled BOOLEAN,
  p_tax_inclusive BOOLEAN,
  p_supply_type public.tax_supply_type,
  p_tax_exempt BOOLEAN DEFAULT false
)
RETURNS TABLE (
  taxable_value_paise BIGINT,
  cgst_paise BIGINT,
  sgst_paise BIGINT,
  igst_paise BIGINT,
  total_tax_paise BIGINT,
  net_line_total_paise BIGINT
)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_net_gross BIGINT := GREATEST(0, p_gross_line_paise - LEAST(p_gross_line_paise, GREATEST(0, p_total_discount_paise)));
  v_taxable BIGINT := 0;
  v_total_tax BIGINT := 0;
  v_cgst BIGINT := 0;
  v_sgst BIGINT := 0;
  v_igst BIGINT := 0;
BEGIN
  IF NOT COALESCE(p_gst_enabled, false)
     OR COALESCE(p_tax_exempt, false)
     OR COALESCE(p_rate_bps, 0) <= 0
     OR p_supply_type IN ('EXEMPT', 'UNREGISTERED') THEN
    v_taxable := v_net_gross;
    v_total_tax := 0;
  ELSIF COALESCE(p_tax_inclusive, false) THEN
    v_taxable := round((v_net_gross::numeric * 10000::numeric) / (10000 + p_rate_bps)::numeric)::bigint;
    v_total_tax := GREATEST(0, v_net_gross - v_taxable);
  ELSE
    v_taxable := v_net_gross;
    v_total_tax := round((v_taxable::numeric * p_rate_bps::numeric) / 10000::numeric)::bigint;
  END IF;

  IF p_supply_type = 'INTER_STATE' THEN
    v_igst := v_total_tax;
  ELSE
    v_cgst := (v_total_tax / 2)::bigint;
    v_sgst := v_total_tax - v_cgst;
  END IF;

  taxable_value_paise := v_taxable;
  cgst_paise := v_cgst;
  sgst_paise := v_sgst;
  igst_paise := v_igst;
  total_tax_paise := v_total_tax;
  net_line_total_paise := v_taxable + v_total_tax;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.day14_compute_round_off(
  p_raw_total_paise BIGINT,
  p_mode TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_raw_total_paise <= 0 OR COALESCE(p_mode, 'NONE') = 'NONE' THEN
    RETURN 0;
  ELSIF p_mode = 'ROUND_DOWN_RUPEE' THEN
    RETURN (floor(p_raw_total_paise::numeric / 100.0) * 100)::bigint - p_raw_total_paise;
  ELSE
    -- NEAREST_RUPEE: half-up rupee rounding (-49..+50 paise)
    RETURN (round(p_raw_total_paise::numeric / 100.0) * 100)::bigint - p_raw_total_paise;
  END IF;
END;
$$;

-- 6. RPC: Submit POS Order (Dine-In, Counter, or Takeaway reusing existing orders/KDS/inventory)
CREATE OR REPLACE FUNCTION public.submit_pos_order(
  p_restaurant_id UUID,
  p_billing_mode public.billing_mode DEFAULT 'DINE_IN',
  p_table_id UUID DEFAULT NULL,
  p_session_id UUID DEFAULT NULL,
  p_guest_count INTEGER DEFAULT 1,
  p_items JSONB DEFAULT '[]'::jsonb,
  p_customer_instructions TEXT DEFAULT NULL,
  p_staff_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_counter_tbl public.restaurant_tables%ROWTYPE;
  v_session public.table_sessions%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_bill_settings public.billing_settings%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_seq BIGINT;
  v_order_number TEXT;
  v_session_code TEXT;
  v_clean_idem TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
  v_existing public.orders%ROWTYPE;
  v_req_item JSONB;
  v_qty INTEGER;
  v_menu_item public.menu_items%ROWTYPE;
  v_cat public.menu_categories%ROWTYPE;
  v_variant public.menu_item_variants%ROWTYPE;
  v_unit_base BIGINT;
  v_addons_total BIGINT;
  v_addon_id UUID;
  v_addon RECORD;
  v_order_item_id UUID;
  v_subtotal BIGINT := 0;
  v_tax_total BIGINT := 0;
  v_line_gross BIGINT;
  v_tax_bps INTEGER;
  v_max_prep INTEGER := NULL;
  v_result JSONB;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'order.create')
    OR public.has_permission(p_restaurant_id, 'invoice.create')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to place POS orders' USING ERRCODE = '42501';
  END IF;

  IF p_billing_mode = 'DINE_IN' THEN
    IF p_table_id IS NULL THEN
      RAISE EXCEPTION 'Table selection is required for Dine-In POS orders' USING ERRCODE = '22023';
    END IF;
    v_result := public.submit_manual_order(
      p_restaurant_id,
      p_table_id,
      p_session_id,
      GREATEST(1, COALESCE(p_guest_count, 1)),
      p_items,
      p_customer_instructions,
      p_staff_notes,
      p_idempotency_key
    );
    RETURN jsonb_build_object(
      'id', COALESCE(v_result->'order'->>'id', v_result->>'orderId'),
      'orderId', COALESCE(v_result->'order'->>'id', v_result->>'orderId'),
      'sessionId', COALESCE(v_result->'order'->>'session_id', v_result->>'sessionId'),
      'orderNumber', COALESCE(v_result->'order'->>'order_number', v_result->>'orderNumber'),
      'status', COALESCE(v_result->'order'->>'status', v_result->>'status'),
      'totalPaise', COALESCE((v_result->'order'->>'total_paise')::bigint, (v_result->>'totalPaise')::bigint, 0),
      'replayed', COALESCE((v_result->>'idempotentReplay')::boolean, false)
    );
  END IF;

  -- COUNTER / TAKEAWAY branch using dedicated system counter table + independent session
  PERFORM public.day14_ensure_restaurant_billing_defaults(p_restaurant_id);

  SELECT * INTO v_rest FROM public.restaurants WHERE id = p_restaurant_id AND status = 'ACTIVE';
  IF v_rest.id IS NULL THEN
    RAISE EXCEPTION 'Restaurant is not active' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = p_restaurant_id;
  SELECT * INTO v_bill_settings FROM public.billing_settings WHERE restaurant_id = p_restaurant_id;

  IF p_billing_mode = 'COUNTER' AND NOT COALESCE(v_bill_settings.enable_counter_pos, true) THEN
    RAISE EXCEPTION 'Counter POS mode is disabled in billing settings' USING ERRCODE = '22023';
  END IF;
  IF p_billing_mode = 'TAKEAWAY' AND NOT COALESCE(v_bill_settings.enable_takeaway_pos, true) THEN
    RAISE EXCEPTION 'Takeaway billing is disabled in billing settings' USING ERRCODE = '22023';
  END IF;

  IF v_clean_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.orders o
    WHERE o.restaurant_id = p_restaurant_id AND o.idempotency_key = v_clean_idem
    LIMIT 1;
    IF v_existing.id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'id', v_existing.id,
        'orderId', v_existing.id,
        'sessionId', v_existing.session_id,
        'orderNumber', v_existing.order_number,
        'status', v_existing.status,
        'totalPaise', v_existing.total_paise,
        'replayed', true
      );
    END IF;
  END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Add at least one menu item to create a POS order' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_counter_tbl
  FROM public.restaurant_tables
  WHERE restaurant_id = p_restaurant_id AND table_code = 'POS-COUNTER'
  LIMIT 1;

  IF v_counter_tbl.id IS NULL THEN
    RAISE EXCEPTION 'Counter table configuration missing' USING ERRCODE = 'P0002';
  END IF;

  IF p_session_id IS NOT NULL THEN
    SELECT * INTO v_session
    FROM public.table_sessions
    WHERE id = p_session_id AND restaurant_id = p_restaurant_id
      AND status IN ('ACTIVE', 'BILL_REQUESTED')
    FOR UPDATE;
  END IF;

  IF v_session.id IS NULL THEN
    INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq)
    VALUES (p_restaurant_id, 0, 1)
    ON CONFLICT (restaurant_id)
    DO UPDATE SET last_session_seq = public.order_counters.last_session_seq + 1
    RETURNING last_session_seq INTO v_seq;

    v_session_code := CASE WHEN p_billing_mode = 'TAKEAWAY' THEN 'TKW-' ELSE 'POS-' END || lpad(v_seq::text, 5, '0');

    INSERT INTO public.table_sessions (
      restaurant_id, table_id, session_code, opened_by, guest_count, status, session_kind, notes
    )
    VALUES (
      p_restaurant_id, v_counter_tbl.id, v_session_code, auth.uid(),
      GREATEST(1, COALESCE(p_guest_count, 1)), 'ACTIVE', p_billing_mode::text,
      NULLIF(trim(COALESCE(p_staff_notes, '')), '')
    )
    RETURNING * INTO v_session;
  END IF;

  INSERT INTO public.order_counters (restaurant_id, last_order_seq, last_session_seq)
  VALUES (p_restaurant_id, 1, 0)
  ON CONFLICT (restaurant_id)
  DO UPDATE SET last_order_seq = public.order_counters.last_order_seq + 1
  RETURNING last_order_seq INTO v_seq;

  v_order_number := 'ORD-' || lpad(v_seq::text, 6, '0');

  INSERT INTO public.orders (
    restaurant_id, session_id, table_id, order_number, source, status, order_channel,
    currency, customer_instructions, staff_notes, notes, idempotency_key,
    placed_by, accepted_by, accepted_at, tax_snapshot
  )
  VALUES (
    p_restaurant_id, v_session.id, v_counter_tbl.id, v_order_number, 'ADMIN', 'PENDING', p_billing_mode,
    v_rest.currency, NULLIF(trim(COALESCE(p_customer_instructions, '')), ''),
    NULLIF(trim(COALESCE(p_staff_notes, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(p_customer_instructions, '')), ''), NULLIF(trim(COALESCE(p_staff_notes, '')), '')),
    v_clean_idem, auth.uid(), auth.uid(), timezone('utc', now()),
    jsonb_build_object(
      'gstEnabled', COALESCE(v_settings.gst_enabled, false),
      'defaultTaxRateBps', COALESCE(v_settings.tax_rate_bps, 0),
      'taxInclusive', COALESCE(v_settings.tax_inclusive, false)
    )
  )
  RETURNING * INTO v_order;

  FOR v_req_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_qty := COALESCE((v_req_item->>'quantity')::integer, 0);
    IF v_qty < 1 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Item quantity must be between 1 and 100' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_menu_item
    FROM public.menu_items
    WHERE id = (v_req_item->>'menuItemId')::uuid
      AND restaurant_id = p_restaurant_id
      AND deleted_at IS NULL;

    IF v_menu_item.id IS NULL THEN
      RAISE EXCEPTION 'Menu item not found' USING ERRCODE = 'P0002';
    END IF;

    SELECT * INTO v_cat
    FROM public.menu_categories
    WHERE id = v_menu_item.category_id AND restaurant_id = p_restaurant_id;

    v_unit_base := COALESCE(v_menu_item.promo_price_paise, v_menu_item.base_price_paise);
    v_variant.id := NULL;
    v_variant.name := NULL;

    IF NULLIF(trim(COALESCE(v_req_item->>'variantId', '')), '') IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM public.menu_item_variants
      WHERE id = (v_req_item->>'variantId')::uuid
        AND menu_item_id = v_menu_item.id
        AND restaurant_id = p_restaurant_id;
      IF v_variant.id IS NULL THEN
        RAISE EXCEPTION 'Invalid variant selected' USING ERRCODE = '22023';
      END IF;
      v_unit_base := v_variant.price_paise;
    END IF;

    v_addons_total := 0;
    IF jsonb_typeof(v_req_item->'addonIds') = 'array' THEN
      FOR v_addon_id IN SELECT value::text::uuid FROM jsonb_array_elements_text(v_req_item->'addonIds') LOOP
        SELECT ma.price_paise INTO v_addon FROM public.menu_addons ma
        WHERE ma.id = v_addon_id AND ma.restaurant_id = p_restaurant_id AND ma.deleted_at IS NULL;
        IF v_addon.price_paise IS NULL THEN
          RAISE EXCEPTION 'Invalid add-on selected' USING ERRCODE = '22023';
        END IF;
        v_addons_total := v_addons_total + v_addon.price_paise;
      END LOOP;
    END IF;

    v_tax_bps := COALESCE(v_menu_item.tax_rate_bps_override, v_settings.tax_rate_bps, 0);
    v_line_gross := (v_unit_base + v_addons_total) * v_qty;
    v_subtotal := v_subtotal + v_line_gross;

    IF COALESCE(v_settings.gst_enabled, false) AND v_tax_bps > 0 THEN
      IF COALESCE(v_settings.tax_inclusive, false) THEN
        v_tax_total := v_tax_total + GREATEST(0, v_line_gross - round((v_line_gross::numeric * 10000::numeric) / (10000 + v_tax_bps)::numeric)::bigint);
      ELSE
        v_tax_total := v_tax_total + round((v_line_gross::numeric * v_tax_bps::numeric) / 10000::numeric)::bigint;
      END IF;
    END IF;

    INSERT INTO public.order_items (
      restaurant_id, order_id, menu_item_id, variant_id, item_name_snapshot, variant_name_snapshot,
      unit_base_price_paise, addons_unit_total_paise, unit_price_paise, quantity, line_total_paise,
      special_instructions, tax_rate_bps_snapshot, category_name_snapshot, prep_time_minutes_snapshot
    )
    VALUES (
      p_restaurant_id, v_order.id, v_menu_item.id, v_variant.id, v_menu_item.name, v_variant.name,
      v_unit_base, v_addons_total, (v_unit_base + v_addons_total), v_qty, v_line_gross,
      NULLIF(trim(COALESCE(v_req_item->>'specialInstructions', '')), ''),
      v_tax_bps, v_cat.name, v_menu_item.prep_time_minutes
    )
    RETURNING id INTO v_order_item_id;

    IF jsonb_typeof(v_req_item->'addonIds') = 'array' THEN
      FOR v_addon_id IN SELECT value::text::uuid FROM jsonb_array_elements_text(v_req_item->'addonIds') LOOP
        INSERT INTO public.order_item_addons (
          restaurant_id, order_id, order_item_id, addon_id, addon_group_id,
          addon_group_name_snapshot, addon_name_snapshot, price_paise_snapshot
        )
        SELECT
          p_restaurant_id, v_order.id, v_order_item_id, ma.id, mg.id, mg.name, ma.name, ma.price_paise
        FROM public.menu_addons ma
        JOIN public.menu_addon_groups mg ON mg.id = ma.addon_group_id
        WHERE ma.id = v_addon_id AND ma.restaurant_id = p_restaurant_id;
      END LOOP;
    END IF;

    v_max_prep := GREATEST(COALESCE(v_max_prep, 0), COALESCE(v_menu_item.prep_time_minutes, 15));
  END LOOP;

  -- Accept after items + addons exist so KDS/inventory triggers process full line snapshots atomically
  UPDATE public.orders
  SET
    status = 'ACCEPTED',
    subtotal_paise = v_subtotal,
    estimated_tax_paise = v_tax_total,
    total_paise = CASE WHEN COALESCE(v_settings.tax_inclusive, false) THEN v_subtotal ELSE v_subtotal + v_tax_total END,
    estimated_prep_minutes = v_max_prep
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (
    restaurant_id, order_id, from_status, to_status, changed_by, source, actor_type, reason
  )
  VALUES (
    p_restaurant_id, v_order.id, NULL, 'ACCEPTED', auth.uid(), 'ADMIN', 'STAFF',
    'POS ' || p_billing_mode::text || ' order accepted'
  );

  RETURN jsonb_build_object(
    'id', v_order.id,
    'orderId', v_order.id,
    'sessionId', v_session.id,
    'sessionCode', v_session.session_code,
    'orderNumber', v_order.order_number,
    'status', v_order.status,
    'totalPaise', v_order.total_paise,
    'replayed', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_pos_order(UUID, public.billing_mode, UUID, UUID, INTEGER, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_pos_order(UUID, public.billing_mode, UUID, UUID, INTEGER, JSONB, TEXT, TEXT, TEXT) TO authenticated;

-- 7. RPC: Prepare Draft or Finalize Invoice (with Duplicate Billing Guard, GST Slabs, Discounts & Rounding)
CREATE OR REPLACE FUNCTION public.prepare_or_finalize_session_invoice(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_action TEXT := upper(trim(COALESCE(p_payload->>'action', 'FINALIZE'))); -- DRAFT | FINALIZE
  v_draft_id UUID := NULLIF(trim(COALESCE(p_payload->>'invoiceId', '')), '')::uuid;
  v_session_id UUID := NULLIF(trim(COALESCE(p_payload->>'sessionId', '')), '')::uuid;
  v_customer_id UUID := NULLIF(trim(COALESCE(p_payload->>'customerId', '')), '')::uuid;
  v_billing_mode public.billing_mode := COALESCE(NULLIF(trim(COALESCE(p_payload->>'billingMode', '')), ''), 'DINE_IN')::public.billing_mode;
  v_supply_type public.tax_supply_type := COALESCE(NULLIF(trim(COALESCE(p_payload->>'taxSupplyType', '')), ''), 'INTRA_STATE')::public.tax_supply_type;
  v_pos_state TEXT := NULLIF(trim(COALESCE(p_payload->>'placeOfSupplyStateCode', '')), '');
  v_idem_key TEXT := NULLIF(trim(COALESCE(p_payload->>'idempotencyKey', '')), '');
  v_inv_disc_type public.discount_value_type := COALESCE(NULLIF(trim(COALESCE(p_payload->>'invoiceDiscountType', '')), ''), 'PERCENTAGE')::public.discount_value_type;
  v_inv_disc_val NUMERIC := GREATEST(0, COALESCE((p_payload->>'invoiceDiscountValue')::numeric, 0));
  v_inv_disc_reason TEXT := NULLIF(trim(COALESCE(p_payload->>'invoiceDiscountReason', '')), '');
  v_notes TEXT := NULLIF(trim(COALESCE(p_payload->>'notes', '')), '');
  v_rest public.restaurants%ROWTYPE;
  v_settings public.restaurant_settings%ROWTYPE;
  v_pay_settings public.restaurant_payment_settings%ROWTYPE;
  v_bill_settings public.billing_settings%ROWTYPE;
  v_session public.table_sessions%ROWTYPE;
  v_tbl public.restaurant_tables%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_inv public.invoices%ROWTYPE;
  v_existing public.invoices%ROWTYPE;
  v_actor_name TEXT;
  v_fy TEXT;
  v_prefix TEXT;
  v_seq BIGINT;
  v_inv_number TEXT;
  v_raw_receipt_token TEXT;
  v_receipt_token_hash TEXT;
  v_receipt_expires TIMESTAMPTZ;
  v_selected_items JSONB := p_payload->'items';
  v_sel RECORD;
  v_oi RECORD;
  v_already_billed INTEGER;
  v_req_qty INTEGER;
  v_item_disc_type public.discount_value_type;
  v_item_disc_val NUMERIC;
  v_item_disc_reason TEXT;
  v_item_gross BIGINT;
  v_item_disc BIGINT;
  v_inv_disc_pool BIGINT := 0;
  v_gross_after_item_disc BIGINT := 0;
  v_item_disc_total BIGINT := 0;
  v_alloc_remaining BIGINT;
  v_line_alloc BIGINT;
  v_line_idx INTEGER := 0;
  v_line_count INTEGER := 0;
  v_tax_res RECORD;
  v_taxable_sum BIGINT := 0;
  v_cgst_sum BIGINT := 0;
  v_sgst_sum BIGINT := 0;
  v_igst_sum BIGINT := 0;
  v_tax_sum BIGINT := 0;
  v_gross_subtotal BIGINT := 0;
  v_svc_charge BIGINT := 0;
  v_raw_total BIGINT := 0;
  v_round_off BIGINT := 0;
  v_grand_total BIGINT := 0;
  v_total_discount BIGINT := 0;
  v_effective_pct NUMERIC := 0;
  v_effective_supply public.tax_supply_type;
  v_upi_uri TEXT := NULL;
  v_slab RECORD;
BEGIN
  PERFORM set_config('app.billing_rpc', '1', true);

  IF NOT public.has_permission(p_restaurant_id, 'invoice.create') THEN
    RAISE EXCEPTION 'Unauthorized to create or finalize invoices' USING ERRCODE = '42501';
  END IF;

  IF v_action NOT IN ('DRAFT', 'FINALIZE') THEN
    RAISE EXCEPTION 'Invalid invoice action %', v_action USING ERRCODE = '22023';
  END IF;

  PERFORM public.day14_ensure_restaurant_billing_defaults(p_restaurant_id);

  IF v_idem_key IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.invoices
    WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem_key LIMIT 1;
    IF v_existing.id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'invoice', to_jsonb(v_existing),
        'replayed', true
      );
    END IF;
  END IF;

  SELECT * INTO v_rest FROM public.restaurants WHERE id = p_restaurant_id;
  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = p_restaurant_id;
  SELECT * INTO v_pay_settings FROM public.restaurant_payment_settings WHERE restaurant_id = p_restaurant_id;
  SELECT * INTO v_bill_settings FROM public.billing_settings WHERE restaurant_id = p_restaurant_id;

  IF v_rest.id IS NULL THEN
    RAISE EXCEPTION 'Restaurant not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(NULLIF(trim(full_name), ''), email, 'Cashier') INTO v_actor_name
  FROM public.profiles WHERE id = auth.uid();

  IF v_session_id IS NOT NULL THEN
    SELECT * INTO v_session FROM public.table_sessions
    WHERE id = v_session_id AND restaurant_id = p_restaurant_id FOR UPDATE;
    IF v_session.id IS NULL THEN
      RAISE EXCEPTION 'Dining session not found' USING ERRCODE = 'P0002';
    END IF;
    SELECT * INTO v_tbl FROM public.restaurant_tables
    WHERE id = v_session.table_id AND restaurant_id = p_restaurant_id;
    IF v_session.session_kind IN ('COUNTER', 'TAKEAWAY') THEN
      v_billing_mode := v_session.session_kind::public.billing_mode;
    END IF;
  END IF;

  IF v_customer_id IS NOT NULL THEN
    SELECT * INTO v_customer FROM public.customers
    WHERE id = v_customer_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL;
    IF v_customer.id IS NULL THEN
      RAISE EXCEPTION 'Customer not found for this restaurant' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- Determine effective GST supply rules: unregistered restaurant cannot bill as registered GST supplier
  IF NOT COALESCE(v_settings.gst_enabled, false) OR NULLIF(trim(COALESCE(v_rest.gstin, '')), '') IS NULL THEN
    v_effective_supply := 'UNREGISTERED';
  ELSE
    v_effective_supply := v_supply_type;
  END IF;

  CREATE TEMP TABLE tmp_bill_lines (
    seq INTEGER,
    order_item_id UUID,
    menu_item_id UUID,
    item_name TEXT,
    variant_name TEXT,
    addons_json JSONB,
    hsn_sac TEXT,
    tax_rate_bps INTEGER,
    tax_inclusive BOOLEAN,
    tax_exempt BOOLEAN,
    unit_price_paise BIGINT,
    qty INTEGER,
    gross_line_paise BIGINT,
    item_discount_paise BIGINT,
    item_disc_type public.discount_value_type,
    item_disc_val NUMERIC,
    item_disc_reason TEXT,
    alloc_inv_discount_paise BIGINT DEFAULT 0,
    taxable_value_paise BIGINT DEFAULT 0,
    cgst_paise BIGINT DEFAULT 0,
    sgst_paise BIGINT DEFAULT 0,
    igst_paise BIGINT DEFAULT 0,
    total_tax_paise BIGINT DEFAULT 0,
    net_line_total_paise BIGINT DEFAULT 0
  ) ON COMMIT DROP;

  -- Collect billable items either from explicit selection or all remaining unbilled session items
  IF jsonb_typeof(v_selected_items) = 'array' AND jsonb_array_length(v_selected_items) > 0 THEN
    FOR v_sel IN
      SELECT
        (value->>'orderItemId')::uuid AS order_item_id,
        (NULLIF(trim(COALESCE(value->>'quantity', '')), ''))::integer AS req_qty,
        COALESCE(NULLIF(trim(COALESCE(value->>'discountType', '')), ''), 'PERCENTAGE')::public.discount_value_type AS disc_type,
        GREATEST(0, COALESCE((value->>'discountValue')::numeric, 0)) AS disc_val,
        NULLIF(trim(COALESCE(value->>'discountReason', '')), '') AS disc_reason,
        NULLIF(trim(COALESCE(value->>'hsnSacCode', '')), '') AS hsn_sac,
        COALESCE((value->>'taxExempt')::boolean, false) AS tax_exempt
      FROM jsonb_array_elements(v_selected_items)
    LOOP
      SELECT
        oi.*, o.status AS order_status, o.session_id AS order_session_id,
        COALESCE((
          SELECT jsonb_agg(jsonb_build_object('groupName', oa.addon_group_name_snapshot, 'addonName', oa.addon_name_snapshot, 'pricePaise', oa.price_paise_snapshot))
          FROM public.order_item_addons oa WHERE oa.order_item_id = oi.id
        ), '[]'::jsonb) AS addons_json
      INTO v_oi
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id = v_sel.order_item_id AND oi.restaurant_id = p_restaurant_id
      FOR UPDATE OF oi;

      IF v_oi.id IS NULL THEN
        RAISE EXCEPTION 'Order item not found in restaurant' USING ERRCODE = 'P0002';
      END IF;
      IF v_session_id IS NOT NULL AND v_oi.order_session_id <> v_session_id THEN
        RAISE EXCEPTION 'Order item does not belong to target dining session' USING ERRCODE = '22023';
      END IF;
      IF v_oi.order_status IN ('NEW', 'PENDING', 'REJECTED', 'CANCELLED') THEN
        RAISE EXCEPTION 'Order item "%" is in non-billable status (%)', v_oi.item_name_snapshot, v_oi.order_status USING ERRCODE = '22023';
      END IF;

      SELECT COALESCE(SUM(ii.quantity), 0)::integer INTO v_already_billed
      FROM public.invoice_items ii
      JOIN public.invoices i ON i.id = ii.invoice_id
      WHERE ii.restaurant_id = p_restaurant_id
        AND ii.order_item_id = v_oi.id
        AND i.status::text NOT IN ('VOID', 'CREDITED')
        AND (v_draft_id IS NULL OR i.id <> v_draft_id);

      v_req_qty := COALESCE(v_sel.req_qty, v_oi.quantity - v_already_billed);
      IF v_req_qty <= 0 OR (v_already_billed + v_req_qty) > v_oi.quantity THEN
        RAISE EXCEPTION 'Cannot bill % units of "%" (ordered %, already billed %)',
          v_req_qty, v_oi.item_name_snapshot, v_oi.quantity, v_already_billed USING ERRCODE = '22023';
      END IF;

      v_item_gross := v_oi.unit_price_paise * v_req_qty;
      v_item_disc := CASE
        WHEN v_sel.disc_val <= 0 THEN 0
        WHEN v_sel.disc_type = 'PERCENTAGE' THEN LEAST(v_item_gross, round((v_item_gross::numeric * LEAST(100, v_sel.disc_val)) / 100.0)::bigint)
        ELSE LEAST(v_item_gross, round(v_sel.disc_val)::bigint)
      END;

      IF v_item_disc > 0 AND NOT public.has_permission(p_restaurant_id, 'billing.discount.apply') THEN
        RAISE EXCEPTION 'Unauthorized to apply item discounts' USING ERRCODE = '42501';
      END IF;

      v_line_count := v_line_count + 1;
      INSERT INTO tmp_bill_lines (
        seq, order_item_id, menu_item_id, item_name, variant_name, addons_json,
        hsn_sac, tax_rate_bps, tax_inclusive, tax_exempt,
        unit_price_paise, qty, gross_line_paise, item_discount_paise,
        item_disc_type, item_disc_val, item_disc_reason
      )
      VALUES (
        v_line_count, v_oi.id, v_oi.menu_item_id, v_oi.item_name_snapshot, v_oi.variant_name_snapshot, v_oi.addons_json,
        COALESCE(v_sel.hsn_sac, v_settings.default_hsn_sac, '996331'),
        COALESCE(v_oi.tax_rate_bps_snapshot, v_settings.tax_rate_bps, 0),
        COALESCE(v_settings.tax_inclusive, false),
        v_sel.tax_exempt,
        v_oi.unit_price_paise, v_req_qty, v_item_gross, v_item_disc,
        v_sel.disc_type, v_sel.disc_val, COALESCE(v_sel.disc_reason, 'Item discount')
      );
    END LOOP;
  ELSIF v_session_id IS NOT NULL THEN
    -- Default combined bill of all remaining unbilled billable quantities in the session
    FOR v_oi IN
      SELECT
        oi.*, o.status AS order_status,
        COALESCE((
          SELECT jsonb_agg(jsonb_build_object('groupName', oa.addon_group_name_snapshot, 'addonName', oa.addon_name_snapshot, 'pricePaise', oa.price_paise_snapshot))
          FROM public.order_item_addons oa WHERE oa.order_item_id = oi.id
        ), '[]'::jsonb) AS addons_json
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE o.restaurant_id = p_restaurant_id
        AND o.session_id = v_session_id
        AND o.status IN ('ACCEPTED', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED')
      ORDER BY o.created_at ASC, oi.created_at ASC
      FOR UPDATE OF oi
    LOOP
      SELECT COALESCE(SUM(ii.quantity), 0)::integer INTO v_already_billed
      FROM public.invoice_items ii
      JOIN public.invoices i ON i.id = ii.invoice_id
      WHERE ii.restaurant_id = p_restaurant_id
        AND ii.order_item_id = v_oi.id
        AND i.status::text NOT IN ('VOID', 'CREDITED')
        AND (v_draft_id IS NULL OR i.id <> v_draft_id);

      v_req_qty := v_oi.quantity - v_already_billed;
      CONTINUE WHEN v_req_qty <= 0;

      v_line_count := v_line_count + 1;
      INSERT INTO tmp_bill_lines (
        seq, order_item_id, menu_item_id, item_name, variant_name, addons_json,
        hsn_sac, tax_rate_bps, tax_inclusive, tax_exempt,
        unit_price_paise, qty, gross_line_paise, item_discount_paise,
        item_disc_type, item_disc_val, item_disc_reason
      )
      VALUES (
        v_line_count, v_oi.id, v_oi.menu_item_id, v_oi.item_name_snapshot, v_oi.variant_name_snapshot, v_oi.addons_json,
        COALESCE(v_settings.default_hsn_sac, '996331'),
        COALESCE(v_oi.tax_rate_bps_snapshot, v_settings.tax_rate_bps, 0),
        COALESCE(v_settings.tax_inclusive, false),
        false,
        v_oi.unit_price_paise, v_req_qty, (v_oi.unit_price_paise * v_req_qty), 0,
        'PERCENTAGE', 0, NULL
      );
    END LOOP;
  END IF;

  IF v_line_count = 0 THEN
    RAISE EXCEPTION 'No unbilled billable items selected or remaining for invoicing' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(gross_line_paise), 0), COALESCE(SUM(item_discount_paise), 0)
  INTO v_gross_subtotal, v_item_disc_total
  FROM tmp_bill_lines;

  v_gross_after_item_disc := GREATEST(0, v_gross_subtotal - v_item_disc_total);

  -- Compute invoice-level discount safely
  IF v_inv_disc_val > 0 THEN
    IF NOT public.has_permission(p_restaurant_id, 'billing.discount.apply') THEN
      RAISE EXCEPTION 'Unauthorized to apply invoice discount' USING ERRCODE = '42501';
    END IF;
    v_inv_disc_pool := CASE
      WHEN v_inv_disc_type = 'PERCENTAGE' THEN LEAST(v_gross_after_item_disc, round((v_gross_after_item_disc::numeric * LEAST(100, v_inv_disc_val)) / 100.0)::bigint)
      ELSE LEAST(v_gross_after_item_disc, round(v_inv_disc_val)::bigint)
    END;
  END IF;

  v_total_discount := v_item_disc_total + v_inv_disc_pool;
  IF v_gross_subtotal > 0 AND v_total_discount > 0 THEN
    v_effective_pct := (v_total_discount::numeric * 100.0) / v_gross_subtotal::numeric;
    IF COALESCE(v_bill_settings.require_manager_approval_above_limit, true)
       AND (
         v_effective_pct > COALESCE(v_bill_settings.max_cashier_discount_pct, 10)
         OR v_total_discount > COALESCE(v_bill_settings.max_cashier_discount_paise, 50000)
       )
       AND NOT public.has_permission(p_restaurant_id, 'billing.discount.approve') THEN
      RAISE EXCEPTION 'Discount exceeds cashier allowance (% percent / % paise); manager approval required.',
        v_bill_settings.max_cashier_discount_pct, v_bill_settings.max_cashier_discount_paise
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Allocate invoice discount proportionally & compute GST line-by-line
  v_alloc_remaining := v_inv_disc_pool;
  v_line_idx := 0;
  FOR v_oi IN SELECT * FROM tmp_bill_lines ORDER BY seq ASC LOOP
    v_line_idx := v_line_idx + 1;
    IF v_inv_disc_pool <= 0 OR v_gross_after_item_disc <= 0 THEN
      v_line_alloc := 0;
    ELSIF v_line_idx = v_line_count THEN
      v_line_alloc := LEAST(v_oi.gross_line_paise - v_oi.item_discount_paise, v_alloc_remaining);
    ELSE
      v_line_alloc := LEAST(
        v_oi.gross_line_paise - v_oi.item_discount_paise,
        round(((v_oi.gross_line_paise - v_oi.item_discount_paise)::numeric * v_inv_disc_pool::numeric) / v_gross_after_item_disc::numeric)::bigint
      );
    END IF;
    v_alloc_remaining := GREATEST(0, v_alloc_remaining - v_line_alloc);

    SELECT * INTO v_tax_res
    FROM public.day14_calc_gst_line(
      v_oi.gross_line_paise,
      v_oi.item_discount_paise + v_line_alloc,
      v_oi.tax_rate_bps,
      COALESCE(v_settings.gst_enabled, false),
      v_oi.tax_inclusive,
      v_effective_supply,
      v_oi.tax_exempt
    );

    UPDATE tmp_bill_lines
    SET
      alloc_inv_discount_paise = v_line_alloc,
      taxable_value_paise = v_tax_res.taxable_value_paise,
      cgst_paise = v_tax_res.cgst_paise,
      sgst_paise = v_tax_res.sgst_paise,
      igst_paise = v_tax_res.igst_paise,
      total_tax_paise = v_tax_res.total_tax_paise,
      net_line_total_paise = v_tax_res.net_line_total_paise
    WHERE seq = v_oi.seq;

    v_taxable_sum := v_taxable_sum + v_tax_res.taxable_value_paise;
    v_cgst_sum := v_cgst_sum + v_tax_res.cgst_paise;
    v_sgst_sum := v_sgst_sum + v_tax_res.sgst_paise;
    v_igst_sum := v_igst_sum + v_tax_res.igst_paise;
    v_tax_sum := v_tax_sum + v_tax_res.total_tax_paise;
  END LOOP;

  IF COALESCE(v_settings.service_charge_bps, 0) > 0 AND v_taxable_sum > 0 THEN
    v_svc_charge := round((v_taxable_sum::numeric * v_settings.service_charge_bps::numeric) / 10000.0)::bigint;
  END IF;

  v_raw_total := GREATEST(0, v_taxable_sum + v_tax_sum + v_svc_charge);
  v_round_off := CASE
    WHEN v_action = 'FINALIZE' THEN public.day14_compute_round_off(v_raw_total, COALESCE(v_settings.invoice_rounding_mode, 'NEAREST_RUPEE'))
    ELSE 0
  END;
  v_grand_total := GREATEST(0, v_raw_total + v_round_off);

  v_fy := COALESCE(NULLIF(trim(v_settings.financial_year_code), ''), '2026-27');
  v_prefix := COALESCE(NULLIF(upper(trim(v_settings.invoice_prefix)), ''), 'RP');

  -- Generate distinct numbering sequence for DRAFT vs FINALIZE (never consume or reuse finalized numbers)
  IF v_action = 'FINALIZE' THEN
    INSERT INTO public.invoice_counters (restaurant_id, financial_year_code, last_invoice_seq)
    VALUES (p_restaurant_id, v_fy, 1)
    ON CONFLICT (restaurant_id, financial_year_code)
    DO UPDATE SET last_invoice_seq = public.invoice_counters.last_invoice_seq + 1
    RETURNING last_invoice_seq INTO v_seq;

    v_inv_number := v_prefix || '/' || v_fy || '/' || lpad(v_seq::text, 6, '0');
    v_raw_receipt_token := encode(gen_random_bytes(24), 'hex');
    v_receipt_token_hash := encode(digest(v_raw_receipt_token, 'sha256'), 'hex');
    v_receipt_expires := timezone('utc', now()) + make_interval(hours => COALESCE(v_bill_settings.receipt_link_ttl_hours, 72));

    IF v_pay_settings.id IS NOT NULL AND v_pay_settings.accept_upi AND v_grand_total > 0 THEN
      v_upi_uri := public.day14_build_upi_uri(
        v_pay_settings.merchant_upi_id,
        v_pay_settings.merchant_payee_name,
        v_grand_total,
        v_inv_number,
        'Bill ' || v_inv_number
      );
    END IF;
  ELSIF v_draft_id IS NULL THEN
    INSERT INTO public.invoice_counters (restaurant_id, financial_year_code, last_draft_seq)
    VALUES (p_restaurant_id, v_fy, 1)
    ON CONFLICT (restaurant_id, financial_year_code)
    DO UPDATE SET last_draft_seq = public.invoice_counters.last_draft_seq + 1
    RETURNING last_draft_seq INTO v_seq;

    v_inv_number := 'DRF/' || v_fy || '/' || lpad(v_seq::text, 6, '0');
  END IF;

  IF v_draft_id IS NOT NULL THEN
    SELECT * INTO v_inv FROM public.invoices WHERE id = v_draft_id AND restaurant_id = p_restaurant_id FOR UPDATE;
    IF v_inv.id IS NULL OR v_inv.status::text <> 'DRAFT' THEN
      RAISE EXCEPTION 'Only editable DRAFT invoices may be recalculated or promoted' USING ERRCODE = '22023';
    END IF;

    DELETE FROM public.invoice_items WHERE invoice_id = v_draft_id;
    DELETE FROM public.invoice_tax_details WHERE invoice_id = v_draft_id;
    DELETE FROM public.invoice_discounts WHERE invoice_id = v_draft_id;

    UPDATE public.invoices
    SET
      session_id = v_session_id,
      customer_id = v_customer_id,
      invoice_number = COALESCE(v_inv_number, invoice_number),
      status = CASE WHEN v_action = 'FINALIZE' THEN 'FINALIZED'::public.invoice_status ELSE 'DRAFT'::public.invoice_status END,
      settlement_status = 'UNPAID',
      billing_mode = v_billing_mode,
      financial_year_code = v_fy,
      table_id = COALESCE(v_session.table_id, table_id),
      table_label_snapshot = COALESCE(v_tbl.display_name, v_billing_mode::text),
      cashier_user_id = auth.uid(),
      cashier_name_snapshot = v_actor_name,
      customer_name_snapshot = COALESCE(v_customer.full_name, NULLIF(trim(COALESCE(p_payload->>'customerName', '')), '')),
      customer_phone_snapshot = COALESCE(v_customer.phone, NULLIF(trim(COALESCE(p_payload->>'customerPhone', '')), '')),
      customer_gstin_snapshot = COALESCE(v_customer.gstin, NULLIF(upper(trim(COALESCE(p_payload->>'customerGstin', ''))), '')),
      tax_supply_type = v_effective_supply,
      place_of_supply_state_code = COALESCE(v_pos_state, v_rest.state_code),
      supplier_state_code = v_rest.state_code,
      gst_enabled_snapshot = COALESCE(v_settings.gst_enabled, false),
      tax_inclusive_snapshot = COALESCE(v_settings.tax_inclusive, false),
      supplier_gstin_snapshot = v_rest.gstin,
      supplier_legal_name_snapshot = COALESCE(v_settings.gst_legal_name, v_rest.legal_name, v_rest.name),
      supplier_address_snapshot = COALESCE(v_settings.gst_registered_address, v_rest.address_line),
      subtotal_paise = v_gross_subtotal,
      item_discount_total_paise = v_item_disc_total,
      invoice_discount_total_paise = v_inv_disc_pool,
      discount_paise = v_total_discount,
      taxable_subtotal_paise = v_taxable_sum,
      cgst_total_paise = v_cgst_sum,
      sgst_total_paise = v_sgst_sum,
      igst_total_paise = v_igst_sum,
      tax_paise = v_tax_sum,
      service_charge_paise = v_svc_charge,
      round_off_paise = v_round_off,
      total_paise = v_grand_total,
      paid_paise = 0,
      outstanding_paise = v_grand_total,
      merchant_upi_id_snapshot = CASE WHEN v_action = 'FINALIZE' AND v_pay_settings.accept_upi THEN v_pay_settings.merchant_upi_id ELSE NULL END,
      merchant_payee_name_snapshot = CASE WHEN v_action = 'FINALIZE' AND v_pay_settings.accept_upi THEN v_pay_settings.merchant_payee_name ELSE NULL END,
      upi_uri_snapshot = v_upi_uri,
      public_receipt_token_hash = COALESCE(v_receipt_token_hash, public_receipt_token_hash),
      public_receipt_expires_at = COALESCE(v_receipt_expires, public_receipt_expires_at),
      issued_at = CASE WHEN v_action = 'FINALIZE' THEN timezone('utc', now()) ELSE NULL END,
      finalized_at = CASE WHEN v_action = 'FINALIZE' THEN timezone('utc', now()) ELSE NULL END,
      finalized_by = CASE WHEN v_action = 'FINALIZE' THEN auth.uid() ELSE NULL END,
      notes = v_notes,
      version = version + 1
    WHERE id = v_draft_id
    RETURNING * INTO v_inv;
  ELSE
    INSERT INTO public.invoices (
      restaurant_id, session_id, customer_id, invoice_number, status, settlement_status,
      billing_mode, financial_year_code, table_id, table_label_snapshot,
      cashier_user_id, cashier_name_snapshot,
      customer_name_snapshot, customer_phone_snapshot, customer_gstin_snapshot,
      tax_supply_type, place_of_supply_state_code, supplier_state_code,
      gst_enabled_snapshot, tax_inclusive_snapshot,
      supplier_gstin_snapshot, supplier_legal_name_snapshot, supplier_address_snapshot,
      subtotal_paise, item_discount_total_paise, invoice_discount_total_paise, discount_paise,
      taxable_subtotal_paise, cgst_total_paise, sgst_total_paise, igst_total_paise, tax_paise,
      service_charge_paise, round_off_paise, total_paise, paid_paise, outstanding_paise,
      merchant_upi_id_snapshot, merchant_payee_name_snapshot, upi_uri_snapshot,
      public_receipt_token_hash, public_receipt_expires_at,
      idempotency_key, issued_at, finalized_at, finalized_by, notes
    )
    VALUES (
      p_restaurant_id, v_session_id, v_customer_id, v_inv_number,
      CASE WHEN v_action = 'FINALIZE' THEN 'FINALIZED'::public.invoice_status ELSE 'DRAFT'::public.invoice_status END,
      'UNPAID', v_billing_mode, v_fy, v_session.table_id,
      COALESCE(v_tbl.display_name, v_billing_mode::text),
      auth.uid(), v_actor_name,
      COALESCE(v_customer.full_name, NULLIF(trim(COALESCE(p_payload->>'customerName', '')), '')),
      COALESCE(v_customer.phone, NULLIF(trim(COALESCE(p_payload->>'customerPhone', '')), '')),
      COALESCE(v_customer.gstin, NULLIF(upper(trim(COALESCE(p_payload->>'customerGstin', ''))), '')),
      v_effective_supply, COALESCE(v_pos_state, v_rest.state_code), v_rest.state_code,
      COALESCE(v_settings.gst_enabled, false), COALESCE(v_settings.tax_inclusive, false),
      v_rest.gstin, COALESCE(v_settings.gst_legal_name, v_rest.legal_name, v_rest.name),
      COALESCE(v_settings.gst_registered_address, v_rest.address_line),
      v_gross_subtotal, v_item_disc_total, v_inv_disc_pool, v_total_discount,
      v_taxable_sum, v_cgst_sum, v_sgst_sum, v_igst_sum, v_tax_sum,
      v_svc_charge, v_round_off, v_grand_total, 0, v_grand_total,
      CASE WHEN v_action = 'FINALIZE' AND v_pay_settings.accept_upi THEN v_pay_settings.merchant_upi_id ELSE NULL END,
      CASE WHEN v_action = 'FINALIZE' AND v_pay_settings.accept_upi THEN v_pay_settings.merchant_payee_name ELSE NULL END,
      v_upi_uri, v_receipt_token_hash, v_receipt_expires,
      v_idem_key,
      CASE WHEN v_action = 'FINALIZE' THEN timezone('utc', now()) ELSE NULL END,
      CASE WHEN v_action = 'FINALIZE' THEN timezone('utc', now()) ELSE NULL END,
      CASE WHEN v_action = 'FINALIZE' THEN auth.uid() ELSE NULL END,
      v_notes
    )
    RETURNING * INTO v_inv;
  END IF;

  -- Persist immutable item snapshots & item discounts
  INSERT INTO public.invoice_items (
    restaurant_id, invoice_id, order_item_id, menu_item_id,
    item_name_snapshot, variant_name_snapshot, addons_summary_snapshot,
    hsn_sac_code, tax_rate_bps, tax_inclusive, tax_exempt,
    unit_price_paise, quantity, line_total_paise, gross_line_paise,
    item_discount_paise, allocated_invoice_discount_paise,
    taxable_value_paise, cgst_paise, sgst_paise, igst_paise, total_tax_paise, net_line_total_paise
  )
  SELECT
    p_restaurant_id, v_inv.id, tbl.order_item_id, tbl.menu_item_id,
    tbl.item_name, tbl.variant_name, tbl.addons_json,
    tbl.hsn_sac, tbl.tax_rate_bps, tbl.tax_inclusive, tbl.tax_exempt,
    tbl.unit_price_paise, tbl.qty, tbl.gross_line_paise, tbl.gross_line_paise,
    tbl.item_discount_paise, tbl.alloc_inv_discount_paise,
    tbl.taxable_value_paise, tbl.cgst_paise, tbl.sgst_paise, tbl.igst_paise, tbl.total_tax_paise, tbl.net_line_total_paise
  FROM tmp_bill_lines tbl
  ORDER BY tbl.seq ASC;

  -- Aggregate & store GST slab summary
  INSERT INTO public.invoice_tax_details (
    restaurant_id, invoice_id, hsn_sac_code, tax_rate_bps, tax_supply_type,
    taxable_paise, cgst_paise, sgst_paise, igst_paise, total_tax_paise
  )
  SELECT
    p_restaurant_id, v_inv.id, hsn_sac, tax_rate_bps, v_effective_supply,
    SUM(taxable_value_paise), SUM(cgst_paise), SUM(sgst_paise), SUM(igst_paise), SUM(total_tax_paise)
  FROM tmp_bill_lines
  GROUP BY hsn_sac, tax_rate_bps;

  -- Record item & invoice discounts
  INSERT INTO public.invoice_discounts (
    restaurant_id, invoice_id, scope, value_type, discount_value, computed_discount_paise, reason, applied_by, approved_by
  )
  SELECT
    p_restaurant_id, v_inv.id, 'ITEM', tbl.item_disc_type, tbl.item_disc_val, tbl.item_discount_paise,
    COALESCE(tbl.item_disc_reason, 'Item discount'), auth.uid(),
    CASE WHEN public.has_permission(p_restaurant_id, 'billing.discount.approve') THEN auth.uid() ELSE NULL END
  FROM tmp_bill_lines tbl WHERE tbl.item_discount_paise > 0;

  IF v_inv_disc_pool > 0 THEN
    INSERT INTO public.invoice_discounts (
      restaurant_id, invoice_id, scope, value_type, discount_value, computed_discount_paise, reason, applied_by, approved_by
    )
    VALUES (
      p_restaurant_id, v_inv.id, 'INVOICE', v_inv_disc_type, v_inv_disc_val, v_inv_disc_pool,
      COALESCE(v_inv_disc_reason, 'Invoice discount'), auth.uid(),
      CASE WHEN public.has_permission(p_restaurant_id, 'billing.discount.approve') THEN auth.uid() ELSE NULL END
    );
  END IF;

  IF v_action = 'FINALIZE' AND v_session.id IS NOT NULL THEN
    -- Move table_sessions from ACTIVE/BILL_REQUESTED to PAYMENT_PENDING when outstanding > 0 (never auto-closes table!)
    UPDATE public.table_sessions
    SET
      status = CASE
        WHEN COALESCE(v_bill_settings.auto_lock_session_on_finalize, false) THEN 'BILLING_LOCKED'::public.session_status
        ELSE 'PAYMENT_PENDING'::public.session_status
      END,
      last_activity_at = timezone('utc', now()),
      version = version + 1
    WHERE id = v_session.id AND status IN ('ACTIVE', 'BILL_REQUESTED');
    PERFORM public.day10_touch_tracking_channel(NULL, v_session.id);
  END IF;

  INSERT INTO public.billing_audit_logs (
    restaurant_id, event_type, invoice_id, actor_user_id, payload
  )
  VALUES (
    p_restaurant_id,
    CASE WHEN v_action = 'FINALIZE' THEN 'INVOICE_FINALIZED' ELSE 'INVOICE_DRAFT_SAVED' END,
    v_inv.id, auth.uid(),
    jsonb_build_object(
      'invoiceNumber', v_inv.invoice_number,
      'totalPaise', v_grand_total,
      'taxPaise', v_tax_sum,
      'discountPaise', v_total_discount,
      'billingMode', v_billing_mode
    )
  );

  RETURN jsonb_build_object(
    'invoice', to_jsonb(v_inv),
    'publicReceiptToken', v_raw_receipt_token,
    'replayed', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_or_finalize_session_invoice(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prepare_or_finalize_session_invoice(UUID, JSONB) TO authenticated;

-- 8. RPC: Void Invoice (Admin / Manager, only when zero active unrefunded paid amount remains)
CREATE OR REPLACE FUNCTION public.void_invoice(
  p_restaurant_id UUID,
  p_invoice_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.invoices%ROWTYPE;
BEGIN
  PERFORM set_config('app.billing_rpc', '1', true);

  IF NOT public.has_permission(p_restaurant_id, 'billing.invoice.void') THEN
    RAISE EXCEPTION 'Unauthorized to void invoices' USING ERRCODE = '42501';
  END IF;

  IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'Provide a clear reason (min 3 characters) to void an invoice' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_inv FROM public.invoices
  WHERE id = p_invoice_id AND restaurant_id = p_restaurant_id FOR UPDATE;

  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_inv.status IN ('VOID', 'CREDITED') THEN
    RAISE EXCEPTION 'Invoice is already %', v_inv.status USING ERRCODE = '22023';
  END IF;
  IF (v_inv.paid_paise - v_inv.refunded_paise) > 0 THEN
    RAISE EXCEPTION 'Cannot void an invoice with unrefunded confirmed payments; issue a refund or credit note first.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.invoices
  SET
    status = 'VOID',
    voided_at = timezone('utc', now()),
    voided_by = auth.uid(),
    void_reason = trim(p_reason),
    outstanding_paise = 0,
    version = version + 1
  WHERE id = p_invoice_id
  RETURNING * INTO v_inv;

  UPDATE public.invoice_splits
  SET status = 'CANCELLED'
  WHERE invoice_id = p_invoice_id AND paid_paise = 0;

  UPDATE public.payment_attempts
  SET status = 'CANCELLED'
  WHERE invoice_id = p_invoice_id AND status IN ('INITIATED', 'AWAITING_VERIFICATION');

  INSERT INTO public.billing_audit_logs (restaurant_id, event_type, invoice_id, actor_user_id, payload)
  VALUES (p_restaurant_id, 'INVOICE_VOIDED', p_invoice_id, auth.uid(), jsonb_build_object('reason', trim(p_reason)));

  RETURN to_jsonb(v_inv);
END;
$$;

REVOKE ALL ON FUNCTION public.void_invoice(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.void_invoice(UUID, UUID, TEXT) TO authenticated;

-- 9. RPC: Configure Split Billing Allocations on an Unpaid Invoice
CREATE OR REPLACE FUNCTION public.configure_invoice_splits(
  p_restaurant_id UUID,
  p_invoice_id UUID,
  p_split_mode public.split_mode,
  p_splits JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.invoices%ROWTYPE;
  v_pay_settings public.restaurant_payment_settings%ROWTYPE;
  v_paid_splits INTEGER := 0;
  v_entry JSONB;
  v_idx INTEGER := 0;
  v_count INTEGER;
  v_running_total BIGINT := 0;
  v_alloc_total BIGINT;
  v_alloc_sub BIGINT;
  v_alloc_tax BIGINT;
  v_alloc_disc BIGINT;
  v_alloc_round BIGINT;
  v_split_ref TEXT;
  v_split_uri TEXT;
  v_out JSONB;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'invoice.create') THEN
    RAISE EXCEPTION 'Unauthorized to configure invoice splits' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv FROM public.invoices
  WHERE id = p_invoice_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_inv.status IN ('VOID', 'CREDITED') OR v_inv.paid_paise > 0 THEN
    RAISE EXCEPTION 'Splits can only be configured before payments are confirmed on an active invoice' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_pay_settings FROM public.restaurant_payment_settings WHERE restaurant_id = p_restaurant_id;

  IF jsonb_typeof(p_splits) <> 'array' OR jsonb_array_length(p_splits) < 2 THEN
    RAISE EXCEPTION 'Provide at least 2 split parts' USING ERRCODE = '22023';
  END IF;

  v_count := jsonb_array_length(p_splits);
  DELETE FROM public.invoice_splits WHERE invoice_id = p_invoice_id;

  FOR v_entry IN SELECT value FROM jsonb_array_elements(p_splits) LOOP
    v_idx := v_idx + 1;
    v_alloc_total := COALESCE((v_entry->>'allocatedTotalPaise')::bigint, 0);
    IF v_alloc_total <= 0 THEN
      RAISE EXCEPTION 'Every split allocation must be positive' USING ERRCODE = '22023';
    END IF;
    v_running_total := v_running_total + v_alloc_total;

    v_alloc_tax := COALESCE(
      (v_entry->>'allocatedTaxPaise')::bigint,
      CASE WHEN v_inv.total_paise > 0 THEN round((v_inv.tax_paise::numeric * v_alloc_total::numeric) / v_inv.total_paise::numeric)::bigint ELSE 0 END
    );
    v_alloc_disc := COALESCE(
      (v_entry->>'allocatedDiscountPaise')::bigint,
      CASE WHEN v_inv.total_paise > 0 THEN round((v_inv.discount_paise::numeric * v_alloc_total::numeric) / v_inv.total_paise::numeric)::bigint ELSE 0 END
    );
    v_alloc_round := COALESCE((v_entry->>'allocatedRoundOffPaise')::bigint, 0);
    v_alloc_sub := GREATEST(0, v_alloc_total - v_alloc_tax + v_alloc_disc - v_alloc_round);

    v_split_ref := v_inv.invoice_number || '-S' || v_idx::text;
    v_split_uri := NULL;
    IF v_pay_settings.id IS NOT NULL AND v_pay_settings.accept_upi THEN
      v_split_uri := public.day14_build_upi_uri(
        v_pay_settings.merchant_upi_id,
        v_pay_settings.merchant_payee_name,
        v_alloc_total,
        v_split_ref,
        COALESCE(NULLIF(trim(COALESCE(v_entry->>'label', '')), ''), 'Split ' || v_idx::text)
      );
    END IF;

    INSERT INTO public.invoice_splits (
      restaurant_id, invoice_id, split_index, label, split_mode,
      allocated_subtotal_paise, allocated_tax_paise, allocated_discount_paise, allocated_round_off_paise,
      allocated_total_paise, item_allocations, upi_transaction_ref, upi_uri
    )
    VALUES (
      p_restaurant_id, p_invoice_id, v_idx,
      COALESCE(NULLIF(trim(COALESCE(v_entry->>'label', '')), ''), 'Guest Share ' || v_idx::text),
      p_split_mode, v_alloc_sub, v_alloc_tax, v_alloc_disc, v_alloc_round,
      v_alloc_total, COALESCE(v_entry->'itemAllocations', '[]'::jsonb), v_split_ref, v_split_uri
    );
  END LOOP;

  IF v_running_total <> v_inv.total_paise THEN
    RAISE EXCEPTION 'Split allocations sum (% paise) must match invoice total (% paise)', v_running_total, v_inv.total_paise
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.billing_audit_logs (restaurant_id, event_type, invoice_id, actor_user_id, payload)
  VALUES (p_restaurant_id, 'INVOICE_SPLITS_CONFIGURED', p_invoice_id, auth.uid(), jsonb_build_object('mode', p_split_mode, 'parts', v_count));

  SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.split_index), '[]'::jsonb) INTO v_out
  FROM public.invoice_splits s WHERE s.invoice_id = p_invoice_id;

  RETURN v_out;
END;
$$;

REVOKE ALL ON FUNCTION public.configure_invoice_splits(UUID, UUID, public.split_mode, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.configure_invoice_splits(UUID, UUID, public.split_mode, JSONB) TO authenticated;

-- 10. RPC: Initiate Dynamic Direct UPI QR Payment Attempt (Strictly Non-Settling)
CREATE OR REPLACE FUNCTION public.initiate_upi_payment_attempt(
  p_restaurant_id UUID,
  p_invoice_id UUID,
  p_split_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.invoices%ROWTYPE;
  v_split public.invoice_splits%ROWTYPE;
  v_pay_settings public.restaurant_payment_settings%ROWTYPE;
  v_amount BIGINT;
  v_ref TEXT;
  v_uri TEXT;
  v_attempt public.payment_attempts%ROWTYPE;
BEGIN
  IF NOT (
    public.has_permission(p_restaurant_id, 'invoice.read')
    OR public.has_permission(p_restaurant_id, 'payment.confirm')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to initiate UPI QR payment request' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv FROM public.invoices WHERE id = p_invoice_id AND restaurant_id = p_restaurant_id;
  IF v_inv.id IS NULL OR v_inv.status IN ('DRAFT', 'VOID', 'CREDITED') THEN
    RAISE EXCEPTION 'Finalized invoice required to initiate UPI QR payment' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_pay_settings FROM public.restaurant_payment_settings WHERE restaurant_id = p_restaurant_id;
  IF v_pay_settings.id IS NULL OR NOT v_pay_settings.accept_upi THEN
    RAISE EXCEPTION 'Merchant UPI payments are not enabled in Payment Settings' USING ERRCODE = '22023';
  END IF;

  IF p_split_id IS NOT NULL THEN
    SELECT * INTO v_split FROM public.invoice_splits WHERE id = p_split_id AND invoice_id = p_invoice_id;
    IF v_split.id IS NULL THEN
      RAISE EXCEPTION 'Split allocation not found' USING ERRCODE = 'P0002';
    END IF;
    v_amount := GREATEST(0, v_split.allocated_total_paise - v_split.paid_paise);
  ELSE
    v_amount := GREATEST(0, v_inv.outstanding_paise);
  END IF;

  IF v_amount <= 0 THEN
    RAISE EXCEPTION 'No outstanding balance remains on target bill' USING ERRCODE = '22023';
  END IF;

  v_ref := regexp_replace(v_inv.invoice_number, '[^A-Za-z0-9-]', '', 'g') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_uri := public.day14_build_upi_uri(
    v_pay_settings.merchant_upi_id,
    v_pay_settings.merchant_payee_name,
    v_amount,
    v_ref,
    'Pay ' || v_inv.invoice_number
  );

  INSERT INTO public.payment_attempts (
    restaurant_id, invoice_id, split_id, method, amount_paise, transaction_ref, upi_uri,
    status, expires_at, initiated_by, notes
  )
  VALUES (
    p_restaurant_id, p_invoice_id, p_split_id, 'UPI', v_amount, v_ref, v_uri,
    'AWAITING_VERIFICATION', timezone('utc', now()) + interval '30 minutes', auth.uid(),
    NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  RETURNING * INTO v_attempt;

  RETURN to_jsonb(v_attempt);
END;
$$;

REVOKE ALL ON FUNCTION public.initiate_upi_payment_attempt(UUID, UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.initiate_upi_payment_attempt(UUID, UUID, UUID, TEXT) TO authenticated;

-- 11. RPC: Confirm & Record Authorized Payment (Cash, UPI with Manual Verification, Card Terminal, Other)
CREATE OR REPLACE FUNCTION public.confirm_invoice_payment(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv_id UUID := (p_payload->>'invoiceId')::uuid;
  v_split_id UUID := NULLIF(trim(COALESCE(p_payload->>'splitId', '')), '')::uuid;
  v_attempt_id UUID := NULLIF(trim(COALESCE(p_payload->>'attemptId', '')), '')::uuid;
  v_method public.payment_method := (p_payload->>'method')::public.payment_method;
  v_amount BIGINT := (p_payload->>'amountPaise')::bigint;
  v_cash_tendered BIGINT := (NULLIF(trim(COALESCE(p_payload->>'cashTenderedPaise', '')), ''))::bigint;
  v_reg_sess_id UUID := NULLIF(trim(COALESCE(p_payload->>'cashRegisterSessionId', '')), '')::uuid;
  v_ref TEXT := NULLIF(trim(COALESCE(p_payload->>'referenceNumber', '')), '');
  v_term_ref TEXT := NULLIF(trim(COALESCE(p_payload->>'externalTerminalRef', '')), '');
  v_notes TEXT := NULLIF(trim(COALESCE(p_payload->>'notes', '')), '');
  v_idem TEXT := NULLIF(trim(COALESCE(p_payload->>'idempotencyKey', '')), '');
  v_allow_overpay BOOLEAN := COALESCE((p_payload->>'recordUnexpectedOverpayment')::boolean, false);
  v_inv public.invoices%ROWTYPE;
  v_split public.invoice_splits%ROWTYPE;
  v_reg_sess public.cash_register_sessions%ROWTYPE;
  v_pay_settings public.restaurant_payment_settings%ROWTYPE;
  v_bill_settings public.billing_settings%ROWTYPE;
  v_existing public.payments%ROWTYPE;
  v_payment public.payments%ROWTYPE;
  v_applied_paise BIGINT;
  v_change_paise BIGINT := 0;
  v_overpay_delta BIGINT := 0;
  v_new_paid BIGINT;
  v_new_outstanding BIGINT;
  v_new_settlement public.invoice_settlement_status;
  v_new_inv_status public.invoice_status;
  v_reg_new_bal BIGINT;
BEGIN
  PERFORM set_config('app.billing_rpc', '1', true);

  IF NOT public.has_permission(p_restaurant_id, 'payment.confirm') THEN
    RAISE EXCEPTION 'Unauthorized to confirm payments' USING ERRCODE = '42501';
  END IF;

  IF v_amount IS NULL OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive' USING ERRCODE = '22023';
  END IF;

  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.payments
    WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem LIMIT 1;
    IF v_existing.id IS NOT NULL THEN
      SELECT * INTO v_inv FROM public.invoices WHERE id = v_existing.invoice_id;
      RETURN jsonb_build_object('payment', to_jsonb(v_existing), 'invoice', to_jsonb(v_inv), 'replayed', true);
    END IF;
  END IF;

  SELECT * INTO v_inv FROM public.invoices
  WHERE id = v_inv_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_inv.status IN ('DRAFT', 'VOID', 'CREDITED') THEN
    RAISE EXCEPTION 'Invoice % must be finalized before confirming payment', v_inv.invoice_number USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_pay_settings FROM public.restaurant_payment_settings WHERE restaurant_id = p_restaurant_id;
  SELECT * INTO v_bill_settings FROM public.billing_settings WHERE restaurant_id = p_restaurant_id;

  IF v_pay_settings.id IS NOT NULL THEN
    IF v_method = 'CASH' AND NOT v_pay_settings.accept_cash THEN
      RAISE EXCEPTION 'Cash payments are disabled for this restaurant' USING ERRCODE = '22023';
    ELSIF v_method = 'UPI' AND NOT v_pay_settings.accept_upi THEN
      RAISE EXCEPTION 'UPI payments are disabled for this restaurant' USING ERRCODE = '22023';
    ELSIF v_method = 'CARD' AND NOT v_pay_settings.accept_card THEN
      RAISE EXCEPTION 'Card payments are disabled for this restaurant' USING ERRCODE = '22023';
    ELSIF v_method = 'OTHER' AND NOT v_pay_settings.accept_other THEN
      RAISE EXCEPTION 'Other payment methods are disabled for this restaurant' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Check concurrent over-settlement safety
  IF v_inv.outstanding_paise <= 0 AND NOT v_allow_overpay THEN
    RAISE EXCEPTION 'Invoice % has already been settled in full', v_inv.invoice_number USING ERRCODE = '22023';
  END IF;

  IF v_amount > v_inv.outstanding_paise AND NOT v_allow_overpay THEN
    RAISE EXCEPTION 'Payment (% paise) exceeds outstanding balance (% paise). Enable unexpected overpayment reconciliation only when an extra bank credit occurred.',
      v_amount, v_inv.outstanding_paise USING ERRCODE = '22023';
  END IF;

  v_applied_paise := LEAST(v_amount, v_inv.outstanding_paise);
  v_overpay_delta := GREATEST(0, v_amount - v_applied_paise);

  IF v_method = 'CASH' THEN
    IF v_cash_tendered IS NOT NULL THEN
      IF v_cash_tendered < v_amount THEN
        RAISE EXCEPTION 'Cash tendered (% paise) cannot be less than payment amount (% paise)', v_cash_tendered, v_amount USING ERRCODE = '22023';
      END IF;
      v_change_paise := v_cash_tendered - v_amount;
    ELSE
      v_cash_tendered := v_amount;
    END IF;

    IF v_reg_sess_id IS NULL THEN
      SELECT id INTO v_reg_sess_id FROM public.cash_register_sessions
      WHERE restaurant_id = p_restaurant_id AND status = 'OPEN'
      ORDER BY opened_at DESC LIMIT 1;
    END IF;
    IF v_reg_sess_id IS NULL AND COALESCE(v_bill_settings.require_register_for_cash, false) THEN
      RAISE EXCEPTION 'Open a Cash Register session before confirming cash payments' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF v_split_id IS NOT NULL THEN
    SELECT * INTO v_split FROM public.invoice_splits
    WHERE id = v_split_id AND invoice_id = v_inv_id AND restaurant_id = p_restaurant_id FOR UPDATE;
    IF v_split.id IS NULL THEN
      RAISE EXCEPTION 'Invoice split record not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  INSERT INTO public.payments (
    restaurant_id, invoice_id, split_id, cash_register_session_id,
    method, status, amount_paise, cash_tendered_paise, change_given_paise,
    reference_number, external_terminal_ref, verification_source,
    notes, verified_by, verified_at, recorded_by, idempotency_key
  )
  VALUES (
    p_restaurant_id, v_inv_id, v_split_id, v_reg_sess_id,
    v_method, 'CONFIRMED', v_amount, v_cash_tendered, CASE WHEN v_method = 'CASH' THEN v_change_paise ELSE NULL END,
    v_ref, v_term_ref,
    CASE WHEN v_method = 'UPI' THEN 'CASHIER_MANUAL_UPI_CHECK' ELSE 'CASHIER_POS_TERMINAL' END,
    v_notes, auth.uid(), timezone('utc', now()), auth.uid(), v_idem
  )
  RETURNING * INTO v_payment;

  IF v_attempt_id IS NOT NULL THEN
    UPDATE public.payment_attempts
    SET status = 'CONFIRMED', verified_by = auth.uid(), verified_at = timezone('utc', now())
    WHERE id = v_attempt_id AND invoice_id = v_inv_id AND restaurant_id = p_restaurant_id;
  END IF;

  IF v_split_id IS NOT NULL THEN
    UPDATE public.invoice_splits
    SET
      paid_paise = paid_paise + v_applied_paise,
      status = CASE WHEN (paid_paise + v_applied_paise) >= allocated_total_paise THEN 'PAID' ELSE 'PARTIALLY_PAID' END
    WHERE id = v_split_id;
  END IF;

  -- Record CASH_SALE movement in linked open cash register session
  IF v_method = 'CASH' AND v_reg_sess_id IS NOT NULL THEN
    SELECT * INTO v_reg_sess FROM public.cash_register_sessions
    WHERE id = v_reg_sess_id AND restaurant_id = p_restaurant_id AND status = 'OPEN' FOR UPDATE;
    IF v_reg_sess.id IS NULL THEN
      RAISE EXCEPTION 'Target cash register session is not open' USING ERRCODE = '22023';
    END IF;

    v_reg_new_bal := v_reg_sess.expected_closing_paise + v_amount;
    UPDATE public.cash_register_sessions
    SET
      cash_sales_paise = cash_sales_paise + v_amount,
      expected_closing_paise = v_reg_new_bal,
      version = version + 1
    WHERE id = v_reg_sess.id;

    INSERT INTO public.cash_movements (
      restaurant_id, register_session_id, movement_kind, signed_amount_paise,
      balance_after_paise, payment_id, reason, recorded_by
    )
    VALUES (
      p_restaurant_id, v_reg_sess.id, 'CASH_SALE', v_amount, v_reg_new_bal,
      v_payment.id, 'Cash payment for ' || v_inv.invoice_number, auth.uid()
    );
  END IF;

  v_new_paid := v_inv.paid_paise + v_applied_paise;
  v_new_outstanding := GREATEST(0, v_inv.total_paise - v_new_paid);
  v_new_settlement := CASE
    WHEN v_new_outstanding = 0 THEN 'PAID'::public.invoice_settlement_status
    WHEN v_new_paid > 0 THEN 'PARTIALLY_PAID'::public.invoice_settlement_status
    ELSE 'UNPAID'::public.invoice_settlement_status
  END;
  v_new_inv_status := CASE
    WHEN v_new_outstanding = 0 THEN 'PAID'::public.invoice_status
    ELSE 'FINALIZED'::public.invoice_status
  END;

  UPDATE public.invoices
  SET
    paid_paise = v_new_paid,
    outstanding_paise = v_new_outstanding,
    overpayment_paise = overpayment_paise + v_overpay_delta,
    settlement_status = v_new_settlement,
    status = v_new_inv_status,
    paid_at = CASE WHEN v_new_outstanding = 0 THEN COALESCE(paid_at, timezone('utc', now())) ELSE paid_at END,
    version = version + 1
  WHERE id = v_inv_id
  RETURNING * INTO v_inv;

  IF v_new_outstanding = 0 AND v_inv.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET
      visit_count = visit_count + 1,
      total_spent_paise = total_spent_paise + v_inv.total_paise,
      last_visited_at = timezone('utc', now())
    WHERE id = v_inv.customer_id AND restaurant_id = p_restaurant_id;
  END IF;

  INSERT INTO public.billing_audit_logs (
    restaurant_id, event_type, invoice_id, payment_id, register_session_id, actor_user_id, payload
  )
  VALUES (
    p_restaurant_id, 'PAYMENT_CONFIRMED', v_inv_id, v_payment.id, v_reg_sess_id, auth.uid(),
    jsonb_build_object(
      'method', v_method, 'amountPaise', v_amount, 'appliedPaise', v_applied_paise,
      'overpaymentPaise', v_overpay_delta, 'referenceNumber', v_ref, 'changeGivenPaise', v_change_paise
    )
  );

  RETURN jsonb_build_object('payment', to_jsonb(v_payment), 'invoice', to_jsonb(v_inv), 'replayed', false);
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_invoice_payment(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_invoice_payment(UUID, JSONB) TO authenticated;

-- 12. Cash Register Sessions & Append-Only Movements
CREATE OR REPLACE FUNCTION public.open_cash_register_session(
  p_restaurant_id UUID,
  p_register_id UUID,
  p_opening_float_paise BIGINT DEFAULT 0,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_reg public.cash_registers%ROWTYPE;
  v_sess public.cash_register_sessions%ROWTYPE;
  v_float BIGINT := GREATEST(0, COALESCE(p_opening_float_paise, 0));
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'billing.register.manage') THEN
    RAISE EXCEPTION 'Unauthorized to open cash register session' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_reg FROM public.cash_registers
  WHERE id = p_register_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL AND is_active = true FOR UPDATE;
  IF v_reg.id IS NULL THEN
    RAISE EXCEPTION 'Active cash register not found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.cash_register_sessions (
    restaurant_id, register_id, cashier_user_id, status,
    opening_float_paise, expected_closing_paise, opening_notes
  )
  VALUES (
    p_restaurant_id, p_register_id, auth.uid(), 'OPEN', v_float, v_float,
    NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  RETURNING * INTO v_sess;

  INSERT INTO public.cash_movements (
    restaurant_id, register_session_id, movement_kind, signed_amount_paise,
    balance_after_paise, reason, recorded_by
  )
  VALUES (
    p_restaurant_id, v_sess.id, 'OPENING_FLOAT', v_float, v_float,
    COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), 'Shift opening cash float'), auth.uid()
  );

  INSERT INTO public.billing_audit_logs (restaurant_id, event_type, register_session_id, actor_user_id, payload)
  VALUES (p_restaurant_id, 'CASH_REGISTER_OPENED', v_sess.id, auth.uid(), jsonb_build_object('openingFloatPaise', v_float));

  RETURN to_jsonb(v_sess);
END;
$$;

REVOKE ALL ON FUNCTION public.open_cash_register_session(UUID, UUID, BIGINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_cash_register_session(UUID, UUID, BIGINT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_cash_register_movement(
  p_restaurant_id UUID,
  p_register_session_id UUID,
  p_movement_kind public.cash_movement_kind,
  p_amount_paise BIGINT,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sess public.cash_register_sessions%ROWTYPE;
  v_signed BIGINT;
  v_new_bal BIGINT;
  v_mov public.cash_movements%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'billing.register.manage') THEN
    RAISE EXCEPTION 'Unauthorized to record cash drawer movements' USING ERRCODE = '42501';
  END IF;

  IF p_movement_kind NOT IN ('CASH_IN', 'CASH_OUT') THEN
    RAISE EXCEPTION 'Manual cash drawer entries must be CASH_IN or CASH_OUT' USING ERRCODE = '22023';
  END IF;

  IF p_amount_paise IS NULL OR p_amount_paise <= 0 OR p_reason IS NULL OR char_length(trim(p_reason)) < 2 THEN
    RAISE EXCEPTION 'Positive amount and reason are required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_sess FROM public.cash_register_sessions
  WHERE id = p_register_session_id AND restaurant_id = p_restaurant_id AND status = 'OPEN' FOR UPDATE;
  IF v_sess.id IS NULL THEN
    RAISE EXCEPTION 'Open cash register session not found' USING ERRCODE = 'P0002';
  END IF;

  v_signed := CASE WHEN p_movement_kind = 'CASH_OUT' THEN -p_amount_paise ELSE p_amount_paise END;
  v_new_bal := v_sess.expected_closing_paise + v_signed;
  IF v_new_bal < 0 THEN
    RAISE EXCEPTION 'Cash OUT (% paise) exceeds expected cash in drawer (% paise)', p_amount_paise, v_sess.expected_closing_paise USING ERRCODE = '22023';
  END IF;

  UPDATE public.cash_register_sessions
  SET
    cash_in_paise = cash_in_paise + CASE WHEN p_movement_kind = 'CASH_IN' THEN p_amount_paise ELSE 0 END,
    cash_out_paise = cash_out_paise + CASE WHEN p_movement_kind = 'CASH_OUT' THEN p_amount_paise ELSE 0 END,
    expected_closing_paise = v_new_bal,
    version = version + 1
  WHERE id = v_sess.id;

  INSERT INTO public.cash_movements (
    restaurant_id, register_session_id, movement_kind, signed_amount_paise, balance_after_paise, reason, recorded_by
  )
  VALUES (p_restaurant_id, v_sess.id, p_movement_kind, v_signed, v_new_bal, trim(p_reason), auth.uid())
  RETURNING * INTO v_mov;

  RETURN to_jsonb(v_mov);
END;
$$;

REVOKE ALL ON FUNCTION public.record_cash_register_movement(UUID, UUID, public.cash_movement_kind, BIGINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_cash_register_movement(UUID, UUID, public.cash_movement_kind, BIGINT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.close_cash_register_session(
  p_restaurant_id UUID,
  p_register_session_id UUID,
  p_counted_closing_paise BIGINT,
  p_closing_notes TEXT DEFAULT NULL,
  p_mark_manager_reviewed BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sess public.cash_register_sessions%ROWTYPE;
  v_discrepancy BIGINT;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'billing.register.manage') THEN
    RAISE EXCEPTION 'Unauthorized to close cash register' USING ERRCODE = '42501';
  END IF;

  IF p_counted_closing_paise IS NULL OR p_counted_closing_paise < 0 THEN
    RAISE EXCEPTION 'Counted closing balance cannot be negative' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_sess FROM public.cash_register_sessions
  WHERE id = p_register_session_id AND restaurant_id = p_restaurant_id AND status = 'OPEN' FOR UPDATE;
  IF v_sess.id IS NULL THEN
    RAISE EXCEPTION 'Open cash register session not found' USING ERRCODE = 'P0002';
  END IF;

  v_discrepancy := p_counted_closing_paise - v_sess.expected_closing_paise;

  UPDATE public.cash_register_sessions
  SET
    status = 'CLOSED',
    counted_closing_paise = p_counted_closing_paise,
    discrepancy_paise = v_discrepancy,
    closing_notes = NULLIF(trim(COALESCE(p_closing_notes, '')), ''),
    closed_at = timezone('utc', now()),
    closed_by = auth.uid(),
    manager_reviewed_by = CASE WHEN p_mark_manager_reviewed AND public.has_permission(p_restaurant_id, 'billing.refund.approve') THEN auth.uid() ELSE NULL END,
    manager_reviewed_at = CASE WHEN p_mark_manager_reviewed AND public.has_permission(p_restaurant_id, 'billing.refund.approve') THEN timezone('utc', now()) ELSE NULL END,
    version = version + 1
  WHERE id = v_sess.id
  RETURNING * INTO v_sess;

  INSERT INTO public.cash_movements (
    restaurant_id, register_session_id, movement_kind, signed_amount_paise, balance_after_paise, reason, recorded_by
  )
  VALUES (
    p_restaurant_id, v_sess.id, 'CLOSING_COUNT', 0, p_counted_closing_paise,
    COALESCE(NULLIF(trim(COALESCE(p_closing_notes, '')), ''), 'Register shift closing count'), auth.uid()
  );

  INSERT INTO public.billing_audit_logs (restaurant_id, event_type, register_session_id, actor_user_id, payload)
  VALUES (
    p_restaurant_id, 'CASH_REGISTER_CLOSED', v_sess.id, auth.uid(),
    jsonb_build_object('expectedPaise', v_sess.expected_closing_paise, 'countedPaise', p_counted_closing_paise, 'discrepancyPaise', v_discrepancy)
  );

  RETURN to_jsonb(v_sess);
END;
$$;

REVOKE ALL ON FUNCTION public.close_cash_register_session(UUID, UUID, BIGINT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_cash_register_session(UUID, UUID, BIGINT, TEXT, BOOLEAN) TO authenticated;

-- 13. RPC: Refunds & Credit Notes (Never Returns Consumed Ingredients to Inventory)
CREATE OR REPLACE FUNCTION public.record_refund_and_credit_note(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_action TEXT := upper(trim(COALESCE(p_payload->>'action', 'CONFIRM'))); -- REQUEST | APPROVE | CONFIRM | REJECT
  v_refund_id UUID := NULLIF(trim(COALESCE(p_payload->>'refundId', '')), '')::uuid;
  v_inv_id UUID := NULLIF(trim(COALESCE(p_payload->>'invoiceId', '')), '')::uuid;
  v_pay_id UUID := NULLIF(trim(COALESCE(p_payload->>'paymentId', '')), '')::uuid;
  v_amount BIGINT := (NULLIF(trim(COALESCE(p_payload->>'amountPaise', '')), ''))::bigint;
  v_reason TEXT := NULLIF(trim(COALESCE(p_payload->>'reason', '')), '');
  v_ext_ref TEXT := NULLIF(trim(COALESCE(p_payload->>'externalRefundRef', '')), '');
  v_issue_cn BOOLEAN := COALESCE((p_payload->>'issueCreditNote')::boolean, true);
  v_idem TEXT := NULLIF(trim(COALESCE(p_payload->>'idempotencyKey', '')), '');
  v_reg_sess_id UUID := NULLIF(trim(COALESCE(p_payload->>'cashRegisterSessionId', '')), '')::uuid;
  v_inv public.invoices%ROWTYPE;
  v_pay public.payments%ROWTYPE;
  v_refund public.refunds%ROWTYPE;
  v_cn public.credit_notes%ROWTYPE;
  v_reg public.cash_register_sessions%ROWTYPE;
  v_seq BIGINT;
  v_refund_num TEXT;
  v_cn_num TEXT;
  v_eligible BIGINT;
  v_cn_sub BIGINT := 0;
  v_cn_cgst BIGINT := 0;
  v_cn_sgst BIGINT := 0;
  v_cn_igst BIGINT := 0;
  v_cn_tax BIGINT := 0;
  v_reg_bal BIGINT;
BEGIN
  PERFORM set_config('app.billing_rpc', '1', true);

  IF v_action = 'REQUEST' THEN
    IF NOT public.has_permission(p_restaurant_id, 'billing.refund.create') THEN
      RAISE EXCEPTION 'Unauthorized to request refund' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT public.has_permission(p_restaurant_id, 'billing.refund.approve') THEN
      RAISE EXCEPTION 'Manager or Admin approval required to confirm or reject refunds' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_refund_id IS NOT NULL THEN
    SELECT * INTO v_refund FROM public.refunds WHERE id = v_refund_id AND restaurant_id = p_restaurant_id FOR UPDATE;
    IF v_refund.id IS NULL THEN
      RAISE EXCEPTION 'Refund request not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_refund.status <> 'PENDING_APPROVAL' THEN
      RAISE EXCEPTION 'Refund is already %', v_refund.status USING ERRCODE = '22023';
    END IF;
    IF v_action = 'REJECT' THEN
      UPDATE public.refunds SET status = 'REJECTED', approved_by = auth.uid(), approved_at = timezone('utc', now()) WHERE id = v_refund.id RETURNING * INTO v_refund;
      RETURN jsonb_build_object('refund', to_jsonb(v_refund));
    END IF;
    v_inv_id := v_refund.invoice_id;
    v_pay_id := v_refund.payment_id;
    v_amount := v_refund.amount_paise;
    v_reason := v_refund.reason;
  END IF;

  IF v_idem IS NOT NULL AND v_refund_id IS NULL THEN
    SELECT * INTO v_refund FROM public.refunds WHERE restaurant_id = p_restaurant_id AND idempotency_key = v_idem LIMIT 1;
    IF v_refund.id IS NOT NULL THEN
      RETURN jsonb_build_object('refund', to_jsonb(v_refund), 'replayed', true);
    END IF;
  END IF;

  SELECT * INTO v_inv FROM public.invoices WHERE id = v_inv_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  SELECT * INTO v_pay FROM public.payments WHERE id = v_pay_id AND invoice_id = v_inv_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_inv.id IS NULL OR v_pay.id IS NULL THEN
    RAISE EXCEPTION 'Invoice or payment record not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_pay.status::text NOT IN ('VERIFIED', 'CONFIRMED', 'PARTIALLY_REFUNDED') THEN
    RAISE EXCEPTION 'Only confirmed payments can be refunded' USING ERRCODE = '22023';
  END IF;

  v_eligible := GREATEST(0, v_pay.amount_paise - v_pay.refunded_paise);
  IF v_amount IS NULL OR v_amount <= 0 OR v_amount > v_eligible THEN
    RAISE EXCEPTION 'Refund amount (% paise) exceeds remaining refundable payment balance (% paise)', COALESCE(v_amount, 0), v_eligible
      USING ERRCODE = '22023';
  END IF;

  IF v_refund.id IS NULL THEN
    INSERT INTO public.invoice_counters (restaurant_id, financial_year_code, last_refund_seq)
    VALUES (p_restaurant_id, v_inv.financial_year_code, 1)
    ON CONFLICT (restaurant_id, financial_year_code)
    DO UPDATE SET last_refund_seq = public.invoice_counters.last_refund_seq + 1
    RETURNING last_refund_seq INTO v_seq;

    v_refund_num := 'RFD/' || v_inv.financial_year_code || '/' || lpad(v_seq::text, 6, '0');

    INSERT INTO public.refunds (
      restaurant_id, invoice_id, payment_id, register_session_id,
      refund_number, method, amount_paise, reason, status,
      external_refund_ref, requested_by, approved_by, approved_at, confirmed_at, idempotency_key
    )
    VALUES (
      p_restaurant_id, v_inv.id, v_pay.id, v_reg_sess_id, v_refund_num, v_pay.method, v_amount,
      COALESCE(v_reason, 'Authorized refund'),
      CASE WHEN v_action = 'REQUEST' THEN 'PENDING_APPROVAL'::public.refund_status ELSE 'CONFIRMED'::public.refund_status END,
      v_ext_ref, auth.uid(),
      CASE WHEN v_action <> 'REQUEST' THEN auth.uid() ELSE NULL END,
      CASE WHEN v_action <> 'REQUEST' THEN timezone('utc', now()) ELSE NULL END,
      CASE WHEN v_action <> 'REQUEST' THEN timezone('utc', now()) ELSE NULL END,
      v_idem
    )
    RETURNING * INTO v_refund;
  ELSE
    UPDATE public.refunds
    SET
      status = 'CONFIRMED',
      approved_by = auth.uid(),
      approved_at = timezone('utc', now()),
      confirmed_at = timezone('utc', now()),
      external_refund_ref = COALESCE(v_ext_ref, external_refund_ref)
    WHERE id = v_refund.id
    RETURNING * INTO v_refund;
  END IF;

  IF v_refund.status = 'CONFIRMED' THEN
    UPDATE public.payments
    SET
      refunded_paise = refunded_paise + v_amount,
      status = CASE WHEN (refunded_paise + v_amount) >= amount_paise THEN 'REFUNDED'::public.payment_status ELSE 'PARTIALLY_REFUNDED'::public.payment_status END
    WHERE id = v_pay.id;

    UPDATE public.invoices
    SET
      refunded_paise = refunded_paise + v_amount,
      settlement_status = CASE
        WHEN (refunded_paise + v_amount) >= paid_paise THEN 'REFUNDED'::public.invoice_settlement_status
        ELSE 'PARTIALLY_REFUNDED'::public.invoice_settlement_status
      END,
      status = CASE
        WHEN (refunded_paise + v_amount) >= total_paise THEN 'CREDITED'::public.invoice_status
        ELSE status
      END,
      version = version + 1
    WHERE id = v_inv.id
    RETURNING * INTO v_inv;

    IF v_pay.method = 'CASH' THEN
      v_reg_sess_id := COALESCE(v_reg_sess_id, v_pay.cash_register_session_id, (SELECT id FROM public.cash_register_sessions WHERE restaurant_id = p_restaurant_id AND status = 'OPEN' ORDER BY opened_at DESC LIMIT 1));
      IF v_reg_sess_id IS NOT NULL THEN
        SELECT * INTO v_reg FROM public.cash_register_sessions WHERE id = v_reg_sess_id AND status = 'OPEN' FOR UPDATE;
        IF v_reg.id IS NOT NULL THEN
          v_reg_bal := v_reg.expected_closing_paise - v_amount;
          UPDATE public.cash_register_sessions
          SET cash_refunds_paise = cash_refunds_paise + v_amount, expected_closing_paise = v_reg_bal, version = version + 1
          WHERE id = v_reg.id;
          INSERT INTO public.cash_movements (
            restaurant_id, register_session_id, movement_kind, signed_amount_paise, balance_after_paise,
            refund_id, reason, recorded_by
          )
          VALUES (
            p_restaurant_id, v_reg.id, 'CASH_REFUND', -v_amount, v_reg_bal,
            v_refund.id, 'Cash refund ' || v_refund.refund_number, auth.uid()
          );
        END IF;
      END IF;
    END IF;

    IF v_issue_cn THEN
      INSERT INTO public.invoice_counters (restaurant_id, financial_year_code, last_credit_note_seq)
      VALUES (p_restaurant_id, v_inv.financial_year_code, 1)
      ON CONFLICT (restaurant_id, financial_year_code)
      DO UPDATE SET last_credit_note_seq = public.invoice_counters.last_credit_note_seq + 1
      RETURNING last_credit_note_seq INTO v_seq;

      v_cn_num := 'CN/' || v_inv.financial_year_code || '/' || lpad(v_seq::text, 6, '0');
      IF v_inv.total_paise > 0 THEN
        v_cn_cgst := round((v_inv.cgst_total_paise::numeric * v_amount::numeric) / v_inv.total_paise::numeric)::bigint;
        v_cn_sgst := round((v_inv.sgst_total_paise::numeric * v_amount::numeric) / v_inv.total_paise::numeric)::bigint;
        v_cn_igst := round((v_inv.igst_total_paise::numeric * v_amount::numeric) / v_inv.total_paise::numeric)::bigint;
        v_cn_tax := v_cn_cgst + v_cn_sgst + v_cn_igst;
        v_cn_sub := GREATEST(0, v_amount - v_cn_tax);
      END IF;

      INSERT INTO public.credit_notes (
        restaurant_id, invoice_id, refund_id, credit_note_number, financial_year_code,
        reason, subtotal_paise, cgst_paise, sgst_paise, igst_paise, tax_total_paise, total_paise, issued_by
      )
      VALUES (
        p_restaurant_id, v_inv.id, v_refund.id, v_cn_num, v_inv.financial_year_code,
        COALESCE(v_reason, 'Refund credit adjustment'), v_cn_sub, v_cn_cgst, v_cn_sgst, v_cn_igst, v_cn_tax, v_amount, auth.uid()
      )
      RETURNING * INTO v_cn;
    END IF;

    INSERT INTO public.billing_audit_logs (
      restaurant_id, event_type, invoice_id, payment_id, refund_id, actor_user_id, payload
    )
    VALUES (
      p_restaurant_id, 'REFUND_CONFIRMED', v_inv.id, v_pay.id, v_refund.id, auth.uid(),
      jsonb_build_object('refundNumber', v_refund.refund_number, 'amountPaise', v_amount, 'creditNoteNumber', v_cn.credit_note_number)
    );
  END IF;

  RETURN jsonb_build_object('refund', to_jsonb(v_refund), 'creditNote', to_jsonb(v_cn), 'invoice', to_jsonb(v_inv));
END;
$$;

REVOKE ALL ON FUNCTION public.record_refund_and_credit_note(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_refund_and_credit_note(UUID, JSONB) TO authenticated;

-- 14. RPC: Reprints, Dining Session Closure (Settlement-Aware), Customers, Payment & Billing Settings
CREATE OR REPLACE FUNCTION public.record_invoice_reprint(
  p_restaurant_id UUID,
  p_invoice_id UUID,
  p_format public.receipt_print_format DEFAULT '80mm'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.invoices%ROWTYPE;
BEGIN
  PERFORM set_config('app.billing_rpc', '1', true);
  IF NOT public.has_permission(p_restaurant_id, 'invoice.read') THEN
    RAISE EXCEPTION 'Unauthorized to print invoices' USING ERRCODE = '42501';
  END IF;

  UPDATE public.invoices
  SET reprint_count = reprint_count + 1, last_printed_at = timezone('utc', now()), version = version + 1
  WHERE id = p_invoice_id AND restaurant_id = p_restaurant_id
  RETURNING * INTO v_inv;
  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.billing_audit_logs (restaurant_id, event_type, invoice_id, actor_user_id, payload)
  VALUES (p_restaurant_id, 'INVOICE_REPRINTED', v_inv.id, auth.uid(), jsonb_build_object('format', p_format, 'reprintCount', v_inv.reprint_count));

  RETURN to_jsonb(v_inv);
END;
$$;

REVOKE ALL ON FUNCTION public.record_invoice_reprint(UUID, UUID, public.receipt_print_format) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_invoice_reprint(UUID, UUID, public.receipt_print_format) TO authenticated;

CREATE OR REPLACE FUNCTION public.regenerate_invoice_receipt_link(
  p_restaurant_id UUID,
  p_invoice_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.invoices%ROWTYPE;
  v_bs public.billing_settings%ROWTYPE;
  v_raw TEXT;
  v_hash TEXT;
  v_exp TIMESTAMPTZ;
BEGIN
  PERFORM set_config('app.billing_rpc', '1', true);
  IF NOT public.has_permission(p_restaurant_id, 'invoice.read') THEN
    RAISE EXCEPTION 'Unauthorized to share digital receipts' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv FROM public.invoices WHERE id = p_invoice_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_inv.id IS NULL OR v_inv.status IN ('DRAFT', 'VOID') THEN
    RAISE EXCEPTION 'Finalized invoice required to share a digital receipt link' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_bs FROM public.billing_settings WHERE restaurant_id = p_restaurant_id;
  v_raw := encode(gen_random_bytes(24), 'hex');
  v_hash := encode(digest(v_raw, 'sha256'), 'hex');
  v_exp := timezone('utc', now()) + make_interval(hours => COALESCE(v_bs.receipt_link_ttl_hours, 72));

  UPDATE public.invoices
  SET public_receipt_token_hash = v_hash, public_receipt_expires_at = v_exp, version = version + 1
  WHERE id = v_inv.id;

  INSERT INTO public.billing_audit_logs (restaurant_id, event_type, invoice_id, actor_user_id, payload)
  VALUES (p_restaurant_id, 'RECEIPT_LINK_ISSUED', v_inv.id, auth.uid(), jsonb_build_object('expiresAt', v_exp));

  RETURN jsonb_build_object('receiptToken', v_raw, 'expiresAt', v_exp);
END;
$$;

REVOKE ALL ON FUNCTION public.regenerate_invoice_receipt_link(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.regenerate_invoice_receipt_link(UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.close_settled_dining_session(
  p_restaurant_id UUID,
  p_session_id UUID,
  p_release_table_status public.table_status DEFAULT 'CLEANING',
  p_override_unpaid BOOLEAN DEFAULT false,
  p_override_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_bill_settings public.billing_settings%ROWTYPE;
  v_unpaid_count INTEGER := 0;
  v_unbilled_items INTEGER := 0;
BEGIN
  SELECT * INTO v_session FROM public.table_sessions
  WHERE id = p_session_id AND restaurant_id = p_restaurant_id FOR UPDATE;
  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Dining session not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_bill_settings FROM public.billing_settings WHERE restaurant_id = p_restaurant_id;

  SELECT count(*) INTO v_unpaid_count
  FROM public.invoices
  WHERE restaurant_id = p_restaurant_id
    AND session_id = p_session_id
    AND status::text NOT IN ('VOID', 'CREDITED')
    AND outstanding_paise > 0;

  SELECT count(*) INTO v_unbilled_items
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE o.restaurant_id = p_restaurant_id
    AND o.session_id = p_session_id
    AND o.status IN ('ACCEPTED', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED')
    AND oi.quantity > COALESCE((
      SELECT SUM(ii.quantity) FROM public.invoice_items ii
      JOIN public.invoices inv ON inv.id = ii.invoice_id
      WHERE ii.order_item_id = oi.id AND inv.status::text NOT IN ('VOID', 'CREDITED')
    ), 0);

  IF (v_unpaid_count > 0 OR v_unbilled_items > 0) THEN
    IF NOT p_override_unpaid
       OR NOT COALESCE(v_bill_settings.allow_session_close_with_unpaid_override, false)
       OR NOT public.has_permission(p_restaurant_id, 'billing.invoice.void')
       OR p_override_reason IS NULL OR char_length(trim(p_override_reason)) < 5 THEN
      RAISE EXCEPTION 'Session has % unpaid invoice(s) and % unbilled item(s). Settle all bills first or provide an authorized override reason.',
        v_unpaid_count, v_unbilled_items USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.billing_audit_logs (restaurant_id, event_type, actor_user_id, payload)
    VALUES (
      p_restaurant_id, 'SESSION_CLOSED_UNPAID_OVERRIDE', auth.uid(),
      jsonb_build_object('sessionId', p_session_id, 'unpaidInvoices', v_unpaid_count, 'unbilledItems', v_unbilled_items, 'reason', trim(p_override_reason))
    );
  END IF;

  RETURN public.close_table_session(
    p_restaurant_id,
    p_session_id,
    p_release_table_status,
    COALESCE(NULLIF(trim(COALESCE(p_override_reason, '')), ''), 'Settled via Billing Studio')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.close_settled_dining_session(UUID, UUID, public.table_status, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_settled_dining_session(UUID, UUID, public.table_status, BOOLEAN, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_customer_record(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_name TEXT := trim(COALESCE(p_payload->>'fullName', ''));
  v_cust public.customers%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'customer.manage') THEN
    RAISE EXCEPTION 'Unauthorized to manage customer records' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_name) < 1 THEN
    RAISE EXCEPTION 'Customer name is required' USING ERRCODE = '22023';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.customers (
      restaurant_id, full_name, phone, email, gstin, notes, consent_marketing
    )
    VALUES (
      p_restaurant_id, v_name,
      NULLIF(trim(COALESCE(p_payload->>'phone', '')), ''),
      NULLIF(trim(COALESCE(p_payload->>'email', '')), ''),
      NULLIF(upper(trim(COALESCE(p_payload->>'gstin', ''))), ''),
      NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      COALESCE((p_payload->>'consentMarketing')::boolean, false)
    )
    RETURNING * INTO v_cust;
  ELSE
    UPDATE public.customers
    SET
      full_name = v_name,
      phone = NULLIF(trim(COALESCE(p_payload->>'phone', '')), ''),
      email = NULLIF(trim(COALESCE(p_payload->>'email', '')), ''),
      gstin = NULLIF(upper(trim(COALESCE(p_payload->>'gstin', ''))), ''),
      notes = NULLIF(trim(COALESCE(p_payload->>'notes', '')), ''),
      consent_marketing = COALESCE((p_payload->>'consentMarketing')::boolean, consent_marketing)
    WHERE id = v_id AND restaurant_id = p_restaurant_id AND deleted_at IS NULL
    RETURNING * INTO v_cust;
  END IF;

  RETURN to_jsonb(v_cust);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_customer_record(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_customer_record(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_restaurant_payment_settings_secure(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_upi_id TEXT := lower(trim(COALESCE(p_payload->>'merchantUpiId', '')));
  v_payee TEXT := trim(COALESCE(p_payload->>'merchantPayeeName', ''));
  v_accept_upi BOOLEAN := COALESCE((p_payload->>'acceptUpi')::boolean, true);
  v_accept_cash BOOLEAN := COALESCE((p_payload->>'acceptCash')::boolean, true);
  v_accept_card BOOLEAN := COALESCE((p_payload->>'acceptCard')::boolean, true);
  v_accept_other BOOLEAN := COALESCE((p_payload->>'acceptOther')::boolean, false);
  v_other_label TEXT := NULLIF(trim(COALESCE(p_payload->>'otherMethodLabel', '')), '');
  v_def_method TEXT := upper(trim(COALESCE(p_payload->>'defaultPaymentMethod', 'UPI')));
  v_instr TEXT := NULLIF(trim(COALESCE(p_payload->>'paymentInstructions', '')), '');
  v_confirm BOOLEAN := COALESCE((p_payload->>'confirmDestinationOwnership')::boolean, false);
  v_existing public.restaurant_payment_settings%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'payment.settings.manage') THEN
    RAISE EXCEPTION 'Only authorized restaurant administrators may update merchant payment destinations' USING ERRCODE = '42501';
  END IF;

  IF v_accept_upi THEN
    IF v_upi_id !~ '^[a-zA-Z0-9._-]{2,128}@[a-zA-Z]{2,64}$' THEN
      RAISE EXCEPTION 'Invalid merchant UPI VPA format (expected handle@bank). Syntax validation does not verify bank ownership.' USING ERRCODE = '22023';
    END IF;
    IF char_length(v_payee) < 2 THEN
      RAISE EXCEPTION 'Merchant payee display name is required' USING ERRCODE = '22023';
    END IF;
    IF NOT v_confirm THEN
      RAISE EXCEPTION 'Confirm that you control the configured merchant UPI ID before saving payment settings' USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT * INTO v_existing FROM public.restaurant_payment_settings WHERE restaurant_id = p_restaurant_id;

  IF v_existing.id IS NULL THEN
    INSERT INTO public.restaurant_payment_settings (
      restaurant_id, merchant_upi_id, merchant_payee_name,
      accept_cash, accept_upi, accept_card, accept_other,
      other_method_label, default_payment_method, payment_instructions,
      updated_by, upi_confirmed_by, upi_confirmed_at
    )
    VALUES (
      p_restaurant_id, COALESCE(NULLIF(v_upi_id, ''), 'not-configured@upi'), COALESCE(NULLIF(v_payee, ''), 'Restaurant'),
      v_accept_cash, v_accept_upi, v_accept_card, v_accept_other,
      v_other_label, v_def_method, v_instr,
      auth.uid(), CASE WHEN v_accept_upi THEN auth.uid() ELSE NULL END, CASE WHEN v_accept_upi THEN timezone('utc', now()) ELSE NULL END
    )
    RETURNING * INTO v_existing;
  ELSE
    UPDATE public.restaurant_payment_settings
    SET
      merchant_upi_id = COALESCE(NULLIF(v_upi_id, ''), merchant_upi_id),
      merchant_payee_name = COALESCE(NULLIF(v_payee, ''), merchant_payee_name),
      accept_cash = v_accept_cash,
      accept_upi = v_accept_upi,
      accept_card = v_accept_card,
      accept_other = v_accept_other,
      other_method_label = v_other_label,
      default_payment_method = v_def_method,
      payment_instructions = v_instr,
      updated_by = auth.uid(),
      upi_confirmed_by = CASE WHEN v_accept_upi THEN auth.uid() ELSE upi_confirmed_by END,
      upi_confirmed_at = CASE WHEN v_accept_upi THEN timezone('utc', now()) ELSE upi_confirmed_at END,
      version = version + 1
    WHERE id = v_existing.id
    RETURNING * INTO v_existing;
  END IF;

  INSERT INTO public.billing_audit_logs (restaurant_id, event_type, actor_user_id, payload)
  VALUES (
    p_restaurant_id, 'PAYMENT_SETTINGS_UPDATED', auth.uid(),
    jsonb_build_object('merchantUpiId', v_existing.merchant_upi_id, 'acceptUpi', v_accept_upi, 'acceptCash', v_accept_cash, 'acceptCard', v_accept_card)
  );

  RETURN to_jsonb(v_existing);
END;
$$;

REVOKE ALL ON FUNCTION public.update_restaurant_payment_settings_secure(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_restaurant_payment_settings_secure(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_billing_settings(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_bs public.billing_settings%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'billing.settings.manage') THEN
    RAISE EXCEPTION 'Unauthorized to update billing configuration' USING ERRCODE = '42501';
  END IF;

  PERFORM public.day14_ensure_restaurant_billing_defaults(p_restaurant_id);

  UPDATE public.billing_settings
  SET
    max_cashier_discount_pct = COALESCE((p_payload->>'maxCashierDiscountPct')::numeric, max_cashier_discount_pct),
    max_cashier_discount_paise = COALESCE((p_payload->>'maxCashierDiscountPaise')::bigint, max_cashier_discount_paise),
    require_manager_approval_above_limit = COALESCE((p_payload->>'requireManagerApprovalAboveLimit')::boolean, require_manager_approval_above_limit),
    require_register_for_cash = COALESCE((p_payload->>'requireRegisterForCash')::boolean, require_register_for_cash),
    auto_lock_session_on_finalize = COALESCE((p_payload->>'autoLockSessionOnFinalize')::boolean, auto_lock_session_on_finalize),
    allow_partial_session_invoices = COALESCE((p_payload->>'allowPartialSessionInvoices')::boolean, allow_partial_session_invoices),
    allow_session_close_with_unpaid_override = COALESCE((p_payload->>'allowSessionCloseWithUnpaidOverride')::boolean, allow_session_close_with_unpaid_override),
    default_print_format = COALESCE(NULLIF(trim(COALESCE(p_payload->>'defaultPrintFormat', '')), ''), default_print_format::text)::public.receipt_print_format,
    enable_counter_pos = COALESCE((p_payload->>'enableCounterPos')::boolean, enable_counter_pos),
    enable_takeaway_pos = COALESCE((p_payload->>'enableTakeawayPos')::boolean, enable_takeaway_pos),
    receipt_link_ttl_hours = COALESCE((p_payload->>'receiptLinkTtlHours')::integer, receipt_link_ttl_hours),
    version = version + 1
  WHERE restaurant_id = p_restaurant_id
  RETURNING * INTO v_bs;

  UPDATE public.restaurants
  SET
    state_name = COALESCE(NULLIF(trim(COALESCE(p_payload->>'stateName', '')), ''), state_name),
    state_code = COALESCE(NULLIF(trim(COALESCE(p_payload->>'stateCode', '')), ''), state_code)
  WHERE id = p_restaurant_id;

  UPDATE public.restaurant_settings
  SET
    financial_year_code = COALESCE(NULLIF(trim(COALESCE(p_payload->>'financialYearCode', '')), ''), financial_year_code),
    invoice_rounding_mode = COALESCE(NULLIF(trim(COALESCE(p_payload->>'invoiceRoundingMode', '')), ''), invoice_rounding_mode),
    default_hsn_sac = COALESCE(NULLIF(trim(COALESCE(p_payload->>'defaultHsnSac', '')), ''), default_hsn_sac)
  WHERE restaurant_id = p_restaurant_id;

  RETURN to_jsonb(v_bs);
END;
$$;

REVOKE ALL ON FUNCTION public.update_billing_settings(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_billing_settings(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_receipt_template(
  p_restaurant_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_fmt public.receipt_print_format := COALESCE(NULLIF(trim(COALESCE(p_payload->>'format', '')), ''), '80mm')::public.receipt_print_format;
  v_tpl public.receipt_templates%ROWTYPE;
BEGIN
  IF NOT public.has_permission(p_restaurant_id, 'billing.settings.manage') THEN
    RAISE EXCEPTION 'Unauthorized to update receipt templates' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.receipt_templates (
    restaurant_id, name, format, header_text, footer_text,
    show_logo, show_gstin, show_hsn_sac, show_cashier_name, show_table_label, show_upi_qr_when_unpaid, is_default
  )
  VALUES (
    p_restaurant_id,
    COALESCE(NULLIF(trim(COALESCE(p_payload->>'name', '')), ''), v_fmt::text || ' Receipt'),
    v_fmt,
    NULLIF(trim(COALESCE(p_payload->>'headerText', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'footerText', '')), ''),
    COALESCE((p_payload->>'showLogo')::boolean, true),
    COALESCE((p_payload->>'showGstin')::boolean, true),
    COALESCE((p_payload->>'showHsnSac')::boolean, true),
    COALESCE((p_payload->>'showCashierName')::boolean, true),
    COALESCE((p_payload->>'showTableLabel')::boolean, true),
    COALESCE((p_payload->>'showUpiQrWhenUnpaid')::boolean, true),
    COALESCE((p_payload->>'isDefault')::boolean, false)
  )
  ON CONFLICT (restaurant_id, format)
  DO UPDATE SET
    name = EXCLUDED.name,
    header_text = EXCLUDED.header_text,
    footer_text = EXCLUDED.footer_text,
    show_logo = EXCLUDED.show_logo,
    show_gstin = EXCLUDED.show_gstin,
    show_hsn_sac = EXCLUDED.show_hsn_sac,
    show_cashier_name = EXCLUDED.show_cashier_name,
    show_table_label = EXCLUDED.show_table_label,
    show_upi_qr_when_unpaid = EXCLUDED.show_upi_qr_when_unpaid,
    is_default = EXCLUDED.is_default
  RETURNING * INTO v_tpl;

  RETURN to_jsonb(v_tpl);
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_receipt_template(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_receipt_template(UUID, JSONB) TO authenticated;

-- 15. Public Edge-Function Scoped Customer Bill & Expiring Digital Receipt Lookups
CREATE OR REPLACE FUNCTION public.get_customer_session_bill_preview(
  p_qr_token TEXT,
  p_cred_token TEXT,
  p_client_ip_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_qr_hash TEXT;
  v_cred_hash TEXT;
  v_cred public.dining_session_credentials%ROWTYPE;
  v_inv public.invoices%ROWTYPE;
  v_items JSONB;
  v_taxes JSONB;
  v_orders_est BIGINT := 0;
  v_tax_est BIGINT := 0;
BEGIN
  IF p_qr_token IS NULL OR p_cred_token IS NULL THEN
    RAISE EXCEPTION 'SESSION_INVALID: Valid QR and session credential required' USING ERRCODE = '42501';
  END IF;

  v_qr_hash := encode(digest(trim(p_qr_token), 'sha256'), 'hex');
  v_cred_hash := encode(digest(trim(p_cred_token), 'sha256'), 'hex');

  SELECT dsc.* INTO v_cred
  FROM public.dining_session_credentials dsc
  JOIN public.table_qr_codes qr ON qr.id = dsc.qr_code_id
  WHERE dsc.token_hash = v_cred_hash
    AND qr.token_hash = v_qr_hash
    AND dsc.revoked_at IS NULL
    AND dsc.expires_at > timezone('utc', now());

  IF v_cred.id IS NULL THEN
    RAISE EXCEPTION 'SESSION_EXPIRED: Dining session expired or revoked' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM public.invoices
  WHERE restaurant_id = v_cred.restaurant_id
    AND session_id = v_cred.session_id
    AND status::text IN ('FINALIZED', 'PAYMENT_PENDING', 'PAID', 'ISSUED')
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_inv.id IS NULL THEN
    SELECT COALESCE(SUM(o.subtotal_paise), 0), COALESCE(SUM(o.estimated_tax_paise), 0)
    INTO v_orders_est, v_tax_est
    FROM public.orders o
    WHERE o.restaurant_id = v_cred.restaurant_id
      AND o.session_id = v_cred.session_id
      AND o.status NOT IN ('REJECTED', 'CANCELLED');

    RETURN jsonb_build_object(
      'hasFinalizedInvoice', false,
      'estimatedSubtotalPaise', v_orders_est,
      'estimatedTaxPaise', v_tax_est,
      'estimatedTotalPaise', v_orders_est + v_tax_est
    );
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'itemName', item_name_snapshot,
    'variantName', variant_name_snapshot,
    'quantity', quantity,
    'unitPricePaise', unit_price_paise,
    'netLineTotalPaise', net_line_total_paise,
    'taxRateBps', tax_rate_bps
  )), '[]'::jsonb) INTO v_items
  FROM public.invoice_items WHERE invoice_id = v_inv.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'hsnSacCode', hsn_sac_code,
    'taxRateBps', tax_rate_bps,
    'cgstPaise', cgst_paise,
    'sgstPaise', sgst_paise,
    'igstPaise', igst_paise,
    'totalTaxPaise', total_tax_paise
  )), '[]'::jsonb) INTO v_taxes
  FROM public.invoice_tax_details WHERE invoice_id = v_inv.id;

  RETURN jsonb_build_object(
    'hasFinalizedInvoice', true,
    'invoiceNumber', v_inv.invoice_number,
    'status', v_inv.status,
    'settlementStatus', v_inv.settlement_status,
    'subtotalPaise', v_inv.subtotal_paise,
    'discountPaise', v_inv.discount_paise,
    'taxPaise', v_inv.tax_paise,
    'roundOffPaise', v_inv.round_off_paise,
    'totalPaise', v_inv.total_paise,
    'paidPaise', v_inv.paid_paise,
    'outstandingPaise', v_inv.outstanding_paise,
    'merchantPayeeName', v_inv.merchant_payee_name_snapshot,
    'upiUri', CASE WHEN v_inv.outstanding_paise > 0 THEN v_inv.upi_uri_snapshot ELSE NULL END,
    'issuedAt', v_inv.issued_at,
    'items', v_items,
    'taxes', v_taxes
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_customer_session_bill_preview(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_customer_session_bill_preview(TEXT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.get_public_receipt_by_token(
  p_receipt_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hash TEXT;
  v_inv public.invoices%ROWTYPE;
  v_items JSONB;
  v_taxes JSONB;
BEGIN
  IF p_receipt_token IS NULL OR char_length(trim(p_receipt_token)) < 16 THEN
    RETURN jsonb_build_object('status', 'INVALID');
  END IF;

  v_hash := encode(digest(trim(p_receipt_token), 'sha256'), 'hex');
  SELECT * INTO v_inv FROM public.invoices WHERE public_receipt_token_hash = v_hash LIMIT 1;

  IF v_inv.id IS NULL THEN
    RETURN jsonb_build_object('status', 'INVALID');
  END IF;
  IF v_inv.public_receipt_expires_at IS NOT NULL AND v_inv.public_receipt_expires_at < timezone('utc', now()) THEN
    RETURN jsonb_build_object('status', 'EXPIRED');
  END IF;
  IF v_inv.status IN ('DRAFT', 'VOID') THEN
    RETURN jsonb_build_object('status', 'UNAVAILABLE');
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'itemName', item_name_snapshot,
    'variantName', variant_name_snapshot,
    'quantity', quantity,
    'unitPricePaise', unit_price_paise,
    'netLineTotalPaise', net_line_total_paise
  )), '[]'::jsonb) INTO v_items
  FROM public.invoice_items WHERE invoice_id = v_inv.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'taxRateBps', tax_rate_bps,
    'cgstPaise', cgst_paise,
    'sgstPaise', sgst_paise,
    'igstPaise', igst_paise,
    'totalTaxPaise', total_tax_paise
  )), '[]'::jsonb) INTO v_taxes
  FROM public.invoice_tax_details WHERE invoice_id = v_inv.id;

  RETURN jsonb_build_object(
    'status', 'VALID',
    'restaurantName', v_inv.supplier_legal_name_snapshot,
    'gstin', CASE WHEN v_inv.gst_enabled_snapshot THEN v_inv.supplier_gstin_snapshot ELSE NULL END,
    'address', v_inv.supplier_address_snapshot,
    'invoiceNumber', v_inv.invoice_number,
    'settlementStatus', v_inv.settlement_status,
    'tableLabel', v_inv.table_label_snapshot,
    'issuedAt', v_inv.issued_at,
    'subtotalPaise', v_inv.subtotal_paise,
    'discountPaise', v_inv.discount_paise,
    'taxPaise', v_inv.tax_paise,
    'roundOffPaise', v_inv.round_off_paise,
    'totalPaise', v_inv.total_paise,
    'paidPaise', v_inv.paid_paise,
    'outstandingPaise', v_inv.outstanding_paise,
    'items', v_items,
    'taxes', v_taxes
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_receipt_by_token(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_receipt_by_token(TEXT) TO service_role;

-- 16. Trigger: Notify Cashiers immediately alongside Waiters when a customer submits REQUEST_BILL
CREATE OR REPLACE FUNCTION public.day14_notify_cashiers_on_bill_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tbl_label TEXT;
BEGIN
  IF NEW.request_type = 'REQUEST_BILL' THEN
    SELECT display_name INTO v_tbl_label
    FROM public.restaurant_tables
    WHERE id = NEW.table_id AND restaurant_id = NEW.restaurant_id;

    PERFORM public.day10_notify_restaurant_roles(
      NEW.restaurant_id,
      ARRAY['CASHIER']::public.user_role[],
      'Bill Requested · ' || COALESCE(v_tbl_label, 'Table'),
      COALESCE(NEW.notes, 'Customer requested the final bill from QR menu'),
      'notify_bill_request'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_service_requests_notify_cashier_bill ON public.service_requests;
CREATE TRIGGER trg_service_requests_notify_cashier_bill
  AFTER INSERT ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.day14_notify_cashiers_on_bill_request();
