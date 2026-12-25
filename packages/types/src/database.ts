/**
 * Supabase PostgreSQL Database Types (prepared for Day 2 29-table schema).
 * Kept separate from domain models in `index.ts`.
 * Regenerate after applying migrations with:
 *   pnpm exec supabase gen types typescript --local > packages/types/src/database.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type DbUserRole =
  | 'SUPER_ADMIN'
  | 'RESTAURANT_ADMIN'
  | 'MANAGER'
  | 'CASHIER'
  | 'WAITER'
  | 'KITCHEN_STAFF'
  | 'CUSTOMER';

export type DbTableStatus =
  | 'AVAILABLE'
  | 'OCCUPIED'
  | 'RESERVED'
  | 'CLEANING'
  | 'OUT_OF_SERVICE'
  | 'BILL_REQUESTED'
  | 'BILLING_LOCKED'
  | 'PAYMENT_PENDING'
  | 'CLOSED';

export type DbTableShape = 'ROUND' | 'SQUARE' | 'RECTANGLE' | 'BOOTH' | 'COUNTER';

export type DbFloorLayoutElementType =
  | 'ENTRANCE'
  | 'EXIT'
  | 'KITCHEN'
  | 'SERVICE_COUNTER'
  | 'RECEPTION'
  | 'DECORATIVE_WALL';

export type DbSessionStatus =
  | 'ACTIVE'
  | 'BILL_REQUESTED'
  | 'BILLING_LOCKED'
  | 'PAYMENT_PENDING'
  | 'CLOSED'
  | 'CANCELLED';

export type DbOrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'NEW'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'CANCELLED';

export type DbOrderSource = 'CUSTOMER_QR' | 'WAITER' | 'MANAGER' | 'ADMIN' | 'WAITER_MANUAL';

export type DbInvoiceStatus = 'DRAFT' | 'ISSUED' | 'PAYMENT_PENDING' | 'PAID' | 'VOID';

export type DbPaymentMethod = 'CASH' | 'UPI' | 'CARD';

export type DbPaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REFUNDED';

export type DbSubscriptionStatus =
  | 'TRIAL'
  | 'TRIALING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'PAST_DUE'
  | 'SUSPENDED'
  | 'CANCELLED';

export type DbRestaurantStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
export type DbBillingInterval = 'MONTHLY' | 'ANNUAL' | 'CUSTOM';
export type DbInvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
export type DbInvitationDeliveryStatus = 'PENDING_DELIVERY' | 'SENT' | 'DELIVERY_FAILED';

export type DbStockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTAGE';

export type DbNotificationChannel = 'IN_APP' | 'REALTIME' | 'BROWSER_PUSH';

export type DbMenuItemAvailability = 'AVAILABLE' | 'SOLD_OUT' | 'HIDDEN' | 'ARCHIVED';
export type DbMenuDietaryTag =
  | 'VEG'
  | 'NON_VEG'
  | 'VEGAN'
  | 'JAIN'
  | 'CONTAINS_EGG'
  | 'GLUTEN_FREE';
export type DbMenuSpiceLevel = 'NONE' | 'MILD' | 'MEDIUM' | 'SPICY' | 'EXTRA_SPICY';
export type DbMenuScheduleType =
  | 'BREAKFAST'
  | 'LUNCH'
  | 'DINNER'
  | 'WEEKEND_SPECIAL'
  | 'CUSTOM';

type TableDef<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      restaurants: TableDef<{
        id: string;
        name: string;
        slug: string;
        currency: string;
        timezone: string;
        is_active: boolean;
        status: DbRestaurantStatus;
        business_type: string;
        contact_name: string | null;
        contact_email: string | null;
        contact_phone: string | null;
        address_line: string | null;
        city: string | null;
        state: string | null;
        postal_code: string | null;
        country: string;
        gstin: string | null;
        legal_name: string | null;
        description: string | null;
        tagline: string | null;
        fssai_number: string | null;
        website_url: string | null;
        social_links: Json;
        version: number;
        status_reason: string | null;
        idempotency_key: string | null;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      profiles: TableDef<{
        id: string;
        email: string | null;
        full_name: string;
        phone: string | null;
        avatar_url: string | null;
        created_at: string;
        updated_at: string;
      }>;
      platform_admins: TableDef<{
        id: string;
        user_id: string;
        is_active: boolean;
        granted_at: string;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_members: TableDef<{
        id: string;
        restaurant_id: string;
        user_id: string;
        role: Exclude<DbUserRole, 'SUPER_ADMIN' | 'CUSTOMER'>;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      subscriptions: TableDef<{
        id: string;
        restaurant_id: string;
        plan_id: string | null;
        plan_code: string;
        plan_name_snapshot: string | null;
        price_paise_snapshot: number | null;
        max_tables_snapshot: number | null;
        max_staff_snapshot: number | null;
        status: DbSubscriptionStatus;
        trial_days: number;
        trial_ends_at: string | null;
        current_period_start: string;
        current_period_end: string;
        cancelled_at: string | null;
        cancellation_reason: string | null;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      subscription_plans: TableDef<{
        id: string;
        plan_code: string;
        name: string;
        description: string | null;
        price_paise: number;
        currency: string;
        billing_interval: DbBillingInterval;
        max_tables: number | null;
        max_staff: number | null;
        features: Json;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      subscription_history: TableDef<{
        id: string;
        subscription_id: string;
        restaurant_id: string;
        previous_plan_code: string | null;
        new_plan_code: string;
        previous_status: DbSubscriptionStatus | null;
        new_status: DbSubscriptionStatus;
        effective_at: string;
        reason: string | null;
        changed_by: string | null;
        created_at: string;
      }>;
      restaurant_invitations: TableDef<{
        id: string;
        restaurant_id: string;
        email: string;
        recipient_name: string;
        intended_role: Exclude<DbUserRole, 'SUPER_ADMIN' | 'CUSTOMER'>;
        invited_by: string | null;
        status: DbInvitationStatus;
        delivery_status: DbInvitationDeliveryStatus;
        token_hash: string;
        expires_at: string;
        accepted_user_id: string | null;
        accepted_at: string | null;
        revoked_at: string | null;
        delivery_attempt_count: number;
        last_delivery_attempt_at: string | null;
        delivery_error: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_settings: TableDef<{
        id: string;
        restaurant_id: string;
        tax_rate_bps: number;
        service_charge_bps: number;
        invoice_prefix: string;
        allow_customer_self_order: boolean;
        require_waiter_approval: boolean;
        logo_path: string | null;
        cover_path: string | null;
        primary_color: string;
        accent_color: string;
        menu_theme: string;
        default_language: string;
        date_format: string;
        time_format: string;
        gst_enabled: boolean;
        gst_legal_name: string | null;
        gst_registered_address: string | null;
        tax_inclusive: boolean;
        tax_categories: Json;
        receipt_header: string | null;
        receipt_footer: string | null;
        show_logo_on_receipt: boolean;
        show_contact_on_receipt: boolean;
        show_tax_on_receipt: boolean;
        thank_you_message: string | null;
        paper_size: string;
        a4_invoice_enabled: boolean;
        dine_in_enabled: boolean;
        takeaway_enabled: boolean;
        allow_call_waiter: boolean;
        allow_bill_request: boolean;
        allow_special_instructions: boolean;
        require_cancel_approval: boolean;
        default_prep_minutes: number;
        notify_new_order: boolean;
        notify_waiter_request: boolean;
        notify_food_ready: boolean;
        notify_bill_request: boolean;
        notify_low_stock: boolean;
        notify_subscription_expiry: boolean;
        sound_enabled: boolean;
        onboarding_step: number;
        onboarding_completed_at: string | null;
        qr_card_settings: Json;
        customer_menu_settings: Json;
        ordering_settings: Json;
        version: number;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_operating_hours: TableDef<{
        id: string;
        restaurant_id: string;
        day_of_week: number;
        is_open: boolean;
        intervals: Json;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_special_hours: TableDef<{
        id: string;
        restaurant_id: string;
        special_date: string;
        label: string;
        is_closed: boolean;
        intervals: Json;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_payment_settings: TableDef<{
        id: string;
        restaurant_id: string;
        merchant_upi_id: string;
        merchant_payee_name: string;
        accept_cash: boolean;
        accept_upi: boolean;
        accept_card: boolean;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_categories: TableDef<{
        id: string;
        restaurant_id: string;
        parent_category_id: string | null;
        name: string;
        slug: string;
        description: string | null;
        image_path: string | null;
        icon_name: string | null;
        sort_order: number;
        is_active: boolean;
        translations: Json;
        version: number;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_items: TableDef<{
        id: string;
        restaurant_id: string;
        category_id: string;
        subcategory_id: string | null;
        name: string;
        slug: string;
        description: string | null;
        base_price_paise: number;
        promo_price_paise: number | null;
        dietary_tags: DbMenuDietaryTag[];
        allergens: string[];
        allergen_notes: string | null;
        prep_time_minutes: number;
        spice_level: DbMenuSpiceLevel;
        is_veg: boolean;
        is_available: boolean;
        is_popular: boolean;
        is_bestseller: boolean;
        is_chef_recommended: boolean;
        is_featured: boolean;
        availability_status: DbMenuItemAvailability;
        sort_order: number;
        tax_category_name: string | null;
        tax_rate_bps_override: number | null;
        image_path: string | null;
        translations: Json;
        version: number;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_item_variants: TableDef<{
        id: string;
        restaurant_id: string;
        menu_item_id: string;
        name: string;
        price_paise: number;
        is_available: boolean;
        sort_order: number;
        is_default: boolean;
        sku_code: string | null;
        translations: Json;
        created_at: string;
        updated_at: string;
      }>;
      menu_addon_groups: TableDef<{
        id: string;
        restaurant_id: string;
        name: string;
        description: string | null;
        is_required: boolean;
        min_selections: number;
        max_selections: number;
        sort_order: number;
        is_active: boolean;
        translations: Json;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_addons: TableDef<{
        id: string;
        restaurant_id: string;
        addon_group_id: string;
        name: string;
        price_paise: number;
        is_veg: boolean;
        is_available: boolean;
        sort_order: number;
        translations: Json;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_item_addon_groups: TableDef<{
        id: string;
        restaurant_id: string;
        menu_item_id: string;
        addon_group_id: string;
        sort_order: number;
        is_required_override: boolean | null;
        min_selections_override: number | null;
        max_selections_override: number | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_item_images: TableDef<{
        id: string;
        restaurant_id: string;
        menu_item_id: string;
        storage_path: string;
        is_primary: boolean;
        sort_order: number;
        alt_text: string | null;
        mime_type: string | null;
        file_size_bytes: number | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_schedules: TableDef<{
        id: string;
        restaurant_id: string;
        name: string;
        schedule_type: DbMenuScheduleType;
        description: string | null;
        days_of_week: number[];
        start_time: string;
        end_time: string;
        is_enabled: boolean;
        priority: number;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_item_schedules: TableDef<{
        id: string;
        restaurant_id: string;
        menu_item_id: string;
        schedule_id: string;
        created_at: string;
      }>;
      restaurant_floors: TableDef<{
        id: string;
        restaurant_id: string;
        name: string;
        description: string | null;
        display_order: number;
        canvas_width: number;
        canvas_height: number;
        grid_size: number;
        version: number;
        is_active: boolean;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_sections: TableDef<{
        id: string;
        restaurant_id: string;
        floor_id: string;
        name: string;
        description: string | null;
        color_hex: string;
        display_order: number;
        is_active: boolean;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_tables: TableDef<{
        id: string;
        restaurant_id: string;
        floor_id: string | null;
        section_id: string | null;
        table_code: string;
        display_name: string;
        capacity: number;
        floor_name: string | null;
        shape: DbTableShape;
        position_x: number;
        position_y: number;
        width: number;
        height: number;
        rotation_deg: number;
        display_order: number;
        notes: string | null;
        qr_token: string;
        status: DbTableStatus;
        is_active: boolean;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      table_layouts: TableDef<{
        id: string;
        restaurant_id: string;
        floor_id: string;
        element_type: DbFloorLayoutElementType;
        label: string;
        position_x: number;
        position_y: number;
        width: number;
        height: number;
        rotation_deg: number;
        color_hex: string | null;
        z_index: number;
        metadata: Json;
        is_active: boolean;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      table_qr_codes: TableDef<{
        id: string;
        restaurant_id: string;
        table_id: string;
        token: string;
        token_version: number;
        is_active: boolean;
        label: string | null;
        generated_by: string | null;
        generated_at: string;
        deactivated_by: string | null;
        deactivated_at: string | null;
        deactivation_reason: string | null;
        last_scanned_at: string | null;
        scan_count: number;
        created_at: string;
        updated_at: string;
      }>;
      table_status_history: TableDef<{
        id: string;
        restaurant_id: string;
        table_id: string;
        previous_status: DbTableStatus;
        new_status: DbTableStatus;
        changed_by: string | null;
        changed_at: string;
        reason: string | null;
        metadata: Json;
      }>;
      qr_resolution_rate_limits: TableDef<{
        id: number;
        scope: string;
        identifier_hash: string;
        window_start: string;
        request_count: number;
      }>;
      table_sessions: TableDef<{
        id: string;
        restaurant_id: string;
        table_id: string;
        opened_by: string | null;
        assigned_staff_id: string | null;
        session_code: string | null;
        guest_count: number;
        status: DbSessionStatus;
        activation_policy: string;
        pin_hash: string | null;
        notes: string | null;
        opened_at: string;
        last_activity_at: string;
        closed_at: string | null;
        closed_by: string | null;
        version: number;
        created_at: string;
        updated_at: string;
      }>;
      dining_session_credentials: TableDef<{
        id: string;
        restaurant_id: string;
        session_id: string;
        table_id: string;
        qr_code_id: string | null;
        token_hash: string;
        tracking_channel_key: string;
        device_label: string | null;
        expires_at: string;
        revoked_at: string | null;
        last_used_at: string;
        created_at: string;
      }>;
      order_counters: TableDef<{
        restaurant_id: string;
        last_order_seq: number;
        last_session_seq: number;
        updated_at: string;
      }>;
      orders: TableDef<{
        id: string;
        restaurant_id: string;
        session_id: string;
        table_id: string;
        order_number: string;
        source: DbOrderSource;
        status: DbOrderStatus;
        currency: string;
        subtotal_paise: number;
        estimated_tax_paise: number;
        total_paise: number;
        tax_snapshot: Json;
        customer_instructions: string | null;
        staff_notes: string | null;
        notes: string | null;
        idempotency_key: string | null;
        payload_hash: string | null;
        placed_by: string | null;
        placed_credential_id: string | null;
        accepted_by: string | null;
        accepted_at: string | null;
        rejected_by: string | null;
        rejected_at: string | null;
        rejection_reason: string | null;
        cancelled_by: string | null;
        cancelled_at: string | null;
        cancellation_reason: string | null;
        cancelled_by_actor: 'CUSTOMER' | 'STAFF' | null;
        estimated_prep_minutes: number | null;
        version: number;
        created_at: string;
        updated_at: string;
      }>;
      order_items: TableDef<{
        id: string;
        restaurant_id: string;
        order_id: string;
        menu_item_id: string;
        variant_id: string | null;
        item_name_snapshot: string;
        variant_name_snapshot: string | null;
        unit_base_price_paise: number;
        addons_unit_total_paise: number;
        unit_price_paise: number;
        quantity: number;
        line_total_paise: number;
        special_instructions: string | null;
        tax_rate_bps_snapshot: number | null;
        category_name_snapshot: string | null;
        prep_time_minutes_snapshot: number | null;
        created_at: string;
      }>;
      order_item_addons: TableDef<{
        id: string;
        restaurant_id: string;
        order_id: string;
        order_item_id: string;
        addon_id: string;
        addon_group_id: string | null;
        addon_group_name_snapshot: string;
        addon_name_snapshot: string;
        price_paise_snapshot: number;
        created_at: string;
      }>;
      order_status_history: TableDef<{
        id: string;
        restaurant_id: string;
        order_id: string;
        from_status: DbOrderStatus | null;
        to_status: DbOrderStatus;
        changed_by: string | null;
        source: DbOrderSource | null;
        actor_type: 'CUSTOMER' | 'STAFF' | 'SYSTEM';
        reason: string | null;
        metadata: Json;
        created_at: string;
      }>;
      service_requests: TableDef<{
        id: string;
        restaurant_id: string;
        session_id: string;
        table_id: string;
        credential_id: string | null;
        request_type: 'CALL_WAITER' | 'REQUEST_WATER' | 'REQUEST_ASSISTANCE' | 'REQUEST_BILL';
        status: 'PENDING' | 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED';
        notes: string | null;
        assigned_staff_id: string | null;
        acknowledged_by: string | null;
        acknowledged_at: string | null;
        resolved_by: string | null;
        resolved_at: string | null;
        cancelled_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      order_events: TableDef<{
        id: string;
        restaurant_id: string;
        order_id: string | null;
        session_id: string | null;
        table_id: string | null;
        service_request_id: string | null;
        event_type: string;
        actor_user_id: string | null;
        actor_type: 'CUSTOMER' | 'STAFF' | 'SYSTEM';
        payload: Json;
        created_at: string;
      }>;
      public_order_tracking_signals: TableDef<{
        channel_key: string;
        tracking_revision: number;
        updated_at: string;
      }>;
      order_rate_limits: TableDef<{
        id: number;
        scope: string;
        identifier_hash: string;
        window_start: string;
        request_count: number;
      }>;
      customers: TableDef<{
        id: string;
        restaurant_id: string;
        full_name: string;
        phone: string | null;
        email: string | null;
        consent_marketing: boolean;
        created_at: string;
        updated_at: string;
      }>;
      invoices: TableDef<{
        id: string;
        restaurant_id: string;
        session_id: string;
        customer_id: string | null;
        invoice_number: string;
        status: DbInvoiceStatus;
        subtotal_paise: number;
        tax_paise: number;
        discount_paise: number;
        total_paise: number;
        merchant_upi_id_snapshot: string | null;
        merchant_payee_name_snapshot: string | null;
        upi_uri_snapshot: string | null;
        idempotency_key: string | null;
        issued_at: string | null;
        paid_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      invoice_items: TableDef<{
        id: string;
        restaurant_id: string;
        invoice_id: string;
        order_item_id: string | null;
        item_name_snapshot: string;
        unit_price_paise: number;
        quantity: number;
        line_total_paise: number;
        created_at: string;
      }>;
      payments: TableDef<{
        id: string;
        restaurant_id: string;
        invoice_id: string;
        method: DbPaymentMethod;
        status: DbPaymentStatus;
        amount_paise: number;
        reference_number: string | null;
        verified_by: string | null;
        verified_at: string | null;
        idempotency_key: string | null;
        created_at: string;
        updated_at: string;
      }>;
      feedback: TableDef<{
        id: string;
        restaurant_id: string;
        session_id: string | null;
        customer_id: string | null;
        rating: number;
        comment: string | null;
        created_at: string;
      }>;
      inventory_items: TableDef<{
        id: string;
        restaurant_id: string;
        sku: string;
        name: string;
        unit: string;
        current_quantity: string;
        low_stock_threshold: string;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      stock_movements: TableDef<{
        id: string;
        restaurant_id: string;
        inventory_item_id: string;
        movement_type: DbStockMovementType;
        quantity_delta: string;
        balance_after: string;
        reason: string | null;
        recorded_by: string | null;
        created_at: string;
      }>;
      suppliers: TableDef<{
        id: string;
        restaurant_id: string;
        name: string;
        contact_name: string | null;
        phone: string | null;
        email: string | null;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      purchases: TableDef<{
        id: string;
        restaurant_id: string;
        supplier_id: string | null;
        reference_number: string;
        total_paise: number;
        purchased_at: string;
        recorded_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      purchase_items: TableDef<{
        id: string;
        restaurant_id: string;
        purchase_id: string;
        inventory_item_id: string;
        quantity: string;
        unit_cost_paise: number;
        line_total_paise: number;
        created_at: string;
      }>;
      expenses: TableDef<{
        id: string;
        restaurant_id: string;
        category: string;
        description: string;
        amount_paise: number;
        incurred_at: string;
        recorded_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      notifications: TableDef<{
        id: string;
        restaurant_id: string;
        recipient_user_id: string | null;
        channel: DbNotificationChannel;
        title: string;
        body: string;
        is_read: boolean;
        created_at: string;
      }>;
      push_subscriptions: TableDef<{
        id: string;
        restaurant_id: string;
        user_id: string;
        endpoint: string;
        p256dh: string;
        auth_secret: string;
        created_at: string;
        updated_at: string;
      }>;
      audit_logs: TableDef<{
        id: string;
        restaurant_id: string | null;
        actor_user_id: string | null;
        action: string;
        entity_type: string;
        entity_id: string | null;
        request_id: string | null;
        metadata: Json;
        created_at: string;
      }>;
      role_permissions: TableDef<{
        role: DbUserRole;
        permission: string;
        created_at: string;
      }>;
      public_menu_sync_keys: TableDef<{
        restaurant_id: string;
        channel_key: string;
      }>;
      public_menu_sync_signals: TableDef<{
        channel_key: string;
        menu_revision: number;
        updated_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      is_platform_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_restaurant_member: {
        Args: { p_restaurant_id: string };
        Returns: boolean;
      };
      has_restaurant_role: {
        Args: { p_restaurant_id: string; p_allowed_roles: DbUserRole[] };
        Returns: boolean;
      };
      has_permission: {
        Args: { p_restaurant_id: string; p_permission: string };
        Returns: boolean;
      };
      get_my_memberships: {
        Args: Record<PropertyKey, never>;
        Returns: {
          membership_id: string;
          restaurant_id: string;
          restaurant_name: string;
          restaurant_slug: string;
          currency: string;
          timezone: string;
          restaurant_is_active: boolean;
          role: DbUserRole;
          membership_is_active: boolean;
        }[];
      };
      get_my_permissions: {
        Args: { p_restaurant_id: string };
        Returns: { permission: string }[];
      };
      get_platform_dashboard_metrics: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      upsert_menu_category: {
        Args: {
          p_restaurant_id: string;
          p_category_id?: string | null;
          p_name?: string;
          p_slug?: string | null;
          p_description?: string | null;
          p_parent_category_id?: string | null;
          p_image_path?: string | null;
          p_icon_name?: string | null;
          p_sort_order?: number;
          p_is_active?: boolean;
        };
        Returns: Json;
      };
      reorder_menu_categories: {
        Args: {
          p_restaurant_id: string;
          p_orders: Json;
        };
        Returns: Json;
      };
      archive_menu_category: {
        Args: {
          p_restaurant_id: string;
          p_category_id: string;
        };
        Returns: Json;
      };
      restore_menu_category: {
        Args: {
          p_restaurant_id: string;
          p_category_id: string;
        };
        Returns: Json;
      };
      upsert_menu_item_full: {
        Args: {
          p_restaurant_id: string;
          p_item_id?: string | null;
          p_expected_version?: number | null;
          p_category_id?: string;
          p_subcategory_id?: string | null;
          p_name?: string;
          p_slug?: string | null;
          p_description?: string | null;
          p_base_price_paise?: number;
          p_promo_price_paise?: number | null;
          p_dietary_tags?: DbMenuDietaryTag[];
          p_allergens?: string[];
          p_allergen_notes?: string | null;
          p_prep_time_minutes?: number;
          p_spice_level?: DbMenuSpiceLevel;
          p_is_bestseller?: boolean;
          p_is_chef_recommended?: boolean;
          p_is_featured?: boolean;
          p_availability_status?: DbMenuItemAvailability;
          p_sort_order?: number;
          p_tax_category_name?: string | null;
          p_tax_rate_bps_override?: number | null;
          p_variants?: Json;
          p_addon_group_links?: Json;
          p_images?: Json;
          p_schedule_ids?: string[];
        };
        Returns: Json;
      };
      duplicate_menu_item: {
        Args: {
          p_restaurant_id: string;
          p_menu_item_id: string;
        };
        Returns: Json;
      };
      bulk_update_menu_item_availability: {
        Args: {
          p_restaurant_id: string;
          p_menu_item_ids: string[];
          p_availability_status: DbMenuItemAvailability;
        };
        Returns: Json;
      };
      upsert_menu_addon_group: {
        Args: {
          p_restaurant_id: string;
          p_group_id?: string | null;
          p_name?: string;
          p_description?: string | null;
          p_is_required?: boolean;
          p_min_selections?: number;
          p_max_selections?: number;
          p_sort_order?: number;
          p_is_active?: boolean;
          p_addons?: Json;
        };
        Returns: Json;
      };
      archive_menu_addon_group: {
        Args: {
          p_restaurant_id: string;
          p_group_id: string;
        };
        Returns: Json;
      };
      upsert_menu_schedule: {
        Args: {
          p_restaurant_id: string;
          p_schedule_id?: string | null;
          p_name?: string;
          p_schedule_type?: DbMenuScheduleType;
          p_description?: string | null;
          p_days_of_week?: number[];
          p_start_time?: string;
          p_end_time?: string;
          p_is_enabled?: boolean;
          p_priority?: number;
          p_item_ids?: string[] | null;
        };
        Returns: Json;
      };
      toggle_menu_schedule: {
        Args: {
          p_restaurant_id: string;
          p_schedule_id: string;
          p_is_enabled: boolean;
        };
        Returns: Json;
      };
      archive_menu_schedule: {
        Args: {
          p_restaurant_id: string;
          p_schedule_id: string;
        };
        Returns: Json;
      };
      validate_menu_item_selection: {
        Args: {
          p_restaurant_id: string;
          p_menu_item_id: string;
          p_variant_id?: string | null;
          p_addon_ids?: string[];
        };
        Returns: Json;
      };
      save_restaurant_floor: {
        Args: {
          p_restaurant_id: string;
          p_floor_id?: string | null;
          p_name?: string | null;
          p_description?: string | null;
          p_display_order?: number;
          p_canvas_width?: number;
          p_canvas_height?: number;
          p_grid_size?: number;
          p_is_active?: boolean;
        };
        Returns: Json;
      };
      reorder_restaurant_floors: {
        Args: {
          p_restaurant_id: string;
          p_floor_ids: string[];
        };
        Returns: Json;
      };
      archive_restaurant_floor: {
        Args: {
          p_restaurant_id: string;
          p_floor_id: string;
          p_reassign_floor_id?: string | null;
        };
        Returns: Json;
      };
      restore_restaurant_floor: {
        Args: {
          p_restaurant_id: string;
          p_floor_id: string;
        };
        Returns: Json;
      };
      save_restaurant_section: {
        Args: {
          p_restaurant_id: string;
          p_section_id?: string | null;
          p_floor_id?: string | null;
          p_name?: string | null;
          p_description?: string | null;
          p_color_hex?: string;
          p_display_order?: number;
          p_is_active?: boolean;
        };
        Returns: Json;
      };
      archive_restaurant_section: {
        Args: {
          p_restaurant_id: string;
          p_section_id: string;
        };
        Returns: Json;
      };
      restore_restaurant_section: {
        Args: {
          p_restaurant_id: string;
          p_section_id: string;
        };
        Returns: Json;
      };
      save_restaurant_table: {
        Args: {
          p_restaurant_id: string;
          p_table_id?: string | null;
          p_floor_id?: string | null;
          p_section_id?: string | null;
          p_table_code?: string | null;
          p_display_name?: string | null;
          p_capacity?: number;
          p_shape?: DbTableShape;
          p_position_x?: number;
          p_position_y?: number;
          p_width?: number;
          p_height?: number;
          p_rotation_deg?: number;
          p_display_order?: number;
          p_notes?: string | null;
          p_status?: DbTableStatus;
          p_is_active?: boolean;
        };
        Returns: Json;
      };
      bulk_create_restaurant_tables: {
        Args: {
          p_restaurant_id: string;
          p_floor_id: string;
          p_section_id?: string | null;
          p_prefix?: string;
          p_start_number?: number;
          p_end_number?: number;
          p_pad_width?: number;
          p_capacity?: number;
          p_shape?: DbTableShape;
        };
        Returns: Json;
      };
      duplicate_restaurant_table: {
        Args: {
          p_restaurant_id: string;
          p_source_table_id: string;
          p_new_table_code: string;
          p_new_display_name?: string | null;
        };
        Returns: Json;
      };
      archive_restaurant_table: {
        Args: {
          p_restaurant_id: string;
          p_table_id: string;
        };
        Returns: Json;
      };
      restore_restaurant_table: {
        Args: {
          p_restaurant_id: string;
          p_table_id: string;
        };
        Returns: Json;
      };
      update_table_status: {
        Args: {
          p_restaurant_id: string;
          p_table_id: string;
          p_new_status: DbTableStatus;
          p_reason?: string | null;
        };
        Returns: Json;
      };
      bulk_update_table_status: {
        Args: {
          p_restaurant_id: string;
          p_table_ids: string[];
          p_new_status: DbTableStatus;
          p_reason?: string | null;
        };
        Returns: Json;
      };
      save_floor_layout: {
        Args: {
          p_restaurant_id: string;
          p_floor_id: string;
          p_expected_version: number;
          p_tables?: Json;
          p_elements?: Json;
        };
        Returns: Json;
      };
      regenerate_table_qr: {
        Args: {
          p_restaurant_id: string;
          p_table_id: string;
          p_reason?: string;
        };
        Returns: Json;
      };
      set_table_qr_active: {
        Args: {
          p_restaurant_id: string;
          p_table_id: string;
          p_is_active: boolean;
          p_reason?: string | null;
        };
        Returns: Json;
      };
      bulk_generate_table_qrs: {
        Args: {
          p_restaurant_id: string;
          p_table_ids?: string[] | null;
          p_regenerate_existing?: boolean;
        };
        Returns: Json;
      };
      update_qr_card_settings: {
        Args: {
          p_restaurant_id: string;
          p_settings: Json;
        };
        Returns: Json;
      };
      resolve_public_table_qr: {
        Args: {
          p_token: string;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
      update_customer_menu_settings: {
        Args: {
          p_restaurant_id: string;
          p_settings: Json;
        };
        Returns: Json;
      };
      update_menu_category_translations: {
        Args: {
          p_restaurant_id: string;
          p_category_id: string;
          p_translations?: Json;
        };
        Returns: Json;
      };
      update_menu_item_translations: {
        Args: {
          p_restaurant_id: string;
          p_item_id: string;
          p_translations?: Json;
          p_variant_translations?: Json;
        };
        Returns: Json;
      };
      get_public_customer_menu_by_token: {
        Args: {
          p_token: string;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
      update_restaurant_ordering_policy: {
        Args: {
          p_restaurant_id: string;
          p_payload: Json;
        };
        Returns: Json;
      };
      open_table_session: {
        Args: {
          p_restaurant_id: string;
          p_table_id: string;
          p_guest_count?: number;
          p_assigned_staff_id?: string | null;
          p_pin?: string | null;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      update_table_session_pin: {
        Args: {
          p_restaurant_id: string;
          p_session_id: string;
          p_pin?: string | null;
          p_assigned_staff_id?: string | null;
        };
        Returns: Json;
      };
      close_table_session: {
        Args: {
          p_restaurant_id: string;
          p_session_id: string;
          p_release_table_status?: DbTableStatus;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      submit_manual_order: {
        Args: {
          p_restaurant_id: string;
          p_table_id: string;
          p_session_id?: string | null;
          p_guest_count?: number;
          p_items?: Json;
          p_customer_instructions?: string | null;
          p_staff_notes?: string | null;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      transition_order_status: {
        Args: {
          p_restaurant_id: string;
          p_order_id: string;
          p_to_status: DbOrderStatus;
          p_expected_version?: number | null;
          p_reason?: string | null;
        };
        Returns: Json;
      };
      transition_service_request: {
        Args: {
          p_restaurant_id: string;
          p_request_id: string;
          p_to_status: string;
          p_assigned_staff_id?: string | null;
        };
        Returns: Json;
      };
      mark_notifications_read: {
        Args: {
          p_restaurant_id: string;
          p_notification_ids?: string[] | null;
        };
        Returns: Json;
      };
      get_public_ordering_state: {
        Args: {
          p_qr_token: string;
          p_cred_token?: string | null;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
      establish_customer_dining_session: {
        Args: {
          p_qr_token: string;
          p_pin?: string | null;
          p_existing_cred_token?: string | null;
          p_device_label?: string | null;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
      submit_customer_qr_order: {
        Args: {
          p_qr_token: string;
          p_cred_token: string;
          p_items: Json;
          p_customer_instructions?: string | null;
          p_idempotency_key?: string | null;
          p_accept_price_change?: boolean;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
      get_customer_session_orders: {
        Args: {
          p_qr_token: string;
          p_cred_token: string;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
      cancel_customer_qr_order: {
        Args: {
          p_qr_token: string;
          p_cred_token: string;
          p_order_id: string;
          p_reason?: string | null;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
      create_customer_service_request: {
        Args: {
          p_qr_token: string;
          p_cred_token: string;
          p_request_type: string;
          p_notes?: string | null;
          p_client_ip_hash?: string | null;
        };
        Returns: Json;
      };
    };
    Enums: {
      user_role: DbUserRole;
      table_status: DbTableStatus;
      table_shape: DbTableShape;
      floor_layout_element_type: DbFloorLayoutElementType;
      session_status: DbSessionStatus;
      order_status: DbOrderStatus;
      order_source: DbOrderSource;
      invoice_status: DbInvoiceStatus;
      payment_method: DbPaymentMethod;
      payment_status: DbPaymentStatus;
      subscription_status: DbSubscriptionStatus;
      stock_movement_type: DbStockMovementType;
      notification_channel: DbNotificationChannel;
      menu_item_availability: DbMenuItemAvailability;
      menu_dietary_tag: DbMenuDietaryTag;
      menu_spice_level: DbMenuSpiceLevel;
      menu_schedule_type: DbMenuScheduleType;
    };
  };
}
