-- RestroPilot — Development-Only Fictional Seed Data (Day 2)
-- DO NOT run in production. Contains fictional restaurants for tenant-isolation testing only.
-- No real merchant UPI IDs, real phone numbers, or user passwords are included.

BEGIN;

-- 1. Two fictional restaurants
INSERT INTO public.restaurants (id, name, slug, currency, timezone, is_active)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'Emerald Spice Kitchen (Dev)', 'emerald-spice-dev', 'INR', 'Asia/Kolkata', true),
  ('22222222-2222-4222-8222-222222222222', 'Saffron Courtyard Bistro (Dev)', 'saffron-courtyard-dev', 'INR', 'Asia/Kolkata', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Restaurant settings
INSERT INTO public.restaurant_settings (restaurant_id, tax_rate_bps, service_charge_bps, invoice_prefix, allow_customer_self_order, require_waiter_approval)
VALUES
  ('11111111-1111-4111-8111-111111111111', 500, 0, 'ESK', true, true),
  ('22222222-2222-4222-8222-222222222222', 500, 500, 'SCB', true, false)
ON CONFLICT (restaurant_id) DO NOTHING;

-- 3. Menu categories (Restaurant 1 & Restaurant 2)
INSERT INTO public.menu_categories (id, restaurant_id, name, description, sort_order)
VALUES
  ('11111111-aaaa-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 'Starters', 'Freshly prepared appetizers', 1),
  ('11111111-aaaa-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', 'Main Course', 'Signature curries and breads', 2),
  ('11111111-aaaa-4111-8111-111111111103', '11111111-1111-4111-8111-111111111111', 'Beverages', 'Coolers, lassi, and chai', 3),
  ('22222222-aaaa-4222-8222-222222222201', '22222222-2222-4222-8222-222222222222', 'Small Plates', 'Artisanal tapas and starters', 1),
  ('22222222-aaaa-4222-8222-222222222202', '22222222-2222-4222-8222-222222222222', 'Bowls & Mains', 'Signature bowls', 2)
ON CONFLICT (id) DO NOTHING;

-- 4. Menu items & variants
INSERT INTO public.menu_items (id, restaurant_id, category_id, name, description, base_price_paise, is_veg, is_available, is_popular)
VALUES
  ('11111111-bbbb-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', '11111111-aaaa-4111-8111-111111111101', 'Paneer Tikka', 'Char-grilled cottage cheese marinated in spices', 28000, true, true, true),
  ('11111111-bbbb-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', '11111111-aaaa-4111-8111-111111111102', 'Dal Makhani', 'Slow-simmered black lentils finished with cream', 32000, true, true, true),
  ('11111111-bbbb-4111-8111-111111111103', '11111111-1111-4111-8111-111111111111', '11111111-aaaa-4111-8111-111111111103', 'Mint Masala Chaas', 'Chilled spiced buttermilk', 9000, true, true, false),
  ('22222222-bbbb-4222-8222-222222222201', '22222222-2222-4222-8222-222222222222', '22222222-aaaa-4222-8222-222222222201', 'Herb Roasted Chicken', 'Free-range chicken skewers with herb glaze', 36000, false, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.menu_item_variants (id, restaurant_id, menu_item_id, name, price_paise)
VALUES
  ('11111111-cccc-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-111111111101', 'Half Portion (4 pcs)', 18000),
  ('11111111-cccc-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-111111111101', 'Full Portion (8 pcs)', 28000)
ON CONFLICT (id) DO NOTHING;

-- 5. Restaurant tables
INSERT INTO public.restaurant_tables (id, restaurant_id, table_code, display_name, capacity, qr_token, status)
VALUES
  ('11111111-dddd-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 'T-01', 'Table 01', 4, 'dev_qr_esk_t01_0001', 'AVAILABLE'),
  ('11111111-dddd-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', 'T-02', 'Table 02', 2, 'dev_qr_esk_t02_0002', 'AVAILABLE'),
  ('22222222-dddd-4222-8222-222222222201', '22222222-2222-4222-8222-222222222222', 'T-01', 'Courtyard 01', 6, 'dev_qr_scb_t01_0001', 'AVAILABLE')
ON CONFLICT (id) DO NOTHING;

-- 6. Sample inventory items
INSERT INTO public.inventory_items (id, restaurant_id, sku, name, unit, current_quantity, low_stock_threshold)
VALUES
  ('11111111-eeee-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 'INV-PAN-01', 'Fresh Paneer', 'kg', 12.500, 3.000),
  ('11111111-eeee-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', 'INV-FLR-01', 'Whole Wheat Flour', 'kg', 25.000, 5.000),
  ('22222222-eeee-4222-8222-222222222201', '22222222-2222-4222-8222-222222222222', 'INV-OLV-01', 'Extra Virgin Olive Oil', 'L', 8.000, 2.000)
ON CONFLICT (id) DO NOTHING;

COMMIT;
