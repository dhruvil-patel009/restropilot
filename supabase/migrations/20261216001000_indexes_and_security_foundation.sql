-- Migration 0010: Performance Indexes and Deny-By-Default RLS Security Foundation
-- Enables Row Level Security on all 29 application tables.
-- Day 4 will introduce reviewed tenant membership & RBAC policies.

-- Lookup & query indexes
CREATE INDEX idx_restaurant_members_user ON public.restaurant_members (user_id, is_active);
CREATE INDEX idx_subscriptions_restaurant_status ON public.subscriptions (restaurant_id, status);
CREATE INDEX idx_menu_categories_restaurant_sort ON public.menu_categories (restaurant_id, sort_order) WHERE deleted_at IS NULL;
CREATE INDEX idx_menu_items_restaurant_cat ON public.menu_items (restaurant_id, category_id, is_available) WHERE deleted_at IS NULL;
CREATE INDEX idx_restaurant_tables_restaurant_status ON public.restaurant_tables (restaurant_id, status);
CREATE INDEX idx_table_sessions_restaurant_status ON public.table_sessions (restaurant_id, status, opened_at DESC);
CREATE INDEX idx_orders_restaurant_status_created ON public.orders (restaurant_id, status, created_at DESC);
CREATE INDEX idx_orders_session ON public.orders (session_id, created_at);
CREATE INDEX idx_order_items_order ON public.order_items (order_id);
CREATE INDEX idx_invoices_restaurant_status_created ON public.invoices (restaurant_id, status, created_at DESC);
CREATE INDEX idx_payments_invoice_status ON public.payments (invoice_id, status);
CREATE INDEX idx_inventory_items_restaurant_active ON public.inventory_items (restaurant_id, is_active);
CREATE INDEX idx_stock_movements_item_created ON public.stock_movements (inventory_item_id, created_at DESC);
CREATE INDEX idx_expenses_restaurant_incurred ON public.expenses (restaurant_id, incurred_at DESC);
CREATE INDEX idx_notifications_recipient_unread ON public.notifications (restaurant_id, recipient_user_id, is_read, created_at DESC);
CREATE INDEX idx_audit_logs_restaurant_created ON public.audit_logs (restaurant_id, created_at DESC);

-- Enable RLS (deny-by-default: zero permissive policies created on Day 2)
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
