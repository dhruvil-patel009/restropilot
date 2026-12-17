-- Migration 0013: Day 4 Row Level Security (RLS) Policies
-- Deny-by-default posture: only narrowly scoped authenticated reads are enabled today.
-- Operational writes remain denied until Day 8+ protected transactional RPCs.

-- Reference permission matrix (authenticated read-only)
DROP POLICY IF EXISTS role_permissions_select_authenticated ON public.role_permissions;
CREATE POLICY role_permissions_select_authenticated
  ON public.role_permissions
  FOR SELECT
  TO authenticated
  USING (true);

-- Platform admins: only own active record
DROP POLICY IF EXISTS platform_admins_select_own ON public.platform_admins;
CREATE POLICY platform_admins_select_own
  ON public.platform_admins
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND is_active = true);

-- Restaurants: active members or verified platform admins
DROP POLICY IF EXISTS restaurants_select_member_or_admin ON public.restaurants;
CREATE POLICY restaurants_select_member_or_admin
  ON public.restaurants
  FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (public.is_restaurant_member(id) OR public.is_platform_admin())
  );

-- Restaurant members: own rows or authorized staff readers
DROP POLICY IF EXISTS restaurant_members_select_scoped ON public.restaurant_members;
CREATE POLICY restaurant_members_select_scoped
  ON public.restaurant_members
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_permission(restaurant_id, 'staff.read')
  );

-- Subscriptions: restaurant admin or platform admin
DROP POLICY IF EXISTS subscriptions_select_scoped ON public.subscriptions;
CREATE POLICY subscriptions_select_scoped
  ON public.subscriptions
  FOR SELECT
  TO authenticated
  USING (
    public.is_platform_admin()
    OR public.has_restaurant_role(restaurant_id, ARRAY['RESTAURANT_ADMIN']::public.user_role[])
  );

-- Restaurant settings: active restaurant members
DROP POLICY IF EXISTS restaurant_settings_select_member ON public.restaurant_settings;
CREATE POLICY restaurant_settings_select_member
  ON public.restaurant_settings
  FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

-- Payment settings (merchant UPI): strictly restricted to admin or billing-authorized roles
DROP POLICY IF EXISTS restaurant_payment_settings_select_restricted ON public.restaurant_payment_settings;
CREATE POLICY restaurant_payment_settings_select_restricted
  ON public.restaurant_payment_settings
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'payment.settings.manage')
    OR public.has_permission(restaurant_id, 'invoice.read')
  );

-- Menu tables: active restaurant members (public menu uses Day 8 token-scoped RPC)
DROP POLICY IF EXISTS menu_categories_select_member ON public.menu_categories;
CREATE POLICY menu_categories_select_member
  ON public.menu_categories
  FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL AND public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS menu_items_select_member ON public.menu_items;
CREATE POLICY menu_items_select_member
  ON public.menu_items
  FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL AND public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS menu_item_variants_select_member ON public.menu_item_variants;
CREATE POLICY menu_item_variants_select_member
  ON public.menu_item_variants
  FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

-- Tables and sessions: roles with table.read
DROP POLICY IF EXISTS restaurant_tables_select_scoped ON public.restaurant_tables;
CREATE POLICY restaurant_tables_select_scoped
  ON public.restaurant_tables
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'table.read'));

DROP POLICY IF EXISTS table_sessions_select_scoped ON public.table_sessions;
CREATE POLICY table_sessions_select_scoped
  ON public.table_sessions
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'table.read'));

-- Orders & KOT: roles with order.read or kitchen.read
DROP POLICY IF EXISTS orders_select_scoped ON public.orders;
CREATE POLICY orders_select_scoped
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'order.read')
    OR public.has_permission(restaurant_id, 'kitchen.read')
  );

DROP POLICY IF EXISTS order_items_select_scoped ON public.order_items;
CREATE POLICY order_items_select_scoped
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'order.read')
    OR public.has_permission(restaurant_id, 'kitchen.read')
  );

DROP POLICY IF EXISTS order_status_history_select_scoped ON public.order_status_history;
CREATE POLICY order_status_history_select_scoped
  ON public.order_status_history
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission(restaurant_id, 'order.read')
    OR public.has_permission(restaurant_id, 'kitchen.read')
  );

-- Customers & feedback: excluded from kitchen staff and waiters
DROP POLICY IF EXISTS customers_select_scoped ON public.customers;
CREATE POLICY customers_select_scoped
  ON public.customers
  FOR SELECT
  TO authenticated
  USING (
    public.has_restaurant_role(
      restaurant_id,
      ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']::public.user_role[]
    )
  );

DROP POLICY IF EXISTS feedback_select_scoped ON public.feedback;
CREATE POLICY feedback_select_scoped
  ON public.feedback
  FOR SELECT
  TO authenticated
  USING (
    public.has_restaurant_role(
      restaurant_id,
      ARRAY['RESTAURANT_ADMIN', 'MANAGER', 'CASHIER']::public.user_role[]
    )
  );

-- Invoices & payments: strictly roles with invoice.read (Admin, Manager, Cashier)
DROP POLICY IF EXISTS invoices_select_scoped ON public.invoices;
CREATE POLICY invoices_select_scoped
  ON public.invoices
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS invoice_items_select_scoped ON public.invoice_items;
CREATE POLICY invoice_items_select_scoped
  ON public.invoice_items
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

DROP POLICY IF EXISTS payments_select_scoped ON public.payments;
CREATE POLICY payments_select_scoped
  ON public.payments
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'invoice.read'));

-- Inventory & suppliers: roles with inventory.read
DROP POLICY IF EXISTS inventory_items_select_scoped ON public.inventory_items;
CREATE POLICY inventory_items_select_scoped
  ON public.inventory_items
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS stock_movements_select_scoped ON public.stock_movements;
CREATE POLICY stock_movements_select_scoped
  ON public.stock_movements
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS suppliers_select_scoped ON public.suppliers;
CREATE POLICY suppliers_select_scoped
  ON public.suppliers
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS purchases_select_scoped ON public.purchases;
CREATE POLICY purchases_select_scoped
  ON public.purchases
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

DROP POLICY IF EXISTS purchase_items_select_scoped ON public.purchase_items;
CREATE POLICY purchase_items_select_scoped
  ON public.purchase_items
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'inventory.read'));

-- Expenses: roles with report.read
DROP POLICY IF EXISTS expenses_select_scoped ON public.expenses;
CREATE POLICY expenses_select_scoped
  ON public.expenses
  FOR SELECT
  TO authenticated
  USING (public.has_permission(restaurant_id, 'report.read'));

-- Notifications & push subscriptions: own records only
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = recipient_user_id AND public.is_restaurant_member(restaurant_id));

DROP POLICY IF EXISTS push_subscriptions_select_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_select_own
  ON public.push_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Audit logs: read-only for platform admins or restaurant admins with audit.read
DROP POLICY IF EXISTS audit_logs_select_scoped ON public.audit_logs;
CREATE POLICY audit_logs_select_scoped
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (
    public.is_platform_admin()
    OR (restaurant_id IS NOT NULL AND public.has_permission(restaurant_id, 'audit.read'))
  );
