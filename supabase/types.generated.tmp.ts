Γöé
Γû▓  Ignoring supabase/config.toml because supabase/config.jsonc takes precedence. Delete the file you don't use.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: NonNullable<Json>
          request_id: string | null
          restaurant_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: NonNullable<Json>
          request_id?: string | null
          restaurant_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: NonNullable<Json>
          request_id?: string | null
          restaurant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          consent_marketing: boolean
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consent_marketing?: boolean
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          phone?: string | null
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          consent_marketing?: boolean
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      dining_session_credentials: {
        Row: {
          created_at: string
          device_label: string | null
          expires_at: string
          id: string
          last_used_at: string
          qr_code_id: string | null
          restaurant_id: string
          revoked_at: string | null
          session_id: string
          table_id: string
          token_hash: string
          tracking_channel_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string | null
          expires_at: string
          id?: string
          last_used_at?: string
          qr_code_id?: string | null
          restaurant_id: string
          revoked_at?: string | null
          session_id: string
          table_id: string
          token_hash: string
          tracking_channel_key: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          expires_at?: string
          id?: string
          last_used_at?: string
          qr_code_id?: string | null
          restaurant_id?: string
          revoked_at?: string | null
          session_id?: string
          table_id?: string
          token_hash?: string
          tracking_channel_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "dining_session_credentials_qr_code_id_fkey"
            columns: ["qr_code_id"]
            isOneToOne: false
            referencedRelation: "table_qr_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dining_session_credentials_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dining_session_credentials_restaurant_id_session_id_fkey"
            columns: ["restaurant_id", "session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "dining_session_credentials_restaurant_id_table_id_fkey"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount_paise: number
          category: string
          created_at: string
          description: string
          id: string
          incurred_at: string
          recorded_by: string | null
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          category: string
          created_at?: string
          description: string
          id?: string
          incurred_at?: string
          recorded_by?: string | null
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          category?: string
          created_at?: string
          description?: string
          id?: string
          incurred_at?: string
          recorded_by?: string | null
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string | null
          id: string
          rating: number
          restaurant_id: string
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          rating: number
          restaurant_id: string
          session_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          rating?: number
          restaurant_id?: string
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_restaurant_id_customer_id_fkey"
            columns: ["restaurant_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "feedback_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_restaurant_id_session_id_fkey"
            columns: ["restaurant_id", "session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          created_at: string
          current_quantity: number
          id: string
          is_active: boolean
          low_stock_threshold: number
          name: string
          restaurant_id: string
          sku: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_quantity?: number
          id?: string
          is_active?: boolean
          low_stock_threshold?: number
          name: string
          restaurant_id: string
          sku: string
          unit: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_quantity?: number
          id?: string
          is_active?: boolean
          low_stock_threshold?: number
          name?: string
          restaurant_id?: string
          sku?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          created_at: string
          id: string
          invoice_id: string
          item_name_snapshot: string
          line_total_paise: number
          order_item_id: string | null
          quantity: number
          restaurant_id: string
          unit_price_paise: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invoice_id: string
          item_name_snapshot: string
          line_total_paise: number
          order_item_id?: string | null
          quantity: number
          restaurant_id: string
          unit_price_paise: number
        }
        Update: {
          created_at?: string
          id?: string
          invoice_id?: string
          item_name_snapshot?: string
          line_total_paise?: number
          order_item_id?: string | null
          quantity?: number
          restaurant_id?: string
          unit_price_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "invoice_items_restaurant_id_order_item_id_fkey"
            columns: ["restaurant_id", "order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      invoices: {
        Row: {
          created_at: string
          customer_id: string | null
          discount_paise: number
          id: string
          idempotency_key: string | null
          invoice_number: string
          issued_at: string | null
          merchant_payee_name_snapshot: string | null
          merchant_upi_id_snapshot: string | null
          paid_at: string | null
          restaurant_id: string
          session_id: string
          status: Database["public"]["Enums"]["invoice_status"]
          subtotal_paise: number
          tax_paise: number
          total_paise: number
          updated_at: string
          upi_uri_snapshot: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          discount_paise?: number
          id?: string
          idempotency_key?: string | null
          invoice_number: string
          issued_at?: string | null
          merchant_payee_name_snapshot?: string | null
          merchant_upi_id_snapshot?: string | null
          paid_at?: string | null
          restaurant_id: string
          session_id: string
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal_paise: number
          tax_paise?: number
          total_paise: number
          updated_at?: string
          upi_uri_snapshot?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          discount_paise?: number
          id?: string
          idempotency_key?: string | null
          invoice_number?: string
          issued_at?: string | null
          merchant_payee_name_snapshot?: string | null
          merchant_upi_id_snapshot?: string | null
          paid_at?: string | null
          restaurant_id?: string
          session_id?: string
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal_paise?: number
          tax_paise?: number
          total_paise?: number
          updated_at?: string
          upi_uri_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_restaurant_id_customer_id_fkey"
            columns: ["restaurant_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "invoices_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_restaurant_id_session_id_fkey"
            columns: ["restaurant_id", "session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      menu_addon_groups: {
        Row: {
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_active: boolean
          is_required: boolean
          max_selections: number
          min_selections: number
          name: string
          restaurant_id: string
          sort_order: number
          translations: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          max_selections?: number
          min_selections?: number
          name: string
          restaurant_id: string
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          max_selections?: number
          min_selections?: number
          name?: string
          restaurant_id?: string
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_addon_groups_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_addons: {
        Row: {
          addon_group_id: string
          created_at: string
          deleted_at: string | null
          id: string
          is_available: boolean
          is_veg: boolean
          name: string
          price_paise: number
          restaurant_id: string
          sort_order: number
          translations: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addon_group_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_available?: boolean
          is_veg?: boolean
          name: string
          price_paise?: number
          restaurant_id: string
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          addon_group_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_available?: boolean
          is_veg?: boolean
          name?: string
          price_paise?: number
          restaurant_id?: string
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_addons_restaurant_id_addon_group_id_fkey"
            columns: ["restaurant_id", "addon_group_id"]
            isOneToOne: false
            referencedRelation: "menu_addon_groups"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "menu_addons_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_categories: {
        Row: {
          created_at: string
          deleted_at: string | null
          description: string | null
          icon_name: string | null
          id: string
          image_path: string | null
          is_active: boolean
          name: string
          parent_category_id: string | null
          restaurant_id: string
          slug: string
          sort_order: number
          translations: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          image_path?: string | null
          is_active?: boolean
          name: string
          parent_category_id?: string | null
          restaurant_id: string
          slug: string
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          image_path?: string | null
          is_active?: boolean
          name?: string
          parent_category_id?: string | null
          restaurant_id?: string
          slug?: string
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_menu_categories_parent_same_tenant"
            columns: ["restaurant_id", "parent_category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "menu_categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_addon_groups: {
        Row: {
          addon_group_id: string
          created_at: string
          id: string
          is_required_override: boolean | null
          max_selections_override: number | null
          menu_item_id: string
          min_selections_override: number | null
          restaurant_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addon_group_id: string
          created_at?: string
          id?: string
          is_required_override?: boolean | null
          max_selections_override?: number | null
          menu_item_id: string
          min_selections_override?: number | null
          restaurant_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          addon_group_id?: string
          created_at?: string
          id?: string
          is_required_override?: boolean | null
          max_selections_override?: number | null
          menu_item_id?: string
          min_selections_override?: number | null
          restaurant_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_addon_groups_restaurant_id_addon_group_id_fkey"
            columns: ["restaurant_id", "addon_group_id"]
            isOneToOne: false
            referencedRelation: "menu_addon_groups"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "menu_item_addon_groups_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_addon_groups_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      menu_item_images: {
        Row: {
          alt_text: string | null
          created_at: string
          file_size_bytes: number | null
          id: string
          is_primary: boolean
          menu_item_id: string
          mime_type: string | null
          restaurant_id: string
          sort_order: number
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          file_size_bytes?: number | null
          id?: string
          is_primary?: boolean
          menu_item_id: string
          mime_type?: string | null
          restaurant_id: string
          sort_order?: number
          storage_path: string
          updated_at?: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          file_size_bytes?: number | null
          id?: string
          is_primary?: boolean
          menu_item_id?: string
          mime_type?: string | null
          restaurant_id?: string
          sort_order?: number
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_images_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_images_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      menu_item_schedules: {
        Row: {
          created_at: string
          id: string
          menu_item_id: string
          restaurant_id: string
          schedule_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          menu_item_id: string
          restaurant_id: string
          schedule_id: string
        }
        Update: {
          created_at?: string
          id?: string
          menu_item_id?: string
          restaurant_id?: string
          schedule_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_schedules_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_schedules_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "menu_item_schedules_restaurant_id_schedule_id_fkey"
            columns: ["restaurant_id", "schedule_id"]
            isOneToOne: false
            referencedRelation: "menu_schedules"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      menu_item_variants: {
        Row: {
          created_at: string
          id: string
          is_available: boolean
          is_default: boolean
          menu_item_id: string
          name: string
          price_paise: number
          restaurant_id: string
          sku_code: string | null
          sort_order: number
          translations: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_available?: boolean
          is_default?: boolean
          menu_item_id: string
          name: string
          price_paise: number
          restaurant_id: string
          sku_code?: string | null
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_available?: boolean
          is_default?: boolean
          menu_item_id?: string
          name?: string
          price_paise?: number
          restaurant_id?: string
          sku_code?: string | null
          sort_order?: number
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_variants_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_variants_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      menu_items: {
        Row: {
          allergen_notes: string | null
          allergens: string[]
          availability_status: Database["public"]["Enums"]["menu_item_availability"]
          base_price_paise: number
          category_id: string
          created_at: string
          deleted_at: string | null
          description: string | null
          dietary_tags: Database["public"]["Enums"]["menu_dietary_tag"][]
          id: string
          image_path: string | null
          is_available: boolean
          is_bestseller: boolean
          is_chef_recommended: boolean
          is_featured: boolean
          is_popular: boolean
          is_veg: boolean
          name: string
          prep_time_minutes: number
          promo_price_paise: number | null
          restaurant_id: string
          slug: string
          sort_order: number
          spice_level: Database["public"]["Enums"]["menu_spice_level"]
          subcategory_id: string | null
          tax_category_name: string | null
          tax_rate_bps_override: number | null
          translations: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          allergen_notes?: string | null
          allergens?: string[]
          availability_status?: Database["public"]["Enums"]["menu_item_availability"]
          base_price_paise: number
          category_id: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          dietary_tags?: Database["public"]["Enums"]["menu_dietary_tag"][]
          id?: string
          image_path?: string | null
          is_available?: boolean
          is_bestseller?: boolean
          is_chef_recommended?: boolean
          is_featured?: boolean
          is_popular?: boolean
          is_veg?: boolean
          name: string
          prep_time_minutes?: number
          promo_price_paise?: number | null
          restaurant_id: string
          slug: string
          sort_order?: number
          spice_level?: Database["public"]["Enums"]["menu_spice_level"]
          subcategory_id?: string | null
          tax_category_name?: string | null
          tax_rate_bps_override?: number | null
          translations?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          allergen_notes?: string | null
          allergens?: string[]
          availability_status?: Database["public"]["Enums"]["menu_item_availability"]
          base_price_paise?: number
          category_id?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          dietary_tags?: Database["public"]["Enums"]["menu_dietary_tag"][]
          id?: string
          image_path?: string | null
          is_available?: boolean
          is_bestseller?: boolean
          is_chef_recommended?: boolean
          is_featured?: boolean
          is_popular?: boolean
          is_veg?: boolean
          name?: string
          prep_time_minutes?: number
          promo_price_paise?: number | null
          restaurant_id?: string
          slug?: string
          sort_order?: number
          spice_level?: Database["public"]["Enums"]["menu_spice_level"]
          subcategory_id?: string | null
          tax_category_name?: string | null
          tax_rate_bps_override?: number | null
          translations?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_menu_items_subcategory_same_tenant"
            columns: ["restaurant_id", "subcategory_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_category_id_fkey"
            columns: ["restaurant_id", "category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_schedules: {
        Row: {
          created_at: string
          days_of_week: number[]
          deleted_at: string | null
          description: string | null
          end_time: string
          id: string
          is_enabled: boolean
          name: string
          priority: number
          restaurant_id: string
          schedule_type: Database["public"]["Enums"]["menu_schedule_type"]
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_of_week?: number[]
          deleted_at?: string | null
          description?: string | null
          end_time: string
          id?: string
          is_enabled?: boolean
          name: string
          priority?: number
          restaurant_id: string
          schedule_type?: Database["public"]["Enums"]["menu_schedule_type"]
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          days_of_week?: number[]
          deleted_at?: string | null
          description?: string | null
          end_time?: string
          id?: string
          is_enabled?: boolean
          name?: string
          priority?: number
          restaurant_id?: string
          schedule_type?: Database["public"]["Enums"]["menu_schedule_type"]
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_schedules_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          id: string
          is_read: boolean
          recipient_user_id: string | null
          restaurant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          is_read?: boolean
          recipient_user_id?: string | null
          restaurant_id: string
          title: string
        }
        Update: {
          body?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          is_read?: boolean
          recipient_user_id?: string | null
          restaurant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_counters: {
        Row: {
          last_order_seq: number
          last_session_seq: number
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          last_order_seq?: number
          last_session_seq?: number
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          last_order_seq?: number
          last_session_seq?: number
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_counters_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          actor_type: string
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: string
          order_id: string | null
          payload: NonNullable<Json>
          restaurant_id: string
          service_request_id: string | null
          session_id: string | null
          table_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_type?: string
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          restaurant_id: string
          service_request_id?: string | null
          session_id?: string | null
          table_id?: string | null
        }
        Update: {
          actor_type?: string
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          restaurant_id?: string
          service_request_id?: string | null
          session_id?: string | null
          table_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "order_events_restaurant_id_session_id_fkey"
            columns: ["restaurant_id", "session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      order_item_addons: {
        Row: {
          addon_group_id: string | null
          addon_group_name_snapshot: string
          addon_id: string
          addon_name_snapshot: string
          created_at: string
          id: string
          order_id: string
          order_item_id: string
          price_paise_snapshot: number
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          addon_group_id?: string | null
          addon_group_name_snapshot: string
          addon_id: string
          addon_name_snapshot: string
          created_at?: string
          id?: string
          order_id: string
          order_item_id: string
          price_paise_snapshot: number
          restaurant_id: string
        }
        Update: {
          addon_group_id?: string | null
          addon_group_name_snapshot?: string
          addon_id?: string
          addon_name_snapshot?: string
          created_at?: string
          id?: string
          order_id?: string
          order_item_id?: string
          price_paise_snapshot?: number
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_item_addons_restaurant_id_addon_id_fkey"
            columns: ["restaurant_id", "addon_id"]
            isOneToOne: false
            referencedRelation: "menu_addons"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "order_item_addons_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_addons_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "order_item_addons_restaurant_id_order_item_id_fkey"
            columns: ["restaurant_id", "order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      order_items: {
        Row: {
          addons_unit_total_paise: number
          category_name_snapshot: string | null
          created_at: string
          id: string
          item_name_snapshot: string
          line_total_paise: number
          menu_item_id: string
          order_id: string
          prep_time_minutes_snapshot: number | null
          quantity: number
          restaurant_id: string
          special_instructions: string | null
          tax_rate_bps_snapshot: number | null
          unit_base_price_paise: number
          unit_price_paise: number
          variant_id: string | null
          variant_name_snapshot: string | null
        }
        ComputedFields: never
        Insert: {
          addons_unit_total_paise?: number
          category_name_snapshot?: string | null
          created_at?: string
          id?: string
          item_name_snapshot: string
          line_total_paise: number
          menu_item_id: string
          order_id: string
          prep_time_minutes_snapshot?: number | null
          quantity: number
          restaurant_id: string
          special_instructions?: string | null
          tax_rate_bps_snapshot?: number | null
          unit_base_price_paise?: number
          unit_price_paise: number
          variant_id?: string | null
          variant_name_snapshot?: string | null
        }
        Update: {
          addons_unit_total_paise?: number
          category_name_snapshot?: string | null
          created_at?: string
          id?: string
          item_name_snapshot?: string
          line_total_paise?: number
          menu_item_id?: string
          order_id?: string
          prep_time_minutes_snapshot?: number | null
          quantity?: number
          restaurant_id?: string
          special_instructions?: string | null
          tax_rate_bps_snapshot?: number | null
          unit_base_price_paise?: number
          unit_price_paise?: number
          variant_id?: string | null
          variant_name_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "order_items_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "order_items_restaurant_id_variant_id_fkey"
            columns: ["restaurant_id", "variant_id"]
            isOneToOne: false
            referencedRelation: "menu_item_variants"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      order_rate_limits: {
        Row: {
          id: number
          identifier_hash: string
          request_count: number
          scope: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          identifier_hash: string
          request_count?: number
          scope: string
          window_start: string
        }
        Update: {
          id?: number
          identifier_hash?: string
          request_count?: number
          scope?: string
          window_start?: string
        }
        Relationships: []
      }
      order_status_history: {
        Row: {
          actor_type: string
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          metadata: NonNullable<Json>
          order_id: string
          reason: string | null
          restaurant_id: string
          source: Database["public"]["Enums"]["order_source"] | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          actor_type?: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          metadata?: NonNullable<Json>
          order_id: string
          reason?: string | null
          restaurant_id: string
          source?: Database["public"]["Enums"]["order_source"] | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          actor_type?: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          metadata?: NonNullable<Json>
          order_id?: string
          reason?: string | null
          restaurant_id?: string
          source?: Database["public"]["Enums"]["order_source"] | null
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_by_actor: string | null
          created_at: string
          currency: string
          customer_instructions: string | null
          estimated_prep_minutes: number | null
          estimated_tax_paise: number
          id: string
          idempotency_key: string | null
          notes: string | null
          order_number: string
          payload_hash: string | null
          placed_by: string | null
          placed_credential_id: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          restaurant_id: string
          session_id: string
          source: Database["public"]["Enums"]["order_source"]
          staff_notes: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal_paise: number
          table_id: string
          tax_snapshot: NonNullable<Json>
          total_paise: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_by_actor?: string | null
          created_at?: string
          currency?: string
          customer_instructions?: string | null
          estimated_prep_minutes?: number | null
          estimated_tax_paise?: number
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          order_number: string
          payload_hash?: string | null
          placed_by?: string | null
          placed_credential_id?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          restaurant_id: string
          session_id: string
          source: Database["public"]["Enums"]["order_source"]
          staff_notes?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_paise?: number
          table_id: string
          tax_snapshot?: NonNullable<Json>
          total_paise?: number
          updated_at?: string
          version?: number
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_by_actor?: string | null
          created_at?: string
          currency?: string
          customer_instructions?: string | null
          estimated_prep_minutes?: number | null
          estimated_tax_paise?: number
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          order_number?: string
          payload_hash?: string | null
          placed_by?: string | null
          placed_credential_id?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          restaurant_id?: string
          session_id?: string
          source?: Database["public"]["Enums"]["order_source"]
          staff_notes?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_paise?: number
          table_id?: string
          tax_snapshot?: NonNullable<Json>
          total_paise?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_placed_credential_id_fkey"
            columns: ["placed_credential_id"]
            isOneToOne: false
            referencedRelation: "dining_session_credentials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_restaurant_id_session_id_fkey"
            columns: ["restaurant_id", "session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "orders_restaurant_id_table_id_fkey"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_paise: number
          created_at: string
          id: string
          idempotency_key: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          reference_number: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          reference_number?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount_paise?: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          reference_number?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          granted_at: string
          id: string
          is_active: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      public_menu_sync_keys: {
        Row: {
          channel_key: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          channel_key: string
          restaurant_id: string
        }
        Update: {
          channel_key?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_menu_sync_keys_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      public_menu_sync_signals: {
        Row: {
          channel_key: string
          menu_revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_key: string
          menu_revision?: number
          updated_at?: string
        }
        Update: {
          channel_key?: string
          menu_revision?: number
          updated_at?: string
        }
        Relationships: []
      }
      public_order_tracking_signals: {
        Row: {
          channel_key: string
          tracking_revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_key: string
          tracking_revision?: number
          updated_at?: string
        }
        Update: {
          channel_key?: string
          tracking_revision?: number
          updated_at?: string
        }
        Relationships: []
      }
      purchase_items: {
        Row: {
          created_at: string
          id: string
          inventory_item_id: string
          line_total_paise: number
          purchase_id: string
          quantity: number
          restaurant_id: string
          unit_cost_paise: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_item_id: string
          line_total_paise: number
          purchase_id: string
          quantity: number
          restaurant_id: string
          unit_cost_paise: number
        }
        Update: {
          created_at?: string
          id?: string
          inventory_item_id?: string
          line_total_paise?: number
          purchase_id?: string
          quantity?: number
          restaurant_id?: string
          unit_cost_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "purchase_items_restaurant_id_purchase_id_fkey"
            columns: ["restaurant_id", "purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      purchases: {
        Row: {
          created_at: string
          id: string
          purchased_at: string
          recorded_by: string | null
          reference_number: string
          restaurant_id: string
          supplier_id: string | null
          total_paise: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          purchased_at?: string
          recorded_by?: string | null
          reference_number: string
          restaurant_id: string
          supplier_id?: string | null
          total_paise: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          purchased_at?: string
          recorded_by?: string | null
          reference_number?: string
          restaurant_id?: string
          supplier_id?: string | null
          total_paise?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_restaurant_id_supplier_id_fkey"
            columns: ["restaurant_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth_secret: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          restaurant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_secret: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          restaurant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth_secret?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          restaurant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_resolution_rate_limits: {
        Row: {
          id: number
          identifier_hash: string
          request_count: number
          scope: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          identifier_hash: string
          request_count?: number
          scope: string
          window_start: string
        }
        Update: {
          id?: number
          identifier_hash?: string
          request_count?: number
          scope?: string
          window_start?: string
        }
        Relationships: []
      }
      restaurant_floors: {
        Row: {
          canvas_height: number
          canvas_width: number
          created_at: string
          deleted_at: string | null
          description: string | null
          display_order: number
          grid_size: number
          id: string
          is_active: boolean
          name: string
          restaurant_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          canvas_height?: number
          canvas_width?: number
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          grid_size?: number
          id?: string
          is_active?: boolean
          name: string
          restaurant_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          canvas_height?: number
          canvas_width?: number
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          grid_size?: number
          id?: string
          is_active?: boolean
          name?: string
          restaurant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_floors_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_invitations: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          created_at: string
          delivery_attempt_count: number
          delivery_error: string | null
          delivery_status: Database["public"]["Enums"]["invitation_delivery_status"]
          email: string
          expires_at: string
          id: string
          intended_role: Database["public"]["Enums"]["user_role"]
          invited_by: string | null
          last_delivery_attempt_at: string | null
          recipient_name: string
          restaurant_id: string
          revoked_at: string | null
          status: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          delivery_attempt_count?: number
          delivery_error?: string | null
          delivery_status?: Database["public"]["Enums"]["invitation_delivery_status"]
          email: string
          expires_at: string
          id?: string
          intended_role: Database["public"]["Enums"]["user_role"]
          invited_by?: string | null
          last_delivery_attempt_at?: string | null
          recipient_name: string
          restaurant_id: string
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          delivery_attempt_count?: number
          delivery_error?: string | null
          delivery_status?: Database["public"]["Enums"]["invitation_delivery_status"]
          email?: string
          expires_at?: string
          id?: string
          intended_role?: Database["public"]["Enums"]["user_role"]
          invited_by?: string | null
          last_delivery_attempt_at?: string | null
          recipient_name?: string
          restaurant_id?: string
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_invitations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_members: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          restaurant_id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          restaurant_id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          restaurant_id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_members_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_operating_hours: {
        Row: {
          created_at: string
          day_of_week: number
          id: string
          intervals: NonNullable<Json>
          is_open: boolean
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          id?: string
          intervals?: NonNullable<Json>
          is_open?: boolean
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: string
          intervals?: NonNullable<Json>
          is_open?: boolean
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_operating_hours_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_payment_settings: {
        Row: {
          accept_card: boolean
          accept_cash: boolean
          accept_upi: boolean
          created_at: string
          id: string
          merchant_payee_name: string
          merchant_upi_id: string
          restaurant_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accept_card?: boolean
          accept_cash?: boolean
          accept_upi?: boolean
          created_at?: string
          id?: string
          merchant_payee_name: string
          merchant_upi_id: string
          restaurant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accept_card?: boolean
          accept_cash?: boolean
          accept_upi?: boolean
          created_at?: string
          id?: string
          merchant_payee_name?: string
          merchant_upi_id?: string
          restaurant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_payment_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_sections: {
        Row: {
          color_hex: string
          created_at: string
          deleted_at: string | null
          description: string | null
          display_order: number
          floor_id: string
          id: string
          is_active: boolean
          name: string
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color_hex?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          floor_id: string
          id?: string
          is_active?: boolean
          name: string
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          color_hex?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          floor_id?: string
          id?: string
          is_active?: boolean
          name?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_restaurant_sections_floor_tenant"
            columns: ["restaurant_id", "floor_id"]
            isOneToOne: false
            referencedRelation: "restaurant_floors"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "restaurant_sections_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_settings: {
        Row: {
          a4_invoice_enabled: boolean
          accent_color: string
          allow_bill_request: boolean
          allow_call_waiter: boolean
          allow_customer_self_order: boolean
          allow_special_instructions: boolean
          cover_path: string | null
          created_at: string
          customer_menu_settings: NonNullable<Json>
          date_format: string
          default_language: string
          default_prep_minutes: number
          dine_in_enabled: boolean
          gst_enabled: boolean
          gst_legal_name: string | null
          gst_registered_address: string | null
          id: string
          invoice_prefix: string
          logo_path: string | null
          menu_theme: string
          notify_bill_request: boolean
          notify_food_ready: boolean
          notify_low_stock: boolean
          notify_new_order: boolean
          notify_subscription_expiry: boolean
          notify_waiter_request: boolean
          onboarding_completed_at: string | null
          onboarding_step: number
          ordering_settings: NonNullable<Json>
          paper_size: string
          primary_color: string
          qr_card_settings: NonNullable<Json>
          receipt_footer: string | null
          receipt_header: string | null
          require_cancel_approval: boolean
          require_waiter_approval: boolean
          restaurant_id: string
          service_charge_bps: number
          show_contact_on_receipt: boolean
          show_logo_on_receipt: boolean
          show_tax_on_receipt: boolean
          sound_enabled: boolean
          takeaway_enabled: boolean
          tax_categories: NonNullable<Json>
          tax_inclusive: boolean
          tax_rate_bps: number
          thank_you_message: string | null
          time_format: string
          updated_at: string
          version: number
          day10_serialize_ordering_policy: Json | null
        }
        ComputedFields: "day10_serialize_ordering_policy"
        Insert: {
          a4_invoice_enabled?: boolean
          accent_color?: string
          allow_bill_request?: boolean
          allow_call_waiter?: boolean
          allow_customer_self_order?: boolean
          allow_special_instructions?: boolean
          cover_path?: string | null
          created_at?: string
          customer_menu_settings?: NonNullable<Json>
          date_format?: string
          default_language?: string
          default_prep_minutes?: number
          dine_in_enabled?: boolean
          gst_enabled?: boolean
          gst_legal_name?: string | null
          gst_registered_address?: string | null
          id?: string
          invoice_prefix?: string
          logo_path?: string | null
          menu_theme?: string
          notify_bill_request?: boolean
          notify_food_ready?: boolean
          notify_low_stock?: boolean
          notify_new_order?: boolean
          notify_subscription_expiry?: boolean
          notify_waiter_request?: boolean
          onboarding_completed_at?: string | null
          onboarding_step?: number
          ordering_settings?: NonNullable<Json>
          paper_size?: string
          primary_color?: string
          qr_card_settings?: NonNullable<Json>
          receipt_footer?: string | null
          receipt_header?: string | null
          require_cancel_approval?: boolean
          require_waiter_approval?: boolean
          restaurant_id: string
          service_charge_bps?: number
          show_contact_on_receipt?: boolean
          show_logo_on_receipt?: boolean
          show_tax_on_receipt?: boolean
          sound_enabled?: boolean
          takeaway_enabled?: boolean
          tax_categories?: NonNullable<Json>
          tax_inclusive?: boolean
          tax_rate_bps?: number
          thank_you_message?: string | null
          time_format?: string
          updated_at?: string
          version?: number
        }
        Update: {
          a4_invoice_enabled?: boolean
          accent_color?: string
          allow_bill_request?: boolean
          allow_call_waiter?: boolean
          allow_customer_self_order?: boolean
          allow_special_instructions?: boolean
          cover_path?: string | null
          created_at?: string
          customer_menu_settings?: NonNullable<Json>
          date_format?: string
          default_language?: string
          default_prep_minutes?: number
          dine_in_enabled?: boolean
          gst_enabled?: boolean
          gst_legal_name?: string | null
          gst_registered_address?: string | null
          id?: string
          invoice_prefix?: string
          logo_path?: string | null
          menu_theme?: string
          notify_bill_request?: boolean
          notify_food_ready?: boolean
          notify_low_stock?: boolean
          notify_new_order?: boolean
          notify_subscription_expiry?: boolean
          notify_waiter_request?: boolean
          onboarding_completed_at?: string | null
          onboarding_step?: number
          ordering_settings?: NonNullable<Json>
          paper_size?: string
          primary_color?: string
          qr_card_settings?: NonNullable<Json>
          receipt_footer?: string | null
          receipt_header?: string | null
          require_cancel_approval?: boolean
          require_waiter_approval?: boolean
          restaurant_id?: string
          service_charge_bps?: number
          show_contact_on_receipt?: boolean
          show_logo_on_receipt?: boolean
          show_tax_on_receipt?: boolean
          sound_enabled?: boolean
          takeaway_enabled?: boolean
          tax_categories?: NonNullable<Json>
          tax_inclusive?: boolean
          tax_rate_bps?: number
          thank_you_message?: string | null
          time_format?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_special_hours: {
        Row: {
          created_at: string
          id: string
          intervals: NonNullable<Json>
          is_closed: boolean
          label: string
          restaurant_id: string
          special_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          intervals?: NonNullable<Json>
          is_closed?: boolean
          label: string
          restaurant_id: string
          special_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          intervals?: NonNullable<Json>
          is_closed?: boolean
          label?: string
          restaurant_id?: string
          special_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_special_hours_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tables: {
        Row: {
          capacity: number
          created_at: string
          deleted_at: string | null
          display_name: string
          display_order: number
          floor_id: string | null
          floor_name: string | null
          height: number
          id: string
          is_active: boolean
          notes: string | null
          position_x: number
          position_y: number
          qr_token: string
          restaurant_id: string
          rotation_deg: number
          section_id: string | null
          shape: Database["public"]["Enums"]["table_shape"]
          status: Database["public"]["Enums"]["table_status"]
          table_code: string
          updated_at: string
          width: number
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          created_at?: string
          deleted_at?: string | null
          display_name: string
          display_order?: number
          floor_id?: string | null
          floor_name?: string | null
          height?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          position_x?: number
          position_y?: number
          qr_token?: string
          restaurant_id: string
          rotation_deg?: number
          section_id?: string | null
          shape?: Database["public"]["Enums"]["table_shape"]
          status?: Database["public"]["Enums"]["table_status"]
          table_code: string
          updated_at?: string
          width?: number
        }
        Update: {
          capacity?: number
          created_at?: string
          deleted_at?: string | null
          display_name?: string
          display_order?: number
          floor_id?: string | null
          floor_name?: string | null
          height?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          position_x?: number
          position_y?: number
          qr_token?: string
          restaurant_id?: string
          rotation_deg?: number
          section_id?: string | null
          shape?: Database["public"]["Enums"]["table_shape"]
          status?: Database["public"]["Enums"]["table_status"]
          table_code?: string
          updated_at?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_restaurant_tables_floor_tenant"
            columns: ["restaurant_id", "floor_id"]
            isOneToOne: false
            referencedRelation: "restaurant_floors"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_restaurant_tables_section_tenant"
            columns: ["restaurant_id", "section_id"]
            isOneToOne: false
            referencedRelation: "restaurant_sections"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "restaurant_tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          address_line: string | null
          business_type: string
          city: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          country: string
          created_at: string
          currency: string
          deleted_at: string | null
          description: string | null
          fssai_number: string | null
          gstin: string | null
          id: string
          idempotency_key: string | null
          is_active: boolean
          legal_name: string | null
          name: string
          postal_code: string | null
          slug: string
          social_links: NonNullable<Json>
          state: string | null
          status: Database["public"]["Enums"]["restaurant_status"]
          status_reason: string | null
          tagline: string | null
          timezone: string
          updated_at: string
          version: number
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          business_type?: string
          city?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          country?: string
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string | null
          fssai_number?: string | null
          gstin?: string | null
          id?: string
          idempotency_key?: string | null
          is_active?: boolean
          legal_name?: string | null
          name: string
          postal_code?: string | null
          slug: string
          social_links?: NonNullable<Json>
          state?: string | null
          status?: Database["public"]["Enums"]["restaurant_status"]
          status_reason?: string | null
          tagline?: string | null
          timezone?: string
          updated_at?: string
          version?: number
          website_url?: string | null
        }
        Update: {
          address_line?: string | null
          business_type?: string
          city?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          country?: string
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string | null
          fssai_number?: string | null
          gstin?: string | null
          id?: string
          idempotency_key?: string | null
          is_active?: boolean
          legal_name?: string | null
          name?: string
          postal_code?: string | null
          slug?: string
          social_links?: NonNullable<Json>
          state?: string | null
          status?: Database["public"]["Enums"]["restaurant_status"]
          status_reason?: string | null
          tagline?: string | null
          timezone?: string
          updated_at?: string
          version?: number
          website_url?: string | null
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          created_at: string
          permission: string
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          permission: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string
          permission?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
      service_requests: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          assigned_staff_id: string | null
          cancelled_at: string | null
          created_at: string
          credential_id: string | null
          id: string
          notes: string | null
          request_type: string
          resolved_at: string | null
          resolved_by: string | null
          restaurant_id: string
          session_id: string
          status: string
          table_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          assigned_staff_id?: string | null
          cancelled_at?: string | null
          created_at?: string
          credential_id?: string | null
          id?: string
          notes?: string | null
          request_type: string
          resolved_at?: string | null
          resolved_by?: string | null
          restaurant_id: string
          session_id: string
          status?: string
          table_id: string
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          assigned_staff_id?: string | null
          cancelled_at?: string | null
          created_at?: string
          credential_id?: string | null
          id?: string
          notes?: string | null
          request_type?: string
          resolved_at?: string | null
          resolved_by?: string | null
          restaurant_id?: string
          session_id?: string
          status?: string
          table_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "dining_session_credentials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_restaurant_id_session_id_fkey"
            columns: ["restaurant_id", "session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "service_requests_restaurant_id_table_id_fkey"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          balance_after: number
          created_at: string
          id: string
          inventory_item_id: string
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          quantity_delta: number
          reason: string | null
          recorded_by: string | null
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          created_at?: string
          id?: string
          inventory_item_id: string
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          quantity_delta: number
          reason?: string | null
          recorded_by?: string | null
          restaurant_id: string
        }
        Update: {
          balance_after?: number
          created_at?: string
          id?: string
          inventory_item_id?: string
          movement_type?: Database["public"]["Enums"]["stock_movement_type"]
          quantity_delta?: number
          reason?: string | null
          recorded_by?: string | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      subscription_history: {
        Row: {
          changed_by: string | null
          created_at: string
          effective_at: string
          id: string
          new_plan_code: string
          new_status: Database["public"]["Enums"]["subscription_status"]
          previous_plan_code: string | null
          previous_status:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          reason: string | null
          restaurant_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          effective_at?: string
          id?: string
          new_plan_code: string
          new_status: Database["public"]["Enums"]["subscription_status"]
          previous_plan_code?: string | null
          previous_status?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          reason?: string | null
          restaurant_id: string
          subscription_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          effective_at?: string
          id?: string
          new_plan_code?: string
          new_status?: Database["public"]["Enums"]["subscription_status"]
          previous_plan_code?: string | null
          previous_status?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          reason?: string | null
          restaurant_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_history_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          billing_interval: Database["public"]["Enums"]["billing_interval"]
          created_at: string
          currency: string
          description: string | null
          features: NonNullable<Json>
          id: string
          is_active: boolean
          max_staff: number | null
          max_tables: number | null
          name: string
          plan_code: string
          price_paise: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: Database["public"]["Enums"]["billing_interval"]
          created_at?: string
          currency?: string
          description?: string | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_staff?: number | null
          max_tables?: number | null
          name: string
          plan_code: string
          price_paise?: number
          updated_at?: string
        }
        Update: {
          billing_interval?: Database["public"]["Enums"]["billing_interval"]
          created_at?: string
          currency?: string
          description?: string | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_staff?: number | null
          max_tables?: number | null
          name?: string
          plan_code?: string
          price_paise?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancellation_reason: string | null
          cancelled_at: string | null
          created_at: string
          current_period_end: string
          current_period_start: string
          id: string
          max_staff_snapshot: number | null
          max_tables_snapshot: number | null
          plan_code: string
          plan_id: string | null
          plan_name_snapshot: string | null
          price_paise_snapshot: number | null
          restaurant_id: string
          status: Database["public"]["Enums"]["subscription_status"]
          trial_days: number
          trial_ends_at: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end: string
          current_period_start?: string
          id?: string
          max_staff_snapshot?: number | null
          max_tables_snapshot?: number | null
          plan_code: string
          plan_id?: string | null
          plan_name_snapshot?: string | null
          price_paise_snapshot?: number | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["subscription_status"]
          trial_days?: number
          trial_ends_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          id?: string
          max_staff_snapshot?: number | null
          max_tables_snapshot?: number | null
          plan_code?: string
          plan_id?: string | null
          plan_name_snapshot?: string | null
          price_paise_snapshot?: number | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          trial_days?: number
          trial_ends_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          phone: string | null
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      table_layouts: {
        Row: {
          color_hex: string | null
          created_at: string
          deleted_at: string | null
          element_type: Database["public"]["Enums"]["floor_layout_element_type"]
          floor_id: string
          height: number
          id: string
          is_active: boolean
          label: string
          metadata: NonNullable<Json>
          position_x: number
          position_y: number
          restaurant_id: string
          rotation_deg: number
          updated_at: string
          width: number
          z_index: number
        }
        ComputedFields: never
        Insert: {
          color_hex?: string | null
          created_at?: string
          deleted_at?: string | null
          element_type: Database["public"]["Enums"]["floor_layout_element_type"]
          floor_id: string
          height?: number
          id?: string
          is_active?: boolean
          label: string
          metadata?: NonNullable<Json>
          position_x?: number
          position_y?: number
          restaurant_id: string
          rotation_deg?: number
          updated_at?: string
          width?: number
          z_index?: number
        }
        Update: {
          color_hex?: string | null
          created_at?: string
          deleted_at?: string | null
          element_type?: Database["public"]["Enums"]["floor_layout_element_type"]
          floor_id?: string
          height?: number
          id?: string
          is_active?: boolean
          label?: string
          metadata?: NonNullable<Json>
          position_x?: number
          position_y?: number
          restaurant_id?: string
          rotation_deg?: number
          updated_at?: string
          width?: number
          z_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_table_layouts_floor_tenant"
            columns: ["restaurant_id", "floor_id"]
            isOneToOne: false
            referencedRelation: "restaurant_floors"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "table_layouts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      table_qr_codes: {
        Row: {
          created_at: string
          deactivated_at: string | null
          deactivated_by: string | null
          deactivation_reason: string | null
          generated_at: string
          generated_by: string | null
          id: string
          is_active: boolean
          label: string | null
          last_scanned_at: string | null
          restaurant_id: string
          scan_count: number
          table_id: string
          token: string
          token_version: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          deactivation_reason?: string | null
          generated_at?: string
          generated_by?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          last_scanned_at?: string | null
          restaurant_id: string
          scan_count?: number
          table_id: string
          token: string
          token_version?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          deactivation_reason?: string | null
          generated_at?: string
          generated_by?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          last_scanned_at?: string | null
          restaurant_id?: string
          scan_count?: number
          table_id?: string
          token?: string
          token_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_table_qr_codes_table_tenant"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "table_qr_codes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      table_sessions: {
        Row: {
          activation_policy: string
          assigned_staff_id: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          guest_count: number
          id: string
          last_activity_at: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          pin_hash: string | null
          restaurant_id: string
          session_code: string | null
          status: Database["public"]["Enums"]["session_status"]
          table_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          activation_policy?: string
          assigned_staff_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          guest_count?: number
          id?: string
          last_activity_at?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          pin_hash?: string | null
          restaurant_id: string
          session_code?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          table_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          activation_policy?: string
          assigned_staff_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          guest_count?: number
          id?: string
          last_activity_at?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          pin_hash?: string | null
          restaurant_id?: string
          session_code?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          table_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "table_sessions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_restaurant_id_table_id_fkey"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      table_status_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          metadata: NonNullable<Json>
          new_status: Database["public"]["Enums"]["table_status"]
          previous_status: Database["public"]["Enums"]["table_status"]
          reason: string | null
          restaurant_id: string
          table_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          new_status: Database["public"]["Enums"]["table_status"]
          previous_status: Database["public"]["Enums"]["table_status"]
          reason?: string | null
          restaurant_id: string
          table_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          new_status?: Database["public"]["Enums"]["table_status"]
          previous_status?: Database["public"]["Enums"]["table_status"]
          reason?: string | null
          restaurant_id?: string
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_table_status_history_table_tenant"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "table_status_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_restaurant_invitation: {
        Args: {
          p_accepting_user_email: string
          p_accepting_user_id: string
          p_request_id?: string
          p_token_hash: string
        }
        Returns: Json
      }
      archive_menu_addon_group: {
        Args: { p_group_id: string; p_restaurant_id: string }
        Returns: Json
      }
      archive_menu_category: {
        Args: { p_category_id: string; p_restaurant_id: string }
        Returns: Json
      }
      archive_menu_schedule: {
        Args: { p_restaurant_id: string; p_schedule_id: string }
        Returns: Json
      }
      archive_restaurant_floor: {
        Args: {
          p_floor_id: string
          p_reassign_floor_id?: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      archive_restaurant_section: {
        Args: { p_restaurant_id: string; p_section_id: string }
        Returns: Json
      }
      archive_restaurant_table: {
        Args: { p_restaurant_id: string; p_table_id: string }
        Returns: Json
      }
      bulk_create_restaurant_tables: {
        Args: {
          p_capacity?: number
          p_end_number?: number
          p_floor_id: string
          p_pad_width?: number
          p_prefix?: string
          p_restaurant_id: string
          p_section_id?: string
          p_shape?: Database["public"]["Enums"]["table_shape"]
          p_start_number?: number
        }
        Returns: Json
      }
      bulk_generate_table_qrs: {
        Args: {
          p_regenerate_existing?: boolean
          p_restaurant_id: string
          p_table_ids?: string[]
        }
        Returns: Json
      }
      bulk_update_menu_item_availability: {
        Args: {
          p_availability_status: Database["public"]["Enums"]["menu_item_availability"]
          p_menu_item_ids: string[]
          p_restaurant_id: string
        }
        Returns: Json
      }
      bulk_update_table_status: {
        Args: {
          p_new_status: Database["public"]["Enums"]["table_status"]
          p_reason?: string
          p_restaurant_id: string
          p_table_ids: string[]
        }
        Returns: Json
      }
      cancel_customer_qr_order: {
        Args: {
          p_client_ip_hash?: string
          p_cred_token: string
          p_order_id: string
          p_qr_token: string
          p_reason?: string
        }
        Returns: Json
      }
      close_table_session: {
        Args: {
          p_notes?: string
          p_release_table_status?: Database["public"]["Enums"]["table_status"]
          p_restaurant_id: string
          p_session_id: string
        }
        Returns: Json
      }
      create_customer_service_request: {
        Args: {
          p_client_ip_hash?: string
          p_cred_token: string
          p_notes?: string
          p_qr_token: string
          p_request_type: string
        }
        Returns: Json
      }
      create_order_atomic: {
        Args: {
          p_accept_price_change?: boolean
          p_credential_id?: string
          p_customer_instructions?: string
          p_idempotency_key?: string
          p_items: Json
          p_placed_by?: string
          p_restaurant_id: string
          p_session_id: string
          p_source: Database["public"]["Enums"]["order_source"]
          p_staff_notes?: string
        }
        Returns: Json
      }
      day10_consume_rate_limit: {
        Args: {
          p_identifier_hash: string
          p_max_per_minute: number
          p_scope: string
        }
        Returns: boolean
      }
      day10_is_schedule_active: {
        Args: {
          p_at?: string
          p_days: number[]
          p_end: string
          p_start: string
          p_timezone: string
        }
        Returns: boolean
      }
      day10_notify_restaurant_roles: {
        Args: {
          p_body: string
          p_pref_flag?: string
          p_restaurant_id: string
          p_roles: Database["public"]["Enums"]["user_role"][]
          p_title: string
        }
        Returns: undefined
      }
      day10_resolve_valid_customer_cred: {
        Args: { p_cred_token: string; p_qr_token: string }
        Returns: {
          created_at: string
          device_label: string | null
          expires_at: string
          id: string
          last_used_at: string
          qr_code_id: string | null
          restaurant_id: string
          revoked_at: string | null
          session_id: string
          table_id: string
          token_hash: string
          tracking_channel_key: string
        }
        SetofOptions: {
          from: "*"
          to: "dining_session_credentials"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      day10_serialize_ordering_policy: {
        Args: {
          p_settings: Omit<
            Database["public"]["Tables"]["restaurant_settings"]["Row"],
            Database["public"]["Tables"]["restaurant_settings"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      day10_touch_tracking_channel: {
        Args: { p_credential_id?: string; p_session_id?: string }
        Returns: undefined
      }
      delete_restaurant_special_hours: {
        Args: { p_restaurant_id: string; p_special_hours_id: string }
        Returns: Json
      }
      duplicate_menu_item: {
        Args: { p_menu_item_id: string; p_restaurant_id: string }
        Returns: Json
      }
      duplicate_restaurant_table: {
        Args: {
          p_new_display_name?: string
          p_new_table_code: string
          p_restaurant_id: string
          p_source_table_id: string
        }
        Returns: Json
      }
      ensure_public_menu_sync_channel: {
        Args: { p_restaurant_id: string }
        Returns: {
          channel_key: string
          menu_revision: number
        }[]
      }
      establish_customer_dining_session: {
        Args: {
          p_client_ip_hash?: string
          p_device_label?: string
          p_existing_cred_token?: string
          p_pin?: string
          p_qr_token: string
        }
        Returns: Json
      }
      generate_opaque_qr_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_customer_session_orders: {
        Args: {
          p_client_ip_hash?: string
          p_cred_token: string
          p_qr_token: string
        }
        Returns: Json
      }
      get_my_memberships: {
        Args: Record<PropertyKey, never>
        Returns: {
          currency: string
          membership_id: string
          membership_is_active: boolean
          restaurant_id: string
          restaurant_is_active: boolean
          restaurant_name: string
          restaurant_slug: string
          role: Database["public"]["Enums"]["user_role"]
          timezone: string
        }[]
      }
      get_my_permissions: {
        Args: { p_restaurant_id: string }
        Returns: {
          permission: string
        }[]
      }
      get_platform_dashboard_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_public_customer_menu_by_token: {
        Args: { p_client_ip_hash?: string; p_token: string }
        Returns: Json
      }
      get_public_ordering_state: {
        Args: {
          p_client_ip_hash?: string
          p_cred_token?: string
          p_qr_token: string
        }
        Returns: Json
      }
      has_permission: {
        Args: { p_permission: string; p_restaurant_id: string }
        Returns: boolean
      }
      has_restaurant_role: {
        Args: {
          p_allowed_roles: Database["public"]["Enums"]["user_role"][]
          p_restaurant_id: string
        }
        Returns: boolean
      }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_restaurant_member: {
        Args: { p_restaurant_id: string }
        Returns: boolean
      }
      manage_restaurant_status_atomic: {
        Args: {
          p_actor_user_id: string
          p_next_status: Database["public"]["Enums"]["restaurant_status"]
          p_reason?: string
          p_request_id?: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      manage_subscription_atomic: {
        Args: {
          p_actor_user_id: string
          p_extend_trial_days?: number
          p_next_status?: Database["public"]["Enums"]["subscription_status"]
          p_plan_code?: string
          p_reason?: string
          p_request_id?: string
          p_subscription_id: string
        }
        Returns: Json
      }
      mark_notifications_read: {
        Args: { p_notification_ids?: string[]; p_restaurant_id: string }
        Returns: Json
      }
      normalize_menu_slug: {
        Args: { p_fallback?: string; p_input: string }
        Returns: string
      }
      open_table_session: {
        Args: {
          p_assigned_staff_id?: string
          p_guest_count?: number
          p_notes?: string
          p_pin?: string
          p_restaurant_id: string
          p_table_id: string
        }
        Returns: Json
      }
      record_audit_log: {
        Args: {
          p_action: string
          p_actor_user_id: string
          p_entity_id?: string
          p_entity_type: string
          p_metadata?: Json
          p_request_id?: string
          p_restaurant_id: string
        }
        Returns: string
      }
      regenerate_table_qr: {
        Args: { p_reason?: string; p_restaurant_id: string; p_table_id: string }
        Returns: Json
      }
      register_restaurant_atomic: {
        Args: {
          p_actor_user_id: string
          p_address_line: string
          p_admin_email: string
          p_admin_name: string
          p_business_type: string
          p_city: string
          p_contact_email: string
          p_contact_name: string
          p_contact_phone: string
          p_country: string
          p_currency: string
          p_gstin: string
          p_idempotency_key: string
          p_invitation_token_hash: string
          p_name: string
          p_plan_code: string
          p_postal_code: string
          p_request_id?: string
          p_slug: string
          p_state: string
          p_timezone: string
          p_trial_days: number
        }
        Returns: Json
      }
      reorder_menu_categories: {
        Args: { p_orders: Json; p_restaurant_id: string }
        Returns: Json
      }
      reorder_restaurant_floors: {
        Args: { p_floor_ids: string[]; p_restaurant_id: string }
        Returns: Json
      }
      resolve_public_table_qr: {
        Args: { p_client_ip_hash?: string; p_token: string }
        Returns: Json
      }
      restore_menu_category: {
        Args: { p_category_id: string; p_restaurant_id: string }
        Returns: Json
      }
      restore_restaurant_floor: {
        Args: { p_floor_id: string; p_restaurant_id: string }
        Returns: Json
      }
      restore_restaurant_section: {
        Args: { p_restaurant_id: string; p_section_id: string }
        Returns: Json
      }
      restore_restaurant_table: {
        Args: { p_restaurant_id: string; p_table_id: string }
        Returns: Json
      }
      save_floor_layout: {
        Args: {
          p_elements?: Json
          p_expected_version: number
          p_floor_id: string
          p_restaurant_id: string
          p_tables?: Json
        }
        Returns: Json
      }
      save_restaurant_floor: {
        Args: {
          p_canvas_height?: number
          p_canvas_width?: number
          p_description?: string
          p_display_order?: number
          p_floor_id?: string
          p_grid_size?: number
          p_is_active?: boolean
          p_name?: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      save_restaurant_section: {
        Args: {
          p_color_hex?: string
          p_description?: string
          p_display_order?: number
          p_floor_id?: string
          p_is_active?: boolean
          p_name?: string
          p_restaurant_id: string
          p_section_id?: string
        }
        Returns: Json
      }
      save_restaurant_table: {
        Args: {
          p_capacity?: number
          p_display_name?: string
          p_display_order?: number
          p_floor_id?: string
          p_height?: number
          p_is_active?: boolean
          p_notes?: string
          p_position_x?: number
          p_position_y?: number
          p_restaurant_id: string
          p_rotation_deg?: number
          p_section_id?: string
          p_shape?: Database["public"]["Enums"]["table_shape"]
          p_status?: Database["public"]["Enums"]["table_status"]
          p_table_code?: string
          p_table_id?: string
          p_width?: number
        }
        Returns: Json
      }
      set_table_qr_active: {
        Args: {
          p_is_active: boolean
          p_reason?: string
          p_restaurant_id: string
          p_table_id: string
        }
        Returns: Json
      }
      submit_customer_qr_order: {
        Args: {
          p_accept_price_change?: boolean
          p_client_ip_hash?: string
          p_cred_token: string
          p_customer_instructions?: string
          p_idempotency_key?: string
          p_items: Json
          p_qr_token: string
        }
        Returns: Json
      }
      submit_manual_order: {
        Args: {
          p_customer_instructions?: string
          p_guest_count?: number
          p_idempotency_key?: string
          p_items?: Json
          p_restaurant_id: string
          p_session_id?: string
          p_staff_notes?: string
          p_table_id: string
        }
        Returns: Json
      }
      toggle_menu_schedule: {
        Args: {
          p_is_enabled: boolean
          p_restaurant_id: string
          p_schedule_id: string
        }
        Returns: Json
      }
      transition_order_status: {
        Args: {
          p_expected_version?: number
          p_order_id: string
          p_reason?: string
          p_restaurant_id: string
          p_to_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: Json
      }
      transition_service_request: {
        Args: {
          p_assigned_staff_id?: string
          p_request_id: string
          p_restaurant_id: string
          p_to_status: string
        }
        Returns: Json
      }
      update_customer_menu_settings: {
        Args: { p_restaurant_id: string; p_settings: Json }
        Returns: Json
      }
      update_menu_category_translations: {
        Args: {
          p_category_id: string
          p_restaurant_id: string
          p_translations?: Json
        }
        Returns: Json
      }
      update_menu_item_translations: {
        Args: {
          p_item_id: string
          p_restaurant_id: string
          p_translations?: Json
          p_variant_translations?: Json
        }
        Returns: Json
      }
      update_onboarding_progress: {
        Args: { p_completed?: boolean; p_restaurant_id: string; p_step: number }
        Returns: Json
      }
      update_qr_card_settings: {
        Args: { p_restaurant_id: string; p_settings: Json }
        Returns: Json
      }
      update_restaurant_branding: {
        Args: {
          p_accent_color: string
          p_cover_path: string
          p_logo_path: string
          p_menu_theme: string
          p_primary_color: string
          p_restaurant_id: string
          p_tagline: string
        }
        Returns: Json
      }
      update_restaurant_business_profile: {
        Args: {
          p_address_line: string
          p_business_type: string
          p_city: string
          p_contact_email: string
          p_contact_name: string
          p_contact_phone: string
          p_country: string
          p_description: string
          p_expected_version: number
          p_fssai_number: string
          p_gstin: string
          p_legal_name: string
          p_name: string
          p_postal_code: string
          p_restaurant_id: string
          p_social_links: Json
          p_state: string
          p_tagline: string
          p_website_url: string
        }
        Returns: Json
      }
      update_restaurant_details_atomic: {
        Args: {
          p_address_line: string
          p_business_type: string
          p_city: string
          p_contact_email: string
          p_contact_name: string
          p_contact_phone: string
          p_country: string
          p_currency: string
          p_gstin?: string
          p_name: string
          p_postal_code: string
          p_restaurant_id: string
          p_state: string
          p_timezone: string
        }
        Returns: Json
      }
      update_restaurant_invoice_settings: {
        Args: {
          p_a4_invoice_enabled: boolean
          p_invoice_prefix: string
          p_paper_size: string
          p_receipt_footer: string
          p_receipt_header: string
          p_restaurant_id: string
          p_show_contact_on_receipt: boolean
          p_show_logo_on_receipt: boolean
          p_show_tax_on_receipt: boolean
          p_thank_you_message: string
        }
        Returns: Json
      }
      update_restaurant_notification_settings: {
        Args: {
          p_notify_bill_request: boolean
          p_notify_food_ready: boolean
          p_notify_low_stock: boolean
          p_notify_new_order: boolean
          p_notify_subscription_expiry: boolean
          p_notify_waiter_request: boolean
          p_restaurant_id: string
          p_sound_enabled: boolean
        }
        Returns: Json
      }
      update_restaurant_operating_hours: {
        Args: { p_days: Json; p_restaurant_id: string }
        Returns: Json
      }
      update_restaurant_order_settings: {
        Args: {
          p_allow_bill_request: boolean
          p_allow_call_waiter: boolean
          p_allow_customer_self_order: boolean
          p_allow_special_instructions: boolean
          p_default_prep_minutes: number
          p_dine_in_enabled: boolean
          p_require_cancel_approval: boolean
          p_require_waiter_approval: boolean
          p_restaurant_id: string
          p_takeaway_enabled: boolean
        }
        Returns: Json
      }
      update_restaurant_ordering_policy: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      update_restaurant_regional_settings: {
        Args: {
          p_currency: string
          p_date_format: string
          p_default_language: string
          p_restaurant_id: string
          p_time_format: string
          p_timezone: string
        }
        Returns: Json
      }
      update_restaurant_tax_settings: {
        Args: {
          p_gst_enabled: boolean
          p_gst_legal_name: string
          p_gst_registered_address: string
          p_gstin: string
          p_restaurant_id: string
          p_service_charge_bps: number
          p_tax_categories: Json
          p_tax_inclusive: boolean
          p_tax_rate_bps: number
        }
        Returns: Json
      }
      update_table_session_pin: {
        Args: {
          p_assigned_staff_id?: string
          p_pin?: string
          p_restaurant_id: string
          p_session_id: string
        }
        Returns: Json
      }
      update_table_status: {
        Args: {
          p_new_status: Database["public"]["Enums"]["table_status"]
          p_reason?: string
          p_restaurant_id: string
          p_table_id: string
        }
        Returns: Json
      }
      upsert_menu_addon_group: {
        Args: {
          p_addons?: Json
          p_description?: string
          p_group_id?: string
          p_is_active?: boolean
          p_is_required?: boolean
          p_max_selections?: number
          p_min_selections?: number
          p_name?: string
          p_restaurant_id: string
          p_sort_order?: number
        }
        Returns: Json
      }
      upsert_menu_category: {
        Args: {
          p_category_id?: string
          p_description?: string
          p_icon_name?: string
          p_image_path?: string
          p_is_active?: boolean
          p_name?: string
          p_parent_category_id?: string
          p_restaurant_id: string
          p_slug?: string
          p_sort_order?: number
        }
        Returns: Json
      }
      upsert_menu_item_full: {
        Args: {
          p_addon_group_links?: Json
          p_allergen_notes?: string
          p_allergens?: string[]
          p_availability_status?: Database["public"]["Enums"]["menu_item_availability"]
          p_base_price_paise?: number
          p_category_id?: string
          p_description?: string
          p_dietary_tags?: Database["public"]["Enums"]["menu_dietary_tag"][]
          p_expected_version?: number
          p_images?: Json
          p_is_bestseller?: boolean
          p_is_chef_recommended?: boolean
          p_is_featured?: boolean
          p_item_id?: string
          p_name?: string
          p_prep_time_minutes?: number
          p_promo_price_paise?: number
          p_restaurant_id: string
          p_schedule_ids?: string[]
          p_slug?: string
          p_sort_order?: number
          p_spice_level?: Database["public"]["Enums"]["menu_spice_level"]
          p_subcategory_id?: string
          p_tax_category_name?: string
          p_tax_rate_bps_override?: number
          p_variants?: Json
        }
        Returns: Json
      }
      upsert_menu_schedule: {
        Args: {
          p_days_of_week?: number[]
          p_description?: string
          p_end_time?: string
          p_is_enabled?: boolean
          p_item_ids?: string[]
          p_name?: string
          p_priority?: number
          p_restaurant_id: string
          p_schedule_id?: string
          p_schedule_type?: Database["public"]["Enums"]["menu_schedule_type"]
          p_start_time?: string
        }
        Returns: Json
      }
      upsert_restaurant_special_hours: {
        Args: {
          p_intervals: Json
          p_is_closed: boolean
          p_label: string
          p_restaurant_id: string
          p_special_date: string
        }
        Returns: Json
      }
      upsert_subscription_plan_atomic: {
        Args: {
          p_billing_interval: Database["public"]["Enums"]["billing_interval"]
          p_currency: string
          p_description: string
          p_features: Json
          p_is_active: boolean
          p_max_staff: number
          p_max_tables: number
          p_name: string
          p_plan_code: string
          p_price_paise: number
        }
        Returns: Json
      }
      validate_menu_item_selection: {
        Args: {
          p_addon_ids?: string[]
          p_menu_item_id: string
          p_restaurant_id: string
          p_variant_id?: string
        }
        Returns: Json
      }
    }
    Enums: {
      billing_interval: "MONTHLY" | "ANNUAL" | "CUSTOM"
      floor_layout_element_type:
        | "ENTRANCE"
        | "EXIT"
        | "KITCHEN"
        | "SERVICE_COUNTER"
        | "RECEPTION"
        | "DECORATIVE_WALL"
      invitation_delivery_status:
        | "PENDING_DELIVERY"
        | "SENT"
        | "DELIVERY_FAILED"
      invitation_status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED"
      invoice_status: "DRAFT" | "ISSUED" | "PAYMENT_PENDING" | "PAID" | "VOID"
      menu_dietary_tag:
        | "VEG"
        | "NON_VEG"
        | "VEGAN"
        | "JAIN"
        | "CONTAINS_EGG"
        | "GLUTEN_FREE"
      menu_item_availability: "AVAILABLE" | "SOLD_OUT" | "HIDDEN" | "ARCHIVED"
      menu_schedule_type:
        | "BREAKFAST"
        | "LUNCH"
        | "DINNER"
        | "WEEKEND_SPECIAL"
        | "CUSTOM"
      menu_spice_level: "NONE" | "MILD" | "MEDIUM" | "SPICY" | "EXTRA_SPICY"
      notification_channel: "IN_APP" | "REALTIME" | "BROWSER_PUSH"
      order_source:
        | "CUSTOMER_QR"
        | "WAITER_MANUAL"
        | "WAITER"
        | "MANAGER"
        | "ADMIN"
      order_status:
        | "NEW"
        | "CONFIRMED"
        | "PREPARING"
        | "READY"
        | "SERVED"
        | "CANCELLED"
        | "PENDING"
        | "ACCEPTED"
        | "REJECTED"
      payment_method: "CASH" | "UPI" | "CARD"
      payment_status: "PENDING" | "VERIFIED" | "REJECTED" | "REFUNDED"
      restaurant_status: "PENDING" | "ACTIVE" | "SUSPENDED" | "ARCHIVED"
      session_status:
        | "ACTIVE"
        | "BILL_REQUESTED"
        | "BILLING_LOCKED"
        | "PAYMENT_PENDING"
        | "CLOSED"
        | "CANCELLED"
      stock_movement_type: "IN" | "OUT" | "ADJUSTMENT" | "WASTAGE"
      subscription_status:
        | "TRIALING"
        | "ACTIVE"
        | "PAST_DUE"
        | "SUSPENDED"
        | "CANCELLED"
        | "TRIAL"
        | "EXPIRED"
      table_shape: "ROUND" | "SQUARE" | "RECTANGLE" | "BOOTH" | "COUNTER"
      table_status:
        | "AVAILABLE"
        | "OCCUPIED"
        | "BILL_REQUESTED"
        | "BILLING_LOCKED"
        | "PAYMENT_PENDING"
        | "CLOSED"
        | "CLEANING"
        | "RESERVED"
        | "OUT_OF_SERVICE"
      user_role:
        | "SUPER_ADMIN"
        | "RESTAURANT_ADMIN"
        | "MANAGER"
        | "CASHIER"
        | "WAITER"
        | "KITCHEN_STAFF"
        | "CUSTOMER"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      billing_interval: ["MONTHLY", "ANNUAL", "CUSTOM"],
      floor_layout_element_type: [
        "ENTRANCE",
        "EXIT",
        "KITCHEN",
        "SERVICE_COUNTER",
        "RECEPTION",
        "DECORATIVE_WALL",
      ],
      invitation_delivery_status: [
        "PENDING_DELIVERY",
        "SENT",
        "DELIVERY_FAILED",
      ],
      invitation_status: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"],
      invoice_status: ["DRAFT", "ISSUED", "PAYMENT_PENDING", "PAID", "VOID"],
      menu_dietary_tag: [
        "VEG",
        "NON_VEG",
        "VEGAN",
        "JAIN",
        "CONTAINS_EGG",
        "GLUTEN_FREE",
      ],
      menu_item_availability: ["AVAILABLE", "SOLD_OUT", "HIDDEN", "ARCHIVED"],
      menu_schedule_type: [
        "BREAKFAST",
        "LUNCH",
        "DINNER",
        "WEEKEND_SPECIAL",
        "CUSTOM",
      ],
      menu_spice_level: ["NONE", "MILD", "MEDIUM", "SPICY", "EXTRA_SPICY"],
      notification_channel: ["IN_APP", "REALTIME", "BROWSER_PUSH"],
      order_source: [
        "CUSTOMER_QR",
        "WAITER_MANUAL",
        "WAITER",
        "MANAGER",
        "ADMIN",
      ],
      order_status: [
        "NEW",
        "CONFIRMED",
        "PREPARING",
        "READY",
        "SERVED",
        "CANCELLED",
        "PENDING",
        "ACCEPTED",
        "REJECTED",
      ],
      payment_method: ["CASH", "UPI", "CARD"],
      payment_status: ["PENDING", "VERIFIED", "REJECTED", "REFUNDED"],
      restaurant_status: ["PENDING", "ACTIVE", "SUSPENDED", "ARCHIVED"],
      session_status: [
        "ACTIVE",
        "BILL_REQUESTED",
        "BILLING_LOCKED",
        "PAYMENT_PENDING",
        "CLOSED",
        "CANCELLED",
      ],
      stock_movement_type: ["IN", "OUT", "ADJUSTMENT", "WASTAGE"],
      subscription_status: [
        "TRIALING",
        "ACTIVE",
        "PAST_DUE",
        "SUSPENDED",
        "CANCELLED",
        "TRIAL",
        "EXPIRED",
      ],
      table_shape: ["ROUND", "SQUARE", "RECTANGLE", "BOOTH", "COUNTER"],
      table_status: [
        "AVAILABLE",
        "OCCUPIED",
        "BILL_REQUESTED",
        "BILLING_LOCKED",
        "PAYMENT_PENDING",
        "CLOSED",
        "CLEANING",
        "RESERVED",
        "OUT_OF_SERVICE",
      ],
      user_role: [
        "SUPER_ADMIN",
        "RESTAURANT_ADMIN",
        "MANAGER",
        "CASHIER",
        "WAITER",
        "KITCHEN_STAFF",
        "CUSTOMER",
      ],
    },
  },
} as const
