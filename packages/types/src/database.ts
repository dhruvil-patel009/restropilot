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
      billing_audit_logs: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: string
          invoice_id: string | null
          payload: NonNullable<Json>
          payment_id: string | null
          refund_id: string | null
          register_session_id: string | null
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          invoice_id?: string | null
          payload?: NonNullable<Json>
          payment_id?: string | null
          refund_id?: string | null
          register_session_id?: string | null
          restaurant_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          invoice_id?: string | null
          payload?: NonNullable<Json>
          payment_id?: string | null
          refund_id?: string | null
          register_session_id?: string | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_audit_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_audit_logs_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      billing_settings: {
        Row: {
          allow_partial_session_invoices: boolean
          allow_session_close_with_unpaid_override: boolean
          auto_lock_session_on_finalize: boolean
          created_at: string
          default_print_format: Database["public"]["Enums"]["receipt_print_format"]
          enable_counter_pos: boolean
          enable_takeaway_pos: boolean
          id: string
          max_cashier_discount_paise: number
          max_cashier_discount_pct: number
          receipt_link_ttl_hours: number
          require_manager_approval_above_limit: boolean
          require_register_for_cash: boolean
          restaurant_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          allow_partial_session_invoices?: boolean
          allow_session_close_with_unpaid_override?: boolean
          auto_lock_session_on_finalize?: boolean
          created_at?: string
          default_print_format?: Database["public"]["Enums"]["receipt_print_format"]
          enable_counter_pos?: boolean
          enable_takeaway_pos?: boolean
          id?: string
          max_cashier_discount_paise?: number
          max_cashier_discount_pct?: number
          receipt_link_ttl_hours?: number
          require_manager_approval_above_limit?: boolean
          require_register_for_cash?: boolean
          restaurant_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          allow_partial_session_invoices?: boolean
          allow_session_close_with_unpaid_override?: boolean
          auto_lock_session_on_finalize?: boolean
          created_at?: string
          default_print_format?: Database["public"]["Enums"]["receipt_print_format"]
          enable_counter_pos?: boolean
          enable_takeaway_pos?: boolean
          id?: string
          max_cashier_discount_paise?: number
          max_cashier_discount_pct?: number
          receipt_link_ttl_hours?: number
          require_manager_approval_above_limit?: boolean
          require_register_for_cash?: boolean
          restaurant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "billing_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_movements: {
        Row: {
          balance_after_paise: number
          created_at: string
          id: string
          movement_kind: Database["public"]["Enums"]["cash_movement_kind"]
          payment_id: string | null
          reason: string
          recorded_by: string | null
          refund_id: string | null
          register_session_id: string
          restaurant_id: string
          signed_amount_paise: number
        }
        ComputedFields: never
        Insert: {
          balance_after_paise?: number
          created_at?: string
          id?: string
          movement_kind: Database["public"]["Enums"]["cash_movement_kind"]
          payment_id?: string | null
          reason: string
          recorded_by?: string | null
          refund_id?: string | null
          register_session_id: string
          restaurant_id: string
          signed_amount_paise: number
        }
        Update: {
          balance_after_paise?: number
          created_at?: string
          id?: string
          movement_kind?: Database["public"]["Enums"]["cash_movement_kind"]
          payment_id?: string | null
          reason?: string
          recorded_by?: string | null
          refund_id?: string | null
          register_session_id?: string
          restaurant_id?: string
          signed_amount_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "cash_movements_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_movements_restaurant_id_payment_id_fkey"
            columns: ["restaurant_id", "payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "cash_movements_restaurant_id_refund_id_fkey"
            columns: ["restaurant_id", "refund_id"]
            isOneToOne: false
            referencedRelation: "refunds"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "cash_movements_restaurant_id_register_session_id_fkey"
            columns: ["restaurant_id", "register_session_id"]
            isOneToOne: false
            referencedRelation: "cash_register_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      cash_register_sessions: {
        Row: {
          cash_in_paise: number
          cash_out_paise: number
          cash_refunds_paise: number
          cash_sales_paise: number
          cashier_user_id: string
          closed_at: string | null
          closed_by: string | null
          closing_notes: string | null
          counted_closing_paise: number | null
          created_at: string
          discrepancy_paise: number | null
          expected_closing_paise: number
          id: string
          manager_reviewed_at: string | null
          manager_reviewed_by: string | null
          opened_at: string
          opening_float_paise: number
          opening_notes: string | null
          register_id: string
          restaurant_id: string
          status: Database["public"]["Enums"]["cash_register_session_status"]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          cash_in_paise?: number
          cash_out_paise?: number
          cash_refunds_paise?: number
          cash_sales_paise?: number
          cashier_user_id: string
          closed_at?: string | null
          closed_by?: string | null
          closing_notes?: string | null
          counted_closing_paise?: number | null
          created_at?: string
          discrepancy_paise?: number | null
          expected_closing_paise?: number
          id?: string
          manager_reviewed_at?: string | null
          manager_reviewed_by?: string | null
          opened_at?: string
          opening_float_paise?: number
          opening_notes?: string | null
          register_id: string
          restaurant_id: string
          status?: Database["public"]["Enums"]["cash_register_session_status"]
          updated_at?: string
          version?: number
        }
        Update: {
          cash_in_paise?: number
          cash_out_paise?: number
          cash_refunds_paise?: number
          cash_sales_paise?: number
          cashier_user_id?: string
          closed_at?: string | null
          closed_by?: string | null
          closing_notes?: string | null
          counted_closing_paise?: number | null
          created_at?: string
          discrepancy_paise?: number | null
          expected_closing_paise?: number
          id?: string
          manager_reviewed_at?: string | null
          manager_reviewed_by?: string | null
          opened_at?: string
          opening_float_paise?: number
          opening_notes?: string | null
          register_id?: string
          restaurant_id?: string
          status?: Database["public"]["Enums"]["cash_register_session_status"]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "cash_register_sessions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_sessions_restaurant_id_register_id_fkey"
            columns: ["restaurant_id", "register_id"]
            isOneToOne: false
            referencedRelation: "cash_registers"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      cash_registers: {
        Row: {
          code: string
          created_at: string
          deleted_at: string | null
          id: string
          is_active: boolean
          is_default: boolean
          location_label: string | null
          name: string
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          location_label?: string | null
          name: string
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          location_label?: string | null
          name?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_registers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_note_items: {
        Row: {
          cgst_paise: number
          created_at: string
          credit_note_id: string
          id: string
          igst_paise: number
          invoice_item_id: string | null
          item_name_snapshot: string
          quantity: number
          restaurant_id: string
          sgst_paise: number
          taxable_value_paise: number
          total_paise: number
        }
        ComputedFields: never
        Insert: {
          cgst_paise?: number
          created_at?: string
          credit_note_id: string
          id?: string
          igst_paise?: number
          invoice_item_id?: string | null
          item_name_snapshot: string
          quantity: number
          restaurant_id: string
          sgst_paise?: number
          taxable_value_paise?: number
          total_paise?: number
        }
        Update: {
          cgst_paise?: number
          created_at?: string
          credit_note_id?: string
          id?: string
          igst_paise?: number
          invoice_item_id?: string | null
          item_name_snapshot?: string
          quantity?: number
          restaurant_id?: string
          sgst_paise?: number
          taxable_value_paise?: number
          total_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "credit_note_items_restaurant_id_credit_note_id_fkey"
            columns: ["restaurant_id", "credit_note_id"]
            isOneToOne: false
            referencedRelation: "credit_notes"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "credit_note_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_note_items_restaurant_id_invoice_item_id_fkey"
            columns: ["restaurant_id", "invoice_item_id"]
            isOneToOne: false
            referencedRelation: "invoice_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      credit_notes: {
        Row: {
          cgst_paise: number
          created_at: string
          credit_note_number: string
          financial_year_code: string
          id: string
          igst_paise: number
          invoice_id: string
          issued_at: string
          issued_by: string | null
          reason: string
          refund_id: string | null
          restaurant_id: string
          round_off_paise: number
          sgst_paise: number
          subtotal_paise: number
          tax_total_paise: number
          total_paise: number
        }
        ComputedFields: never
        Insert: {
          cgst_paise?: number
          created_at?: string
          credit_note_number: string
          financial_year_code?: string
          id?: string
          igst_paise?: number
          invoice_id: string
          issued_at?: string
          issued_by?: string | null
          reason: string
          refund_id?: string | null
          restaurant_id: string
          round_off_paise?: number
          sgst_paise?: number
          subtotal_paise?: number
          tax_total_paise?: number
          total_paise: number
        }
        Update: {
          cgst_paise?: number
          created_at?: string
          credit_note_number?: string
          financial_year_code?: string
          id?: string
          igst_paise?: number
          invoice_id?: string
          issued_at?: string
          issued_by?: string | null
          reason?: string
          refund_id?: string | null
          restaurant_id?: string
          round_off_paise?: number
          sgst_paise?: number
          subtotal_paise?: number
          tax_total_paise?: number
          total_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "credit_notes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_notes_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "credit_notes_restaurant_id_refund_id_fkey"
            columns: ["restaurant_id", "refund_id"]
            isOneToOne: false
            referencedRelation: "refunds"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      customers: {
        Row: {
          consent_marketing: boolean
          created_at: string
          deleted_at: string | null
          email: string | null
          full_name: string
          gstin: string | null
          id: string
          last_visited_at: string | null
          notes: string | null
          phone: string | null
          restaurant_id: string
          tags: string[]
          total_spent_paise: number
          updated_at: string
          visit_count: number
        }
        ComputedFields: never
        Insert: {
          consent_marketing?: boolean
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          full_name: string
          gstin?: string | null
          id?: string
          last_visited_at?: string | null
          notes?: string | null
          phone?: string | null
          restaurant_id: string
          tags?: string[]
          total_spent_paise?: number
          updated_at?: string
          visit_count?: number
        }
        Update: {
          consent_marketing?: boolean
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          full_name?: string
          gstin?: string | null
          id?: string
          last_visited_at?: string | null
          notes?: string | null
          phone?: string | null
          restaurant_id?: string
          tags?: string[]
          total_spent_paise?: number
          updated_at?: string
          visit_count?: number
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
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          category: string
          category_id: string | null
          correction_of_id: string | null
          created_at: string
          dedupe_hash: string | null
          deleted_at: string | null
          description: string
          expense_type: string
          id: string
          incurred_at: string
          notes: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          recorded_by: string | null
          restaurant_id: string
          title: string | null
          updated_at: string
          vendor_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          category: string
          category_id?: string | null
          correction_of_id?: string | null
          created_at?: string
          dedupe_hash?: string | null
          deleted_at?: string | null
          description: string
          expense_type?: string
          id?: string
          incurred_at?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          recorded_by?: string | null
          restaurant_id: string
          title?: string | null
          updated_at?: string
          vendor_reference?: string | null
        }
        Update: {
          amount_paise?: number
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          category_id?: string | null
          correction_of_id?: string | null
          created_at?: string
          dedupe_hash?: string | null
          deleted_at?: string | null
          description?: string
          expense_type?: string
          id?: string
          incurred_at?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          recorded_by?: string | null
          restaurant_id?: string
          title?: string | null
          updated_at?: string
          vendor_reference?: string | null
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
      expense_categories: {
        Row: {
          id: string
          restaurant_id: string
          name: string
          slug: string
          expense_type: string
          description: string | null
          is_system: boolean
          is_active: boolean
          sort_order: number
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          name: string
          slug: string
          expense_type?: string
          description?: string | null
          is_system?: boolean
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          name?: string
          slug?: string
          expense_type?: string
          description?: string | null
          is_system?: boolean
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      expense_attachments: {
        Row: {
          id: string
          restaurant_id: string
          expense_id: string
          storage_path: string
          file_name: string
          mime_type: string
          file_size_bytes: number
          uploaded_by: string | null
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          expense_id: string
          storage_path: string
          file_name: string
          mime_type: string
          file_size_bytes: number
          uploaded_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          expense_id?: string
          storage_path?: string
          file_name?: string
          mime_type?: string
          file_size_bytes?: number
          uploaded_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      menu_item_recipes: {
        Row: {
          id: string
          restaurant_id: string
          menu_item_id: string
          variant_id: string | null
          inventory_item_id: string
          quantity_required: number
          unit: string
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          menu_item_id: string
          variant_id?: string | null
          inventory_item_id: string
          quantity_required: number
          unit: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          menu_item_id?: string
          variant_id?: string | null
          inventory_item_id?: string
          quantity_required?: number
          unit?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_settings: {
        Row: {
          id: string
          restaurant_id: string
          business_day_cutoff_hour: number
          inventory_valuation_method: string
          menu_eng_popularity_threshold_pct: number
          menu_eng_margin_threshold_pct: number
          kds_delay_threshold_minutes: number
          insight_sales_spike_pct: number
          insight_sales_drop_pct: number
          insight_food_cost_warn_pct: number
          insight_wastage_warn_pct: number
          insight_expense_spike_pct: number
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          business_day_cutoff_hour?: number
          inventory_valuation_method?: string
          menu_eng_popularity_threshold_pct?: number
          menu_eng_margin_threshold_pct?: number
          kds_delay_threshold_minutes?: number
          insight_sales_spike_pct?: number
          insight_sales_drop_pct?: number
          insight_food_cost_warn_pct?: number
          insight_wastage_warn_pct?: number
          insight_expense_spike_pct?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          business_day_cutoff_hour?: number
          inventory_valuation_method?: string
          menu_eng_popularity_threshold_pct?: number
          menu_eng_margin_threshold_pct?: number
          kds_delay_threshold_minutes?: number
          insight_sales_spike_pct?: number
          insight_sales_drop_pct?: number
          insight_food_cost_warn_pct?: number
          insight_wastage_warn_pct?: number
          insight_expense_spike_pct?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      dashboard_preferences: {
        Row: {
          id: string
          restaurant_id: string
          user_id: string
          preferred_date_range: string
          preferred_chart_type: string
          widget_layout: Json
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          user_id: string
          preferred_date_range?: string
          preferred_chart_type?: string
          widget_layout?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          user_id?: string
          preferred_date_range?: string
          preferred_chart_type?: string
          widget_layout?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      saved_reports: {
        Row: {
          id: string
          restaurant_id: string
          created_by: string | null
          name: string
          description: string | null
          category: string
          definition: Json
          is_shared: boolean
          is_template: boolean
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          created_by?: string | null
          name: string
          description?: string | null
          category: string
          definition: Json
          is_shared?: boolean
          is_template?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          created_by?: string | null
          name?: string
          description?: string | null
          category?: string
          definition?: Json
          is_shared?: boolean
          is_template?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      report_export_jobs: {
        Row: {
          id: string
          restaurant_id: string
          requested_by: string | null
          report_name: string
          export_format: string
          status: string
          filters: Json
          row_count: number
          file_size_bytes: number
          storage_path: string | null
          expires_at: string | null
          error_message: string | null
          created_at: string
          completed_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          requested_by?: string | null
          report_name: string
          export_format: string
          status?: string
          filters?: Json
          row_count?: number
          file_size_bytes?: number
          storage_path?: string | null
          expires_at?: string | null
          error_message?: string | null
          created_at?: string
          completed_at?: string | null
        }
        Update: {
          id?: string
          restaurant_id?: string
          requested_by?: string | null
          report_name?: string
          export_format?: string
          status?: string
          filters?: Json
          row_count?: number
          file_size_bytes?: number
          storage_path?: string | null
          expires_at?: string | null
          error_message?: string | null
          created_at?: string
          completed_at?: string | null
        }
        Relationships: []
      }
      business_insights: {
        Row: {
          id: string
          restaurant_id: string
          rule_key: string
          category: string
          severity: string
          title: string
          explanation: string
          supporting_metric_label: string
          supporting_metric_value: string
          comparison_period: string | null
          recommended_action: string
          target_route: string
          dedupe_key: string
          status: string
          acknowledged_by: string | null
          acknowledged_at: string | null
          generated_at: string
          expires_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          rule_key: string
          category: string
          severity?: string
          title: string
          explanation: string
          supporting_metric_label: string
          supporting_metric_value: string
          comparison_period?: string | null
          recommended_action: string
          target_route: string
          dedupe_key: string
          status?: string
          acknowledged_by?: string | null
          acknowledged_at?: string | null
          generated_at?: string
          expires_at?: string | null
        }
        Update: {
          id?: string
          restaurant_id?: string
          rule_key?: string
          category?: string
          severity?: string
          title?: string
          explanation?: string
          supporting_metric_label?: string
          supporting_metric_value?: string
          comparison_period?: string | null
          recommended_action?: string
          target_route?: string
          dedupe_key?: string
          status?: string
          acknowledged_by?: string | null
          acknowledged_at?: string | null
          generated_at?: string
          expires_at?: string | null
        }
        Relationships: []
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
      goods_receipt_items: {
        Row: {
          base_quantity: number
          batch_id: string | null
          batch_number: string | null
          created_at: string
          expiry_date: string | null
          goods_receipt_id: string
          id: string
          inventory_item_id: string
          line_total_paise: number
          location_id: string
          manufacturing_date: string | null
          purchase_order_item_id: string | null
          received_quantity: number
          restaurant_id: string
          unit_cost_paise: number
        }
        ComputedFields: never
        Insert: {
          base_quantity: number
          batch_id?: string | null
          batch_number?: string | null
          created_at?: string
          expiry_date?: string | null
          goods_receipt_id: string
          id?: string
          inventory_item_id: string
          line_total_paise?: number
          location_id: string
          manufacturing_date?: string | null
          purchase_order_item_id?: string | null
          received_quantity: number
          restaurant_id: string
          unit_cost_paise?: number
        }
        Update: {
          base_quantity?: number
          batch_id?: string | null
          batch_number?: string | null
          created_at?: string
          expiry_date?: string | null
          goods_receipt_id?: string
          id?: string
          inventory_item_id?: string
          line_total_paise?: number
          location_id?: string
          manufacturing_date?: string | null
          purchase_order_item_id?: string | null
          received_quantity?: number
          restaurant_id?: string
          unit_cost_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "goods_receipt_items_restaurant_id_batch_id_fkey"
            columns: ["restaurant_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "inventory_batches"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "goods_receipt_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_restaurant_id_goods_receipt_id_fkey"
            columns: ["restaurant_id", "goods_receipt_id"]
            isOneToOne: false
            referencedRelation: "goods_receipts"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "goods_receipt_items_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "goods_receipt_items_restaurant_id_location_id_fkey"
            columns: ["restaurant_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "goods_receipt_items_restaurant_id_purchase_order_item_id_fkey"
            columns: ["restaurant_id", "purchase_order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      goods_receipts: {
        Row: {
          created_at: string
          grn_number: string
          id: string
          idempotency_key: string | null
          notes: string | null
          purchase_order_id: string | null
          received_at: string
          received_by: string | null
          restaurant_id: string
          supplier_id: string
          total_cost_paise: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grn_number: string
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          purchase_order_id?: string | null
          received_at?: string
          received_by?: string | null
          restaurant_id: string
          supplier_id: string
          total_cost_paise?: number
        }
        Update: {
          created_at?: string
          grn_number?: string
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          purchase_order_id?: string | null
          received_at?: string
          received_by?: string | null
          restaurant_id?: string
          supplier_id?: string
          total_cost_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "goods_receipts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipts_restaurant_id_purchase_order_id_fkey"
            columns: ["restaurant_id", "purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "goods_receipts_restaurant_id_supplier_id_fkey"
            columns: ["restaurant_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      inventory_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          alert_type: Database["public"]["Enums"]["inventory_alert_type"]
          batch_id: string | null
          created_at: string
          dedup_key: string
          id: string
          inventory_item_id: string | null
          menu_item_id: string | null
          message: string
          purchase_order_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["inventory_alert_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type: Database["public"]["Enums"]["inventory_alert_type"]
          batch_id?: string | null
          created_at?: string
          dedup_key: string
          id?: string
          inventory_item_id?: string | null
          menu_item_id?: string | null
          message: string
          purchase_order_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["inventory_alert_status"]
          title: string
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type?: Database["public"]["Enums"]["inventory_alert_type"]
          batch_id?: string | null
          created_at?: string
          dedup_key?: string
          id?: string
          inventory_item_id?: string | null
          menu_item_id?: string | null
          message?: string
          purchase_order_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["inventory_alert_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_alerts_restaurant_id_batch_id_fkey"
            columns: ["restaurant_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "inventory_batches"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_alerts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_alerts_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_alerts_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_alerts_restaurant_id_purchase_order_id_fkey"
            columns: ["restaurant_id", "purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      inventory_batches: {
        Row: {
          batch_number: string
          created_at: string
          expiry_date: string | null
          goods_receipt_id: string | null
          id: string
          inventory_item_id: string
          location_id: string
          manufacturing_date: string | null
          notes: string | null
          original_quantity: number
          received_date: string
          remaining_quantity: number
          reserved_quantity: number
          restaurant_id: string
          status: Database["public"]["Enums"]["inventory_batch_status"]
          supplier_id: string | null
          unit_cost_paise: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          batch_number: string
          created_at?: string
          expiry_date?: string | null
          goods_receipt_id?: string | null
          id?: string
          inventory_item_id: string
          location_id: string
          manufacturing_date?: string | null
          notes?: string | null
          original_quantity: number
          received_date?: string
          remaining_quantity: number
          reserved_quantity?: number
          restaurant_id: string
          status?: Database["public"]["Enums"]["inventory_batch_status"]
          supplier_id?: string | null
          unit_cost_paise?: number
          updated_at?: string
          version?: number
        }
        Update: {
          batch_number?: string
          created_at?: string
          expiry_date?: string | null
          goods_receipt_id?: string | null
          id?: string
          inventory_item_id?: string
          location_id?: string
          manufacturing_date?: string | null
          notes?: string | null
          original_quantity?: number
          received_date?: string
          remaining_quantity?: number
          reserved_quantity?: number
          restaurant_id?: string
          status?: Database["public"]["Enums"]["inventory_batch_status"]
          supplier_id?: string | null
          unit_cost_paise?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_batches_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_batches_restaurant_id_goods_receipt_id_fkey"
            columns: ["restaurant_id", "goods_receipt_id"]
            isOneToOne: false
            referencedRelation: "goods_receipts"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_batches_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_batches_restaurant_id_location_id_fkey"
            columns: ["restaurant_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_batches_restaurant_id_supplier_id_fkey"
            columns: ["restaurant_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      inventory_categories: {
        Row: {
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_active: boolean
          item_type: Database["public"]["Enums"]["inventory_item_type"]
          name: string
          restaurant_id: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          item_type?: Database["public"]["Enums"]["inventory_item_type"]
          name: string
          restaurant_id: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          item_type?: Database["public"]["Enums"]["inventory_item_type"]
          name?: string
          restaurant_id?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_consumptions: {
        Row: {
          batch_id: string | null
          consumed_base_quantity: number
          created_at: string
          created_by: string | null
          event_stage: string
          id: string
          idempotency_key: string
          inventory_item_id: string
          kitchen_ticket_item_id: string | null
          location_id: string | null
          menu_item_id: string
          notes: string | null
          order_id: string
          order_item_id: string
          recipe_id: string | null
          recipe_version: number | null
          required_base_quantity: number
          restaurant_id: string
          shortage_quantity: number
          stock_movement_id: string | null
          total_cost_paise_snapshot: number
          unit_cost_paise_snapshot: number
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          consumed_base_quantity: number
          created_at?: string
          created_by?: string | null
          event_stage: string
          id?: string
          idempotency_key: string
          inventory_item_id: string
          kitchen_ticket_item_id?: string | null
          location_id?: string | null
          menu_item_id: string
          notes?: string | null
          order_id: string
          order_item_id: string
          recipe_id?: string | null
          recipe_version?: number | null
          required_base_quantity: number
          restaurant_id: string
          shortage_quantity?: number
          stock_movement_id?: string | null
          total_cost_paise_snapshot?: number
          unit_cost_paise_snapshot?: number
        }
        Update: {
          batch_id?: string | null
          consumed_base_quantity?: number
          created_at?: string
          created_by?: string | null
          event_stage?: string
          id?: string
          idempotency_key?: string
          inventory_item_id?: string
          kitchen_ticket_item_id?: string | null
          location_id?: string | null
          menu_item_id?: string
          notes?: string | null
          order_id?: string
          order_item_id?: string
          recipe_id?: string | null
          recipe_version?: number | null
          required_base_quantity?: number
          restaurant_id?: string
          shortage_quantity?: number
          stock_movement_id?: string | null
          total_cost_paise_snapshot?: number
          unit_cost_paise_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_consumptions_restaurant_id_batch_id_fkey"
            columns: ["restaurant_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "inventory_batches"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_consumptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_consumptions_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_consumptions_restaurant_id_location_id_fkey"
            columns: ["restaurant_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_consumptions_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_consumptions_restaurant_id_order_item_id_fkey"
            columns: ["restaurant_id", "order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_consumptions_restaurant_id_recipe_id_fkey"
            columns: ["restaurant_id", "recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_consumptions_stock_movement_id_fkey"
            columns: ["stock_movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_item_unit_conversions: {
        Row: {
          created_at: string
          factor: number
          from_unit_id: string
          id: string
          inventory_item_id: string
          notes: string | null
          restaurant_id: string
          to_unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          factor: number
          from_unit_id: string
          id?: string
          inventory_item_id: string
          notes?: string | null
          restaurant_id: string
          to_unit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          factor?: number
          from_unit_id?: string
          id?: string
          inventory_item_id?: string
          notes?: string | null
          restaurant_id?: string
          to_unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_item_unit_conversio_restaurant_id_inventory_item_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_item_unit_conversions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_unit_conversions_restaurant_id_from_unit_id_fkey"
            columns: ["restaurant_id", "from_unit_id"]
            isOneToOne: false
            referencedRelation: "inventory_units"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_item_unit_conversions_restaurant_id_to_unit_id_fkey"
            columns: ["restaurant_id", "to_unit_id"]
            isOneToOne: false
            referencedRelation: "inventory_units"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          average_cost_paise: number
          base_unit_id: string | null
          category_id: string | null
          created_at: string
          current_quantity: number
          current_unit_cost_paise: number
          default_location_id: string | null
          deleted_at: string | null
          expiry_warning_days: number
          id: string
          image_path: string | null
          is_active: boolean
          item_type: Database["public"]["Enums"]["inventory_item_type"]
          last_purchase_cost_paise: number
          low_stock_threshold: number
          max_stock_level: number | null
          name: string
          notes: string | null
          preferred_supplier_id: string | null
          purchase_to_base_factor: number
          purchase_unit: string | null
          purchase_unit_id: string | null
          reserved_quantity: number
          restaurant_id: string
          sku: string
          track_batches: boolean
          track_expiry: boolean
          unit: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          average_cost_paise?: number
          base_unit_id?: string | null
          category_id?: string | null
          created_at?: string
          current_quantity?: number
          current_unit_cost_paise?: number
          default_location_id?: string | null
          deleted_at?: string | null
          expiry_warning_days?: number
          id?: string
          image_path?: string | null
          is_active?: boolean
          item_type?: Database["public"]["Enums"]["inventory_item_type"]
          last_purchase_cost_paise?: number
          low_stock_threshold?: number
          max_stock_level?: number | null
          name: string
          notes?: string | null
          preferred_supplier_id?: string | null
          purchase_to_base_factor?: number
          purchase_unit?: string | null
          purchase_unit_id?: string | null
          reserved_quantity?: number
          restaurant_id: string
          sku: string
          track_batches?: boolean
          track_expiry?: boolean
          unit: string
          updated_at?: string
          version?: number
        }
        Update: {
          average_cost_paise?: number
          base_unit_id?: string | null
          category_id?: string | null
          created_at?: string
          current_quantity?: number
          current_unit_cost_paise?: number
          default_location_id?: string | null
          deleted_at?: string | null
          expiry_warning_days?: number
          id?: string
          image_path?: string | null
          is_active?: boolean
          item_type?: Database["public"]["Enums"]["inventory_item_type"]
          last_purchase_cost_paise?: number
          low_stock_threshold?: number
          max_stock_level?: number | null
          name?: string
          notes?: string | null
          preferred_supplier_id?: string | null
          purchase_to_base_factor?: number
          purchase_unit?: string | null
          purchase_unit_id?: string | null
          reserved_quantity?: number
          restaurant_id?: string
          sku?: string
          track_batches?: boolean
          track_expiry?: boolean
          unit?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_inventory_items_base_unit"
            columns: ["restaurant_id", "base_unit_id"]
            isOneToOne: false
            referencedRelation: "inventory_units"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_inventory_items_category"
            columns: ["restaurant_id", "category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_inventory_items_location"
            columns: ["restaurant_id", "default_location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_inventory_items_purchase_unit"
            columns: ["restaurant_id", "purchase_unit_id"]
            isOneToOne: false
            referencedRelation: "inventory_units"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_inventory_items_supplier"
            columns: ["restaurant_id", "preferred_supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_locations: {
        Row: {
          code: string
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_active: boolean
          is_default: boolean
          location_type: string
          name: string
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          location_type?: string
          name: string
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          location_type?: string
          name?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_locations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_settings: {
        Row: {
          auto_consumption_enabled: boolean
          batch_tracking_default: boolean
          consumption_trigger: Database["public"]["Enums"]["inventory_consumption_trigger"]
          created_at: string
          default_location_id: string | null
          default_valuation_method: Database["public"]["Enums"]["inventory_valuation_method"]
          expiry_warning_days: number
          id: string
          insufficient_stock_policy: Database["public"]["Enums"]["inventory_shortage_policy"]
          low_stock_threshold_multiplier: number
          notify_expiry_enabled: boolean
          notify_low_stock_enabled: boolean
          notify_unmapped_recipe_enabled: boolean
          purchase_approval_required: boolean
          reserve_stock_on_order_accept: boolean
          restaurant_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          auto_consumption_enabled?: boolean
          batch_tracking_default?: boolean
          consumption_trigger?: Database["public"]["Enums"]["inventory_consumption_trigger"]
          created_at?: string
          default_location_id?: string | null
          default_valuation_method?: Database["public"]["Enums"]["inventory_valuation_method"]
          expiry_warning_days?: number
          id?: string
          insufficient_stock_policy?: Database["public"]["Enums"]["inventory_shortage_policy"]
          low_stock_threshold_multiplier?: number
          notify_expiry_enabled?: boolean
          notify_low_stock_enabled?: boolean
          notify_unmapped_recipe_enabled?: boolean
          purchase_approval_required?: boolean
          reserve_stock_on_order_accept?: boolean
          restaurant_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          auto_consumption_enabled?: boolean
          batch_tracking_default?: boolean
          consumption_trigger?: Database["public"]["Enums"]["inventory_consumption_trigger"]
          created_at?: string
          default_location_id?: string | null
          default_valuation_method?: Database["public"]["Enums"]["inventory_valuation_method"]
          expiry_warning_days?: number
          id?: string
          insufficient_stock_policy?: Database["public"]["Enums"]["inventory_shortage_policy"]
          low_stock_threshold_multiplier?: number
          notify_expiry_enabled?: boolean
          notify_low_stock_enabled?: boolean
          notify_unmapped_recipe_enabled?: boolean
          purchase_approval_required?: boolean
          reserve_stock_on_order_accept?: boolean
          restaurant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_settings_restaurant_id_default_location_id_fkey"
            columns: ["restaurant_id", "default_location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_stock_balances: {
        Row: {
          id: string
          inventory_item_id: string
          location_id: string
          on_hand_quantity: number
          reserved_quantity: number
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          inventory_item_id: string
          location_id: string
          on_hand_quantity?: number
          reserved_quantity?: number
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          inventory_item_id?: string
          location_id?: string
          on_hand_quantity?: number
          reserved_quantity?: number
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stock_balances_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_stock_balances_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_stock_balances_restaurant_id_location_id_fkey"
            columns: ["restaurant_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      inventory_stock_count_items: {
        Row: {
          adjustment_reason: string | null
          counted_quantity: number
          expected_quantity: number
          id: string
          inventory_item_id: string
          item_version_snapshot: number
          restaurant_id: string
          stock_count_id: string
          stock_movement_id: string | null
          unit_cost_paise_snapshot: number
          updated_at: string
          variance_quantity: number | null
        }
        ComputedFields: never
        Insert: {
          adjustment_reason?: string | null
          counted_quantity?: number
          expected_quantity?: number
          id?: string
          inventory_item_id: string
          item_version_snapshot?: number
          restaurant_id: string
          stock_count_id: string
          stock_movement_id?: string | null
          unit_cost_paise_snapshot?: number
          updated_at?: string
          variance_quantity?: never
        }
        Update: {
          adjustment_reason?: string | null
          counted_quantity?: number
          expected_quantity?: number
          id?: string
          inventory_item_id?: string
          item_version_snapshot?: number
          restaurant_id?: string
          stock_count_id?: string
          stock_movement_id?: string | null
          unit_cost_paise_snapshot?: number
          updated_at?: string
          variance_quantity?: never
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stock_count_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_stock_count_items_restaurant_id_inventory_item_i_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_stock_count_items_restaurant_id_stock_count_id_fkey"
            columns: ["restaurant_id", "stock_count_id"]
            isOneToOne: false
            referencedRelation: "inventory_stock_counts"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_stock_count_items_stock_movement_id_fkey"
            columns: ["stock_movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_stock_counts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          count_number: string
          created_at: string
          id: string
          location_id: string | null
          notes: string | null
          restaurant_id: string
          started_at: string
          started_by: string | null
          status: Database["public"]["Enums"]["inventory_count_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          count_number: string
          created_at?: string
          id?: string
          location_id?: string | null
          notes?: string | null
          restaurant_id: string
          started_at?: string
          started_by?: string | null
          status?: Database["public"]["Enums"]["inventory_count_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          count_number?: string
          created_at?: string
          id?: string
          location_id?: string | null
          notes?: string | null
          restaurant_id?: string
          started_at?: string
          started_by?: string | null
          status?: Database["public"]["Enums"]["inventory_count_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stock_counts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_stock_counts_restaurant_id_location_id_fkey"
            columns: ["restaurant_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      inventory_units: {
        Row: {
          base_unit_code: string
          code: string
          conversion_factor_to_base: number
          created_at: string
          id: string
          is_active: boolean
          is_base_unit: boolean
          is_system: boolean
          name: string
          restaurant_id: string
          symbol: string
          unit_family: Database["public"]["Enums"]["inventory_unit_family"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_unit_code: string
          code: string
          conversion_factor_to_base?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_base_unit?: boolean
          is_system?: boolean
          name: string
          restaurant_id: string
          symbol: string
          unit_family: Database["public"]["Enums"]["inventory_unit_family"]
          updated_at?: string
        }
        Update: {
          base_unit_code?: string
          code?: string
          conversion_factor_to_base?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_base_unit?: boolean
          is_system?: boolean
          name?: string
          restaurant_id?: string
          symbol?: string
          unit_family?: Database["public"]["Enums"]["inventory_unit_family"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_units_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_wastage: {
        Row: {
          already_consumed_in_prep: boolean
          base_quantity: number
          batch_id: string | null
          created_at: string
          estimated_cost_paise: number
          id: string
          inventory_item_id: string
          location_id: string | null
          notes: string | null
          order_id: string | null
          quantity: number
          reason: Database["public"]["Enums"]["inventory_wastage_reason"]
          recorded_at: string
          recorded_by: string | null
          restaurant_id: string
          stock_movement_id: string | null
          unit_code: string
          unit_cost_paise_snapshot: number
        }
        ComputedFields: never
        Insert: {
          already_consumed_in_prep?: boolean
          base_quantity: number
          batch_id?: string | null
          created_at?: string
          estimated_cost_paise?: number
          id?: string
          inventory_item_id: string
          location_id?: string | null
          notes?: string | null
          order_id?: string | null
          quantity: number
          reason: Database["public"]["Enums"]["inventory_wastage_reason"]
          recorded_at?: string
          recorded_by?: string | null
          restaurant_id: string
          stock_movement_id?: string | null
          unit_code: string
          unit_cost_paise_snapshot?: number
        }
        Update: {
          already_consumed_in_prep?: boolean
          base_quantity?: number
          batch_id?: string | null
          created_at?: string
          estimated_cost_paise?: number
          id?: string
          inventory_item_id?: string
          location_id?: string | null
          notes?: string | null
          order_id?: string | null
          quantity?: number
          reason?: Database["public"]["Enums"]["inventory_wastage_reason"]
          recorded_at?: string
          recorded_by?: string | null
          restaurant_id?: string
          stock_movement_id?: string | null
          unit_code?: string
          unit_cost_paise_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_wastage_restaurant_id_batch_id_fkey"
            columns: ["restaurant_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "inventory_batches"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_wastage_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_wastage_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_wastage_restaurant_id_location_id_fkey"
            columns: ["restaurant_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_wastage_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "inventory_wastage_stock_movement_id_fkey"
            columns: ["stock_movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_counters: {
        Row: {
          financial_year_code: string
          last_credit_note_seq: number
          last_draft_seq: number
          last_invoice_seq: number
          last_refund_seq: number
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          financial_year_code: string
          last_credit_note_seq?: number
          last_draft_seq?: number
          last_invoice_seq?: number
          last_refund_seq?: number
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          financial_year_code?: string
          last_credit_note_seq?: number
          last_draft_seq?: number
          last_invoice_seq?: number
          last_refund_seq?: number
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_counters_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_discounts: {
        Row: {
          applied_by: string | null
          approved_by: string | null
          computed_discount_paise: number
          created_at: string
          discount_value: number
          id: string
          invoice_id: string
          invoice_item_id: string | null
          reason: string
          restaurant_id: string
          scope: Database["public"]["Enums"]["discount_scope"]
          value_type: Database["public"]["Enums"]["discount_value_type"]
        }
        ComputedFields: never
        Insert: {
          applied_by?: string | null
          approved_by?: string | null
          computed_discount_paise?: number
          created_at?: string
          discount_value: number
          id?: string
          invoice_id: string
          invoice_item_id?: string | null
          reason: string
          restaurant_id: string
          scope: Database["public"]["Enums"]["discount_scope"]
          value_type: Database["public"]["Enums"]["discount_value_type"]
        }
        Update: {
          applied_by?: string | null
          approved_by?: string | null
          computed_discount_paise?: number
          created_at?: string
          discount_value?: number
          id?: string
          invoice_id?: string
          invoice_item_id?: string | null
          reason?: string
          restaurant_id?: string
          scope?: Database["public"]["Enums"]["discount_scope"]
          value_type?: Database["public"]["Enums"]["discount_value_type"]
        }
        Relationships: [
          {
            foreignKeyName: "invoice_discounts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_discounts_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "invoice_discounts_restaurant_id_invoice_item_id_fkey"
            columns: ["restaurant_id", "invoice_item_id"]
            isOneToOne: false
            referencedRelation: "invoice_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          addons_summary_snapshot: NonNullable<Json>
          allocated_invoice_discount_paise: number
          cgst_paise: number
          created_at: string
          gross_line_paise: number
          hsn_sac_code: string | null
          id: string
          igst_paise: number
          invoice_id: string
          item_discount_paise: number
          item_name_snapshot: string
          line_total_paise: number
          menu_item_id: string | null
          net_line_total_paise: number
          order_item_id: string | null
          quantity: number
          restaurant_id: string
          sgst_paise: number
          tax_exempt: boolean
          tax_inclusive: boolean
          tax_rate_bps: number
          taxable_value_paise: number
          total_tax_paise: number
          unit_price_paise: number
          variant_name_snapshot: string | null
        }
        ComputedFields: never
        Insert: {
          addons_summary_snapshot?: NonNullable<Json>
          allocated_invoice_discount_paise?: number
          cgst_paise?: number
          created_at?: string
          gross_line_paise?: number
          hsn_sac_code?: string | null
          id?: string
          igst_paise?: number
          invoice_id: string
          item_discount_paise?: number
          item_name_snapshot: string
          line_total_paise: number
          menu_item_id?: string | null
          net_line_total_paise?: number
          order_item_id?: string | null
          quantity: number
          restaurant_id: string
          sgst_paise?: number
          tax_exempt?: boolean
          tax_inclusive?: boolean
          tax_rate_bps?: number
          taxable_value_paise?: number
          total_tax_paise?: number
          unit_price_paise: number
          variant_name_snapshot?: string | null
        }
        Update: {
          addons_summary_snapshot?: NonNullable<Json>
          allocated_invoice_discount_paise?: number
          cgst_paise?: number
          created_at?: string
          gross_line_paise?: number
          hsn_sac_code?: string | null
          id?: string
          igst_paise?: number
          invoice_id?: string
          item_discount_paise?: number
          item_name_snapshot?: string
          line_total_paise?: number
          menu_item_id?: string | null
          net_line_total_paise?: number
          order_item_id?: string | null
          quantity?: number
          restaurant_id?: string
          sgst_paise?: number
          tax_exempt?: boolean
          tax_inclusive?: boolean
          tax_rate_bps?: number
          taxable_value_paise?: number
          total_tax_paise?: number
          unit_price_paise?: number
          variant_name_snapshot?: string | null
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
      invoice_splits: {
        Row: {
          allocated_discount_paise: number
          allocated_round_off_paise: number
          allocated_subtotal_paise: number
          allocated_tax_paise: number
          allocated_total_paise: number
          created_at: string
          id: string
          invoice_id: string
          item_allocations: NonNullable<Json>
          label: string
          paid_paise: number
          restaurant_id: string
          split_index: number
          split_mode: Database["public"]["Enums"]["split_mode"]
          status: string
          updated_at: string
          upi_transaction_ref: string | null
          upi_uri: string | null
        }
        ComputedFields: never
        Insert: {
          allocated_discount_paise?: number
          allocated_round_off_paise?: number
          allocated_subtotal_paise?: number
          allocated_tax_paise?: number
          allocated_total_paise: number
          created_at?: string
          id?: string
          invoice_id: string
          item_allocations?: NonNullable<Json>
          label: string
          paid_paise?: number
          restaurant_id: string
          split_index: number
          split_mode: Database["public"]["Enums"]["split_mode"]
          status?: string
          updated_at?: string
          upi_transaction_ref?: string | null
          upi_uri?: string | null
        }
        Update: {
          allocated_discount_paise?: number
          allocated_round_off_paise?: number
          allocated_subtotal_paise?: number
          allocated_tax_paise?: number
          allocated_total_paise?: number
          created_at?: string
          id?: string
          invoice_id?: string
          item_allocations?: NonNullable<Json>
          label?: string
          paid_paise?: number
          restaurant_id?: string
          split_index?: number
          split_mode?: Database["public"]["Enums"]["split_mode"]
          status?: string
          updated_at?: string
          upi_transaction_ref?: string | null
          upi_uri?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_splits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_splits_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      invoice_tax_details: {
        Row: {
          cgst_paise: number
          created_at: string
          hsn_sac_code: string
          id: string
          igst_paise: number
          invoice_id: string
          restaurant_id: string
          sgst_paise: number
          tax_rate_bps: number
          tax_supply_type: Database["public"]["Enums"]["tax_supply_type"]
          taxable_paise: number
          total_tax_paise: number
        }
        ComputedFields: never
        Insert: {
          cgst_paise?: number
          created_at?: string
          hsn_sac_code?: string
          id?: string
          igst_paise?: number
          invoice_id: string
          restaurant_id: string
          sgst_paise?: number
          tax_rate_bps: number
          tax_supply_type: Database["public"]["Enums"]["tax_supply_type"]
          taxable_paise?: number
          total_tax_paise?: number
        }
        Update: {
          cgst_paise?: number
          created_at?: string
          hsn_sac_code?: string
          id?: string
          igst_paise?: number
          invoice_id?: string
          restaurant_id?: string
          sgst_paise?: number
          tax_rate_bps?: number
          tax_supply_type?: Database["public"]["Enums"]["tax_supply_type"]
          taxable_paise?: number
          total_tax_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_tax_details_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_tax_details_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      invoices: {
        Row: {
          billing_mode: Database["public"]["Enums"]["billing_mode"]
          cashier_name_snapshot: string | null
          cashier_user_id: string | null
          cgst_total_paise: number
          created_at: string
          customer_gstin_snapshot: string | null
          customer_id: string | null
          customer_name_snapshot: string | null
          customer_phone_snapshot: string | null
          discount_paise: number
          finalized_at: string | null
          finalized_by: string | null
          financial_year_code: string
          gst_enabled_snapshot: boolean
          id: string
          idempotency_key: string | null
          igst_total_paise: number
          invoice_discount_total_paise: number
          invoice_number: string
          issued_at: string | null
          item_discount_total_paise: number
          last_printed_at: string | null
          merchant_payee_name_snapshot: string | null
          merchant_upi_id_snapshot: string | null
          notes: string | null
          outstanding_paise: number
          overpayment_paise: number
          paid_at: string | null
          paid_paise: number
          place_of_supply_state_code: string | null
          public_receipt_expires_at: string | null
          public_receipt_token_hash: string | null
          refunded_paise: number
          reprint_count: number
          restaurant_id: string
          round_off_paise: number
          service_charge_paise: number
          session_id: string | null
          settlement_status: Database["public"]["Enums"]["invoice_settlement_status"]
          sgst_total_paise: number
          status: Database["public"]["Enums"]["invoice_status"]
          subtotal_paise: number
          supplier_address_snapshot: string | null
          supplier_gstin_snapshot: string | null
          supplier_legal_name_snapshot: string | null
          supplier_state_code: string | null
          table_id: string | null
          table_label_snapshot: string | null
          tax_inclusive_snapshot: boolean
          tax_paise: number
          tax_supply_type: Database["public"]["Enums"]["tax_supply_type"]
          taxable_subtotal_paise: number
          total_paise: number
          updated_at: string
          upi_uri_snapshot: string | null
          version: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          billing_mode?: Database["public"]["Enums"]["billing_mode"]
          cashier_name_snapshot?: string | null
          cashier_user_id?: string | null
          cgst_total_paise?: number
          created_at?: string
          customer_gstin_snapshot?: string | null
          customer_id?: string | null
          customer_name_snapshot?: string | null
          customer_phone_snapshot?: string | null
          discount_paise?: number
          finalized_at?: string | null
          finalized_by?: string | null
          financial_year_code?: string
          gst_enabled_snapshot?: boolean
          id?: string
          idempotency_key?: string | null
          igst_total_paise?: number
          invoice_discount_total_paise?: number
          invoice_number: string
          issued_at?: string | null
          item_discount_total_paise?: number
          last_printed_at?: string | null
          merchant_payee_name_snapshot?: string | null
          merchant_upi_id_snapshot?: string | null
          notes?: string | null
          outstanding_paise?: number
          overpayment_paise?: number
          paid_at?: string | null
          paid_paise?: number
          place_of_supply_state_code?: string | null
          public_receipt_expires_at?: string | null
          public_receipt_token_hash?: string | null
          refunded_paise?: number
          reprint_count?: number
          restaurant_id: string
          round_off_paise?: number
          service_charge_paise?: number
          session_id?: string | null
          settlement_status?: Database["public"]["Enums"]["invoice_settlement_status"]
          sgst_total_paise?: number
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal_paise: number
          supplier_address_snapshot?: string | null
          supplier_gstin_snapshot?: string | null
          supplier_legal_name_snapshot?: string | null
          supplier_state_code?: string | null
          table_id?: string | null
          table_label_snapshot?: string | null
          tax_inclusive_snapshot?: boolean
          tax_paise?: number
          tax_supply_type?: Database["public"]["Enums"]["tax_supply_type"]
          taxable_subtotal_paise?: number
          total_paise: number
          updated_at?: string
          upi_uri_snapshot?: string | null
          version?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          billing_mode?: Database["public"]["Enums"]["billing_mode"]
          cashier_name_snapshot?: string | null
          cashier_user_id?: string | null
          cgst_total_paise?: number
          created_at?: string
          customer_gstin_snapshot?: string | null
          customer_id?: string | null
          customer_name_snapshot?: string | null
          customer_phone_snapshot?: string | null
          discount_paise?: number
          finalized_at?: string | null
          finalized_by?: string | null
          financial_year_code?: string
          gst_enabled_snapshot?: boolean
          id?: string
          idempotency_key?: string | null
          igst_total_paise?: number
          invoice_discount_total_paise?: number
          invoice_number?: string
          issued_at?: string | null
          item_discount_total_paise?: number
          last_printed_at?: string | null
          merchant_payee_name_snapshot?: string | null
          merchant_upi_id_snapshot?: string | null
          notes?: string | null
          outstanding_paise?: number
          overpayment_paise?: number
          paid_at?: string | null
          paid_paise?: number
          place_of_supply_state_code?: string | null
          public_receipt_expires_at?: string | null
          public_receipt_token_hash?: string | null
          refunded_paise?: number
          reprint_count?: number
          restaurant_id?: string
          round_off_paise?: number
          service_charge_paise?: number
          session_id?: string | null
          settlement_status?: Database["public"]["Enums"]["invoice_settlement_status"]
          sgst_total_paise?: number
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal_paise?: number
          supplier_address_snapshot?: string | null
          supplier_gstin_snapshot?: string | null
          supplier_legal_name_snapshot?: string | null
          supplier_state_code?: string | null
          table_id?: string | null
          table_label_snapshot?: string | null
          tax_inclusive_snapshot?: boolean
          tax_paise?: number
          tax_supply_type?: Database["public"]["Enums"]["tax_supply_type"]
          taxable_subtotal_paise?: number
          total_paise?: number
          updated_at?: string
          upi_uri_snapshot?: string | null
          version?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_invoices_table_same_tenant"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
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
      kitchen_print_jobs: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          is_reprint: boolean
          paper_size: string
          print_sequence: number
          printed_by: string | null
          restaurant_id: string
          station_id: string | null
          status: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          is_reprint?: boolean
          paper_size?: string
          print_sequence?: number
          printed_by?: string | null
          restaurant_id: string
          station_id?: string | null
          status?: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          is_reprint?: boolean
          paper_size?: string
          print_sequence?: number
          printed_by?: string | null
          restaurant_id?: string
          station_id?: string | null
          status?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_print_jobs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_print_jobs_restaurant_id_station_id_fkey"
            columns: ["restaurant_id", "station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_print_jobs_restaurant_id_ticket_id_fkey"
            columns: ["restaurant_id", "ticket_id"]
            isOneToOne: false
            referencedRelation: "kitchen_tickets"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      kitchen_settings: {
        Row: {
          auto_print_on_accept: boolean
          created_at: string
          default_paper_size: string
          default_prep_minutes: number
          default_station_id: string | null
          delay_warning_minutes: number
          food_ready_channel_key: string | null
          food_ready_display_enabled: boolean
          food_ready_token: string | null
          id: string
          kitchen_theme_preference: string
          restaurant_id: string
          routing_mode: Database["public"]["Enums"]["kitchen_routing_mode"]
          sound_alerts_enabled: boolean
          ticket_display_density: string
          updated_at: string
          urgent_delay_minutes: number
          version: number
        }
        ComputedFields: never
        Insert: {
          auto_print_on_accept?: boolean
          created_at?: string
          default_paper_size?: string
          default_prep_minutes?: number
          default_station_id?: string | null
          delay_warning_minutes?: number
          food_ready_channel_key?: string | null
          food_ready_display_enabled?: boolean
          food_ready_token?: string | null
          id?: string
          kitchen_theme_preference?: string
          restaurant_id: string
          routing_mode?: Database["public"]["Enums"]["kitchen_routing_mode"]
          sound_alerts_enabled?: boolean
          ticket_display_density?: string
          updated_at?: string
          urgent_delay_minutes?: number
          version?: number
        }
        Update: {
          auto_print_on_accept?: boolean
          created_at?: string
          default_paper_size?: string
          default_prep_minutes?: number
          default_station_id?: string | null
          delay_warning_minutes?: number
          food_ready_channel_key?: string | null
          food_ready_display_enabled?: boolean
          food_ready_token?: string | null
          id?: string
          kitchen_theme_preference?: string
          restaurant_id?: string
          routing_mode?: Database["public"]["Enums"]["kitchen_routing_mode"]
          sound_alerts_enabled?: boolean
          ticket_display_density?: string
          updated_at?: string
          urgent_delay_minutes?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_settings_restaurant_id_default_station_id_fkey"
            columns: ["restaurant_id", "default_station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      kitchen_station_members: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: string
          is_active: boolean
          is_lead: boolean
          restaurant_id: string
          station_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_lead?: boolean
          restaurant_id: string
          station_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_lead?: boolean
          restaurant_id?: string
          station_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_station_members_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_station_members_restaurant_id_station_id_fkey"
            columns: ["restaurant_id", "station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_station_members_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurant_members"
            referencedColumns: ["restaurant_id", "user_id"]
          },
        ]
      }
      kitchen_stations: {
        Row: {
          code: string
          color_hex: string
          created_at: string
          default_prep_minutes: number
          deleted_at: string | null
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          is_default_fallback: boolean
          name: string
          restaurant_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          code: string
          color_hex?: string
          created_at?: string
          default_prep_minutes?: number
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          is_default_fallback?: boolean
          name: string
          restaurant_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          code?: string
          color_hex?: string
          created_at?: string
          default_prep_minutes?: number
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          is_default_fallback?: boolean
          name?: string
          restaurant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_stations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      kitchen_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          event_kind: string
          from_priority: string | null
          from_status: string | null
          id: string
          metadata: NonNullable<Json>
          quantity_delta: number | null
          reason: string | null
          restaurant_id: string
          ticket_id: string
          ticket_item_id: string | null
          to_priority: string | null
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          event_kind: string
          from_priority?: string | null
          from_status?: string | null
          id?: string
          metadata?: NonNullable<Json>
          quantity_delta?: number | null
          reason?: string | null
          restaurant_id: string
          ticket_id: string
          ticket_item_id?: string | null
          to_priority?: string | null
          to_status?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          event_kind?: string
          from_priority?: string | null
          from_status?: string | null
          id?: string
          metadata?: NonNullable<Json>
          quantity_delta?: number | null
          reason?: string | null
          restaurant_id?: string
          ticket_id?: string
          ticket_item_id?: string | null
          to_priority?: string | null
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_status_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_status_history_restaurant_id_ticket_id_fkey"
            columns: ["restaurant_id", "ticket_id"]
            isOneToOne: false
            referencedRelation: "kitchen_tickets"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_status_history_restaurant_id_ticket_item_id_fkey"
            columns: ["restaurant_id", "ticket_item_id"]
            isOneToOne: false
            referencedRelation: "kitchen_ticket_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      kitchen_ticket_items: {
        Row: {
          addons_summary_snapshot: NonNullable<Json>
          allergen_notes_snapshot: string | null
          allergens_snapshot: string[]
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_quantity: number
          created_at: string
          dietary_tags_snapshot: string[]
          expected_prep_minutes: number
          id: string
          item_name_snapshot: string
          menu_item_id: string
          order_id: string
          order_item_id: string
          ordered_quantity: number
          preparing_quantity: number
          ready_at: string | null
          ready_quantity: number
          restaurant_id: string
          served_at: string | null
          served_by: string | null
          served_quantity: number
          special_instructions: string | null
          started_at: string | null
          station_dedup_key: string
          station_id: string | null
          status: Database["public"]["Enums"]["kitchen_item_status"]
          ticket_id: string
          updated_at: string
          updated_by: string | null
          variant_name_snapshot: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          addons_summary_snapshot?: NonNullable<Json>
          allergen_notes_snapshot?: string | null
          allergens_snapshot?: string[]
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_quantity?: number
          created_at?: string
          dietary_tags_snapshot?: string[]
          expected_prep_minutes?: number
          id?: string
          item_name_snapshot: string
          menu_item_id: string
          order_id: string
          order_item_id: string
          ordered_quantity: number
          preparing_quantity?: number
          ready_at?: string | null
          ready_quantity?: number
          restaurant_id: string
          served_at?: string | null
          served_by?: string | null
          served_quantity?: number
          special_instructions?: string | null
          started_at?: string | null
          station_dedup_key?: string
          station_id?: string | null
          status?: Database["public"]["Enums"]["kitchen_item_status"]
          ticket_id: string
          updated_at?: string
          updated_by?: string | null
          variant_name_snapshot?: string | null
          version?: number
        }
        Update: {
          addons_summary_snapshot?: NonNullable<Json>
          allergen_notes_snapshot?: string | null
          allergens_snapshot?: string[]
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_quantity?: number
          created_at?: string
          dietary_tags_snapshot?: string[]
          expected_prep_minutes?: number
          id?: string
          item_name_snapshot?: string
          menu_item_id?: string
          order_id?: string
          order_item_id?: string
          ordered_quantity?: number
          preparing_quantity?: number
          ready_at?: string | null
          ready_quantity?: number
          restaurant_id?: string
          served_at?: string | null
          served_by?: string | null
          served_quantity?: number
          special_instructions?: string | null
          started_at?: string | null
          station_dedup_key?: string
          station_id?: string | null
          status?: Database["public"]["Enums"]["kitchen_item_status"]
          ticket_id?: string
          updated_at?: string
          updated_by?: string | null
          variant_name_snapshot?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_ticket_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_ticket_items_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_ticket_items_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_ticket_items_restaurant_id_order_item_id_fkey"
            columns: ["restaurant_id", "order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_ticket_items_restaurant_id_station_id_fkey"
            columns: ["restaurant_id", "station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_ticket_items_restaurant_id_ticket_id_fkey"
            columns: ["restaurant_id", "ticket_id"]
            isOneToOne: false
            referencedRelation: "kitchen_tickets"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      kitchen_tickets: {
        Row: {
          accepted_at: string
          assigned_chef_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          expected_prep_minutes: number
          floor_section_snapshot: string | null
          id: string
          is_fallback_unassigned: boolean
          last_printed_at: string | null
          order_id: string
          order_number_snapshot: string
          order_source: Database["public"]["Enums"]["order_source"]
          prep_started_at: string | null
          priority: Database["public"]["Enums"]["kitchen_priority"]
          priority_reason: string | null
          ready_at: string | null
          reprint_count: number
          restaurant_id: string
          session_id: string
          station_color_snapshot: string
          station_dedup_key: string
          station_id: string | null
          station_name_snapshot: string
          status: Database["public"]["Enums"]["kitchen_ticket_status"]
          table_id: string
          table_label_snapshot: string
          ticket_number: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at: string
          assigned_chef_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          expected_prep_minutes?: number
          floor_section_snapshot?: string | null
          id?: string
          is_fallback_unassigned?: boolean
          last_printed_at?: string | null
          order_id: string
          order_number_snapshot: string
          order_source: Database["public"]["Enums"]["order_source"]
          prep_started_at?: string | null
          priority?: Database["public"]["Enums"]["kitchen_priority"]
          priority_reason?: string | null
          ready_at?: string | null
          reprint_count?: number
          restaurant_id: string
          session_id: string
          station_color_snapshot?: string
          station_dedup_key?: string
          station_id?: string | null
          station_name_snapshot: string
          status?: Database["public"]["Enums"]["kitchen_ticket_status"]
          table_id: string
          table_label_snapshot: string
          ticket_number: string
          updated_at?: string
          version?: number
        }
        Update: {
          accepted_at?: string
          assigned_chef_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          expected_prep_minutes?: number
          floor_section_snapshot?: string | null
          id?: string
          is_fallback_unassigned?: boolean
          last_printed_at?: string | null
          order_id?: string
          order_number_snapshot?: string
          order_source?: Database["public"]["Enums"]["order_source"]
          prep_started_at?: string | null
          priority?: Database["public"]["Enums"]["kitchen_priority"]
          priority_reason?: string | null
          ready_at?: string | null
          reprint_count?: number
          restaurant_id?: string
          session_id?: string
          station_color_snapshot?: string
          station_dedup_key?: string
          station_id?: string | null
          station_name_snapshot?: string
          status?: Database["public"]["Enums"]["kitchen_ticket_status"]
          table_id?: string
          table_label_snapshot?: string
          ticket_number?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_tickets_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_tickets_restaurant_id_order_id_fkey"
            columns: ["restaurant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_tickets_restaurant_id_session_id_fkey"
            columns: ["restaurant_id", "session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_tickets_restaurant_id_station_id_fkey"
            columns: ["restaurant_id", "station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "kitchen_tickets_restaurant_id_table_id_fkey"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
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
      notification_events: {
        Row: {
          id: string
          restaurant_id: string | null
          event_type: string
          category: string
          priority: string
          actor_user_id: string | null
          entity_type: string | null
          entity_id: string | null
          payload: Json
          idempotency_key: string | null
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id?: string | null
          event_type: string
          category?: string
          priority?: string
          actor_user_id?: string | null
          entity_type?: string | null
          entity_id?: string | null
          payload?: Json
          idempotency_key?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string | null
          event_type?: string
          category?: string
          priority?: string
          actor_user_id?: string | null
          entity_type?: string | null
          entity_id?: string | null
          payload?: Json
          idempotency_key?: string | null
          created_at?: string
        }
        Relationships: []
      }
      notification_templates: {
        Row: {
          id: string
          restaurant_id: string
          name: string
          event_type: string
          channel: Database["public"]["Enums"]["notification_channel"]
          language: string
          title_template: string
          body_template: string
          version: number
          is_active: boolean
          created_by: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          name: string
          event_type: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          language?: string
          title_template: string
          body_template: string
          version?: number
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          name?: string
          event_type?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          language?: string
          title_template?: string
          body_template?: string
          version?: number
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_rules: {
        Row: {
          id: string
          restaurant_id: string
          name: string
          trigger_event: string
          conditions: Json
          recipient_strategy: string
          channel: Database["public"]["Enums"]["notification_channel"]
          template_id: string | null
          delay_seconds: number
          cooldown_seconds: number
          respect_quiet_hours: boolean
          is_active: boolean
          created_by: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          name: string
          trigger_event: string
          conditions?: Json
          recipient_strategy: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          template_id?: string | null
          delay_seconds?: number
          cooldown_seconds?: number
          respect_quiet_hours?: boolean
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          name?: string
          trigger_event?: string
          conditions?: Json
          recipient_strategy?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          template_id?: string | null
          delay_seconds?: number
          cooldown_seconds?: number
          respect_quiet_hours?: boolean
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          id: string
          restaurant_id: string
          user_id: string
          in_app_enabled: boolean
          web_push_enabled: boolean
          email_enabled: boolean
          desktop_enabled: boolean
          sound_enabled: boolean
          sound_volume: number
          preferred_language: string
          quiet_hours_start: string | null
          quiet_hours_end: string | null
          category_settings: Json
          report_subscriptions: Json
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          user_id: string
          in_app_enabled?: boolean
          web_push_enabled?: boolean
          email_enabled?: boolean
          desktop_enabled?: boolean
          sound_enabled?: boolean
          sound_volume?: number
          preferred_language?: string
          quiet_hours_start?: string | null
          quiet_hours_end?: string | null
          category_settings?: Json
          report_subscriptions?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          user_id?: string
          in_app_enabled?: boolean
          web_push_enabled?: boolean
          email_enabled?: boolean
          desktop_enabled?: boolean
          sound_enabled?: boolean
          sound_volume?: number
          preferred_language?: string
          quiet_hours_start?: string | null
          quiet_hours_end?: string | null
          category_settings?: Json
          report_subscriptions?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      scheduled_notifications: {
        Row: {
          id: string
          restaurant_id: string
          name: string
          report_type: string
          schedule_cron: string
          timezone: string
          channel: Database["public"]["Enums"]["notification_channel"]
          recipient_roles: string[]
          is_enabled: boolean
          last_run_at: string | null
          next_run_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          name: string
          report_type: string
          schedule_cron: string
          timezone?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          recipient_roles?: string[]
          is_enabled?: boolean
          last_run_at?: string | null
          next_run_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          name?: string
          report_type?: string
          schedule_cron?: string
          timezone?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          recipient_roles?: string[]
          is_enabled?: boolean
          last_run_at?: string | null
          next_run_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_delivery_jobs: {
        Row: {
          id: string
          restaurant_id: string | null
          event_id: string | null
          notification_id: string | null
          channel: Database["public"]["Enums"]["notification_channel"]
          recipient_user_id: string | null
          recipient_target: string | null
          status: string
          retry_count: number
          max_retries: number
          next_attempt_at: string
          locked_by: string | null
          lease_expires_at: string | null
          idempotency_key: string | null
          last_error: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id?: string | null
          event_id?: string | null
          notification_id?: string | null
          channel: Database["public"]["Enums"]["notification_channel"]
          recipient_user_id?: string | null
          recipient_target?: string | null
          status?: string
          retry_count?: number
          max_retries?: number
          next_attempt_at?: string
          locked_by?: string | null
          lease_expires_at?: string | null
          idempotency_key?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string | null
          event_id?: string | null
          notification_id?: string | null
          channel?: Database["public"]["Enums"]["notification_channel"]
          recipient_user_id?: string | null
          recipient_target?: string | null
          status?: string
          retry_count?: number
          max_retries?: number
          next_attempt_at?: string
          locked_by?: string | null
          lease_expires_at?: string | null
          idempotency_key?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_delivery_logs: {
        Row: {
          id: string
          restaurant_id: string | null
          job_id: string
          channel: Database["public"]["Enums"]["notification_channel"]
          status: string
          provider_name: string
          provider_message_id: string | null
          sanitized_error: string | null
          attempted_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id?: string | null
          job_id: string
          channel: Database["public"]["Enums"]["notification_channel"]
          status: string
          provider_name?: string
          provider_message_id?: string | null
          sanitized_error?: string | null
          attempted_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string | null
          job_id?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          status?: string
          provider_name?: string
          provider_message_id?: string | null
          sanitized_error?: string | null
          attempted_at?: string
        }
        Relationships: []
      }
      device_tokens: {
        Row: {
          id: string
          restaurant_id: string
          user_id: string
          platform: string
          token: string
          is_active: boolean
          last_used_at: string
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          user_id: string
          platform: string
          token: string
          is_active?: boolean
          last_used_at?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          user_id?: string
          platform?: string
          token?: string
          is_active?: boolean
          last_used_at?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      communication_settings: {
        Row: {
          id: string
          restaurant_id: string
          enabled_channels: string[]
          sender_display_name: string
          default_language: string
          max_retries: number
          receipt_sharing_enabled: boolean
          whatsapp_manual_share_enabled: boolean
          sound_defaults: Json
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          restaurant_id: string
          enabled_channels?: string[]
          sender_display_name?: string
          default_language?: string
          max_retries?: number
          receipt_sharing_enabled?: boolean
          whatsapp_manual_share_enabled?: boolean
          sound_defaults?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          enabled_channels?: string[]
          sender_display_name?: string
          default_language?: string
          max_retries?: number
          receipt_sharing_enabled?: boolean
          whatsapp_manual_share_enabled?: boolean
          sound_defaults?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_categories: {
        Row: {
          created_at: string
          default_kitchen_station_id: string | null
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
          default_kitchen_station_id?: string | null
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
          default_kitchen_station_id?: string | null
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
            foreignKeyName: "fk_menu_categories_kitchen_station_same_tenant"
            columns: ["restaurant_id", "default_kitchen_station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
            referencedColumns: ["restaurant_id", "id"]
          },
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
      menu_item_station_routes: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          menu_item_id: string
          prep_time_override_minutes: number | null
          restaurant_id: string
          sort_order: number
          station_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          menu_item_id: string
          prep_time_override_minutes?: number | null
          restaurant_id: string
          sort_order?: number
          station_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          menu_item_id?: string
          prep_time_override_minutes?: number | null
          restaurant_id?: string
          sort_order?: number
          station_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_station_routes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_station_routes_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "menu_item_station_routes_restaurant_id_station_id_fkey"
            columns: ["restaurant_id", "station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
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
          acknowledged_at: string | null
          action_url: string | null
          archived_at: string | null
          body: string
          category: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          event_id: string | null
          id: string
          idempotency_key: string | null
          is_archived: boolean
          is_read: boolean
          metadata: NonNullable<Json>
          notification_type: string
          priority: string
          read_at: string | null
          recipient_user_id: string | null
          restaurant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          action_url?: string | null
          archived_at?: string | null
          body: string
          category?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          event_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_archived?: boolean
          is_read?: boolean
          metadata?: NonNullable<Json>
          notification_type?: string
          priority?: string
          read_at?: string | null
          recipient_user_id?: string | null
          restaurant_id: string
          title: string
        }
        Update: {
          acknowledged_at?: string | null
          action_url?: string | null
          archived_at?: string | null
          body?: string
          category?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          event_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_archived?: boolean
          is_read?: boolean
          metadata?: NonNullable<Json>
          notification_type?: string
          priority?: string
          read_at?: string | null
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
          last_count_seq: number
          last_grn_seq: number
          last_kot_seq: number
          last_order_seq: number
          last_po_seq: number
          last_session_seq: number
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          last_count_seq?: number
          last_grn_seq?: number
          last_kot_seq?: number
          last_order_seq?: number
          last_po_seq?: number
          last_session_seq?: number
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          last_count_seq?: number
          last_grn_seq?: number
          last_kot_seq?: number
          last_order_seq?: number
          last_po_seq?: number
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
          order_channel: Database["public"]["Enums"]["billing_mode"]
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
          order_channel?: Database["public"]["Enums"]["billing_mode"]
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
          order_channel?: Database["public"]["Enums"]["billing_mode"]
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
      payment_attempts: {
        Row: {
          amount_paise: number
          created_at: string
          expires_at: string | null
          id: string
          initiated_by: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          restaurant_id: string
          split_id: string | null
          status: Database["public"]["Enums"]["payment_status"]
          transaction_ref: string
          updated_at: string
          upi_uri: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          expires_at?: string | null
          id?: string
          initiated_by?: string | null
          invoice_id: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          restaurant_id: string
          split_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_ref: string
          updated_at?: string
          upi_uri?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount_paise?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          initiated_by?: string | null
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          restaurant_id?: string
          split_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_ref?: string
          updated_at?: string
          upi_uri?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_attempts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "payment_attempts_restaurant_id_split_id_fkey"
            columns: ["restaurant_id", "split_id"]
            isOneToOne: false
            referencedRelation: "invoice_splits"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_paise: number
          cash_register_session_id: string | null
          cash_tendered_paise: number | null
          change_given_paise: number | null
          created_at: string
          external_terminal_ref: string | null
          failure_reason: string | null
          id: string
          idempotency_key: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          recorded_by: string | null
          reference_number: string | null
          refunded_paise: number
          restaurant_id: string
          split_id: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verification_source: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          cash_register_session_id?: string | null
          cash_tendered_paise?: number | null
          change_given_paise?: number | null
          created_at?: string
          external_terminal_ref?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          recorded_by?: string | null
          reference_number?: string | null
          refunded_paise?: number
          restaurant_id: string
          split_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verification_source?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount_paise?: number
          cash_register_session_id?: string | null
          cash_tendered_paise?: number | null
          change_given_paise?: number | null
          created_at?: string
          external_terminal_ref?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          recorded_by?: string | null
          reference_number?: string | null
          refunded_paise?: number
          restaurant_id?: string
          split_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verification_source?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_payments_register_session"
            columns: ["restaurant_id", "cash_register_session_id"]
            isOneToOne: false
            referencedRelation: "cash_register_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_payments_split"
            columns: ["restaurant_id", "split_id"]
            isOneToOne: false
            referencedRelation: "invoice_splits"
            referencedColumns: ["restaurant_id", "id"]
          },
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
      public_food_ready_signals: {
        Row: {
          channel_key: string
          revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_key: string
          revision?: number
          updated_at?: string
        }
        Update: {
          channel_key?: string
          revision?: number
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
      purchase_order_items: {
        Row: {
          base_conversion_factor: number
          created_at: string
          id: string
          inventory_item_id: string
          line_total_paise: number
          notes: string | null
          ordered_quantity: number
          purchase_order_id: string
          purchase_unit_code: string
          received_quantity: number
          restaurant_id: string
          tax_rate_bps: number
          unit_cost_paise: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_conversion_factor?: number
          created_at?: string
          id?: string
          inventory_item_id: string
          line_total_paise?: number
          notes?: string | null
          ordered_quantity: number
          purchase_order_id: string
          purchase_unit_code: string
          received_quantity?: number
          restaurant_id: string
          tax_rate_bps?: number
          unit_cost_paise?: number
          updated_at?: string
        }
        Update: {
          base_conversion_factor?: number
          created_at?: string
          id?: string
          inventory_item_id?: string
          line_total_paise?: number
          notes?: string | null
          ordered_quantity?: number
          purchase_order_id?: string
          purchase_unit_code?: string
          received_quantity?: number
          restaurant_id?: string
          tax_rate_bps?: number
          unit_cost_paise?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "purchase_order_items_restaurant_id_purchase_order_id_fkey"
            columns: ["restaurant_id", "purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          currency: string
          destination_location_id: string | null
          expected_delivery_date: string | null
          id: string
          notes: string | null
          ordered_at: string | null
          po_number: string
          received_at: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["purchase_order_status"]
          subtotal_paise: number
          supplier_id: string
          tax_paise: number
          total_paise: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          destination_location_id?: string | null
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          ordered_at?: string | null
          po_number: string
          received_at?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["purchase_order_status"]
          subtotal_paise?: number
          supplier_id: string
          tax_paise?: number
          total_paise?: number
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          destination_location_id?: string | null
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          ordered_at?: string | null
          po_number?: string
          received_at?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["purchase_order_status"]
          subtotal_paise?: number
          supplier_id?: string
          tax_paise?: number
          total_paise?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_restaurant_id_destination_location_id_fkey"
            columns: ["restaurant_id", "destination_location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "purchase_orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_restaurant_id_supplier_id_fkey"
            columns: ["restaurant_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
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
          is_active: boolean
          last_seen_at: string
          p256dh: string
          restaurant_id: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_secret: string
          created_at?: string
          endpoint: string
          id?: string
          is_active?: boolean
          last_seen_at?: string
          p256dh: string
          restaurant_id: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth_secret?: string
          created_at?: string
          endpoint?: string
          id?: string
          is_active?: boolean
          last_seen_at?: string
          p256dh?: string
          restaurant_id?: string
          updated_at?: string
          user_agent?: string | null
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
      recipe_ingredients: {
        Row: {
          addon_id: string | null
          conversion_factor_to_base: number
          created_at: string
          id: string
          inventory_item_id: string
          notes: string | null
          override_mode: string
          quantity: number
          recipe_id: string
          replaces_inventory_item_id: string | null
          restaurant_id: string
          scope_type: string
          sort_order: number
          unit_code: string
          unit_id: string | null
          variant_id: string | null
          wastage_factor_pct: number
        }
        ComputedFields: never
        Insert: {
          addon_id?: string | null
          conversion_factor_to_base?: number
          created_at?: string
          id?: string
          inventory_item_id: string
          notes?: string | null
          override_mode?: string
          quantity: number
          recipe_id: string
          replaces_inventory_item_id?: string | null
          restaurant_id: string
          scope_type?: string
          sort_order?: number
          unit_code: string
          unit_id?: string | null
          variant_id?: string | null
          wastage_factor_pct?: number
        }
        Update: {
          addon_id?: string | null
          conversion_factor_to_base?: number
          created_at?: string
          id?: string
          inventory_item_id?: string
          notes?: string | null
          override_mode?: string
          quantity?: number
          recipe_id?: string
          replaces_inventory_item_id?: string | null
          restaurant_id?: string
          scope_type?: string
          sort_order?: number
          unit_code?: string
          unit_id?: string | null
          variant_id?: string | null
          wastage_factor_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_restaurant_id_addon_id_fkey"
            columns: ["restaurant_id", "addon_id"]
            isOneToOne: false
            referencedRelation: "menu_addons"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "recipe_ingredients_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_restaurant_id_inventory_item_id_fkey"
            columns: ["restaurant_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "recipe_ingredients_restaurant_id_recipe_id_fkey"
            columns: ["restaurant_id", "recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "recipe_ingredients_restaurant_id_unit_id_fkey"
            columns: ["restaurant_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "inventory_units"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "recipe_ingredients_restaurant_id_variant_id_fkey"
            columns: ["restaurant_id", "variant_id"]
            isOneToOne: false
            referencedRelation: "menu_item_variants"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      recipes: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          estimated_cost_paise: number
          expected_prep_minutes: number | null
          id: string
          is_active: boolean
          menu_item_id: string
          preparation_notes: string | null
          recipe_name: string
          restaurant_id: string
          updated_at: string
          version_number: number
          yield_quantity: number
          yield_unit: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          estimated_cost_paise?: number
          expected_prep_minutes?: number | null
          id?: string
          is_active?: boolean
          menu_item_id: string
          preparation_notes?: string | null
          recipe_name: string
          restaurant_id: string
          updated_at?: string
          version_number?: number
          yield_quantity?: number
          yield_unit?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          estimated_cost_paise?: number
          expected_prep_minutes?: number | null
          id?: string
          is_active?: boolean
          menu_item_id?: string
          preparation_notes?: string | null
          recipe_name?: string
          restaurant_id?: string
          updated_at?: string
          version_number?: number
          yield_quantity?: number
          yield_unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_restaurant_id_menu_item_id_fkey"
            columns: ["restaurant_id", "menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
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
          department: Database["public"]["Enums"]["staff_department"]
          email: string
          employee_code_draft: string | null
          expires_at: string
          id: string
          intended_role: Database["public"]["Enums"]["user_role"]
          invitation_notes: string | null
          invited_by: string | null
          job_title: string | null
          last_delivery_attempt_at: string | null
          phone: string | null
          recipient_name: string
          restaurant_id: string
          revoke_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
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
          department?: Database["public"]["Enums"]["staff_department"]
          email: string
          employee_code_draft?: string | null
          expires_at: string
          id?: string
          intended_role: Database["public"]["Enums"]["user_role"]
          invitation_notes?: string | null
          invited_by?: string | null
          job_title?: string | null
          last_delivery_attempt_at?: string | null
          phone?: string | null
          recipient_name: string
          restaurant_id: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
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
          department?: Database["public"]["Enums"]["staff_department"]
          email?: string
          employee_code_draft?: string | null
          expires_at?: string
          id?: string
          intended_role?: Database["public"]["Enums"]["user_role"]
          invitation_notes?: string | null
          invited_by?: string | null
          job_title?: string | null
          last_delivery_attempt_at?: string | null
          phone?: string | null
          recipient_name?: string
          restaurant_id?: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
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
      receipt_templates: {
        Row: {
          created_at: string
          footer_text: string | null
          format: Database["public"]["Enums"]["receipt_print_format"]
          header_text: string | null
          id: string
          is_default: boolean
          name: string
          restaurant_id: string
          show_cashier_name: boolean
          show_gstin: boolean
          show_hsn_sac: boolean
          show_logo: boolean
          show_table_label: boolean
          show_upi_qr_when_unpaid: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          footer_text?: string | null
          format: Database["public"]["Enums"]["receipt_print_format"]
          header_text?: string | null
          id?: string
          is_default?: boolean
          name: string
          restaurant_id: string
          show_cashier_name?: boolean
          show_gstin?: boolean
          show_hsn_sac?: boolean
          show_logo?: boolean
          show_table_label?: boolean
          show_upi_qr_when_unpaid?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          footer_text?: string | null
          format?: Database["public"]["Enums"]["receipt_print_format"]
          header_text?: string | null
          id?: string
          is_default?: boolean
          name?: string
          restaurant_id?: string
          show_cashier_name?: boolean
          show_gstin?: boolean
          show_hsn_sac?: boolean
          show_logo?: boolean
          show_table_label?: boolean
          show_upi_qr_when_unpaid?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_templates_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      refunds: {
        Row: {
          amount_paise: number
          approved_at: string | null
          approved_by: string | null
          confirmed_at: string | null
          created_at: string
          external_refund_ref: string | null
          id: string
          idempotency_key: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          payment_id: string
          reason: string
          refund_number: string
          register_session_id: string | null
          requested_by: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["refund_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          approved_at?: string | null
          approved_by?: string | null
          confirmed_at?: string | null
          created_at?: string
          external_refund_ref?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          payment_id: string
          reason: string
          refund_number: string
          register_session_id?: string | null
          requested_by?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["refund_status"]
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          approved_at?: string | null
          approved_by?: string | null
          confirmed_at?: string | null
          created_at?: string
          external_refund_ref?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          payment_id?: string
          reason?: string
          refund_number?: string
          register_session_id?: string | null
          requested_by?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["refund_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_restaurant_id_invoice_id_fkey"
            columns: ["restaurant_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "refunds_restaurant_id_payment_id_fkey"
            columns: ["restaurant_id", "payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "refunds_restaurant_id_register_session_id_fkey"
            columns: ["restaurant_id", "register_session_id"]
            isOneToOne: false
            referencedRelation: "cash_register_sessions"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      restaurant_payment_settings: {
        Row: {
          accept_card: boolean
          accept_cash: boolean
          accept_other: boolean
          accept_upi: boolean
          created_at: string
          default_payment_method: string
          id: string
          merchant_payee_name: string
          merchant_upi_id: string
          other_method_label: string | null
          payment_instructions: string | null
          restaurant_id: string
          updated_at: string
          updated_by: string | null
          upi_confirmed_at: string | null
          upi_confirmed_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          accept_card?: boolean
          accept_cash?: boolean
          accept_other?: boolean
          accept_upi?: boolean
          created_at?: string
          default_payment_method?: string
          id?: string
          merchant_payee_name: string
          merchant_upi_id: string
          other_method_label?: string | null
          payment_instructions?: string | null
          restaurant_id: string
          updated_at?: string
          updated_by?: string | null
          upi_confirmed_at?: string | null
          upi_confirmed_by?: string | null
          version?: number
        }
        Update: {
          accept_card?: boolean
          accept_cash?: boolean
          accept_other?: boolean
          accept_upi?: boolean
          created_at?: string
          default_payment_method?: string
          id?: string
          merchant_payee_name?: string
          merchant_upi_id?: string
          other_method_label?: string | null
          payment_instructions?: string | null
          restaurant_id?: string
          updated_at?: string
          updated_by?: string | null
          upi_confirmed_at?: string | null
          upi_confirmed_by?: string | null
          version?: number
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
          default_hsn_sac: string
          default_language: string
          default_prep_minutes: number
          dine_in_enabled: boolean
          financial_year_code: string
          gst_enabled: boolean
          gst_legal_name: string | null
          gst_registered_address: string | null
          id: string
          invoice_prefix: string
          invoice_rounding_mode: string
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
          default_hsn_sac?: string
          default_language?: string
          default_prep_minutes?: number
          dine_in_enabled?: boolean
          financial_year_code?: string
          gst_enabled?: boolean
          gst_legal_name?: string | null
          gst_registered_address?: string | null
          id?: string
          invoice_prefix?: string
          invoice_rounding_mode?: string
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
          default_hsn_sac?: string
          default_language?: string
          default_prep_minutes?: number
          dine_in_enabled?: boolean
          financial_year_code?: string
          gst_enabled?: boolean
          gst_legal_name?: string | null
          gst_registered_address?: string | null
          id?: string
          invoice_prefix?: string
          invoice_rounding_mode?: string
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
          is_system_counter: boolean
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
          is_system_counter?: boolean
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
          is_system_counter?: boolean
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
          state_code: string | null
          state_name: string | null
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
          state_code?: string | null
          state_name?: string | null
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
          state_code?: string | null
          state_name?: string | null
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
          in_progress_at: string | null
          in_progress_by: string | null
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
          in_progress_at?: string | null
          in_progress_by?: string | null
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
          in_progress_at?: string | null
          in_progress_by?: string | null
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
      staff_activity_logs: {
        Row: {
          activity_type: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: NonNullable<Json>
          restaurant_id: string
          summary: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: NonNullable<Json>
          restaurant_id: string
          summary: string
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: NonNullable<Json>
          restaurant_id?: string
          summary?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_activity_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_attendance: {
        Row: {
          break_started_at: string | null
          check_in_at: string
          check_out_at: string | null
          corrected_at: string | null
          corrected_by: string | null
          correction_reason: string | null
          created_at: string
          id: string
          notes: string | null
          restaurant_id: string
          shift_assignment_id: string | null
          shift_date: string
          status: Database["public"]["Enums"]["attendance_status"]
          total_break_minutes: number
          total_worked_minutes: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          break_started_at?: string | null
          check_in_at?: string
          check_out_at?: string | null
          corrected_at?: string | null
          corrected_by?: string | null
          correction_reason?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          restaurant_id: string
          shift_assignment_id?: string | null
          shift_date: string
          status?: Database["public"]["Enums"]["attendance_status"]
          total_break_minutes?: number
          total_worked_minutes?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          break_started_at?: string | null
          check_in_at?: string
          check_out_at?: string | null
          corrected_at?: string | null
          corrected_by?: string | null
          correction_reason?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          restaurant_id?: string
          shift_assignment_id?: string | null
          shift_date?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          total_break_minutes?: number
          total_worked_minutes?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_attendance_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_attendance_restaurant_id_shift_assignment_id_fkey"
            columns: ["restaurant_id", "shift_assignment_id"]
            isOneToOne: false
            referencedRelation: "staff_shift_assignments"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_attendance_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurant_members"
            referencedColumns: ["restaurant_id", "user_id"]
          },
        ]
      }
      staff_profiles: {
        Row: {
          availability_note: string | null
          availability_status: Database["public"]["Enums"]["staff_availability_status"]
          availability_updated_at: string
          avatar_path: string | null
          created_at: string
          default_section_id: string | null
          default_station_id: string | null
          department: Database["public"]["Enums"]["staff_department"]
          display_name: string
          employee_code: string
          employment_status: Database["public"]["Enums"]["staff_employment_status"]
          id: string
          job_title: string | null
          joining_date: string | null
          phone: string | null
          preferred_language: string
          restaurant_id: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          availability_note?: string | null
          availability_status?: Database["public"]["Enums"]["staff_availability_status"]
          availability_updated_at?: string
          avatar_path?: string | null
          created_at?: string
          default_section_id?: string | null
          default_station_id?: string | null
          department?: Database["public"]["Enums"]["staff_department"]
          display_name: string
          employee_code: string
          employment_status?: Database["public"]["Enums"]["staff_employment_status"]
          id?: string
          job_title?: string | null
          joining_date?: string | null
          phone?: string | null
          preferred_language?: string
          restaurant_id: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          availability_note?: string | null
          availability_status?: Database["public"]["Enums"]["staff_availability_status"]
          availability_updated_at?: string
          avatar_path?: string | null
          created_at?: string
          default_section_id?: string | null
          default_station_id?: string | null
          department?: Database["public"]["Enums"]["staff_department"]
          display_name?: string
          employee_code?: string
          employment_status?: Database["public"]["Enums"]["staff_employment_status"]
          id?: string
          job_title?: string | null
          joining_date?: string | null
          phone?: string | null
          preferred_language?: string
          restaurant_id?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_profiles_restaurant_id_default_section_id_fkey"
            columns: ["restaurant_id", "default_section_id"]
            isOneToOne: false
            referencedRelation: "restaurant_sections"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_profiles_restaurant_id_default_station_id_fkey"
            columns: ["restaurant_id", "default_station_id"]
            isOneToOne: false
            referencedRelation: "kitchen_stations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_profiles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_profiles_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: true
            referencedRelation: "restaurant_members"
            referencedColumns: ["restaurant_id", "user_id"]
          },
        ]
      }
      staff_section_assignments: {
        Row: {
          assigned_by: string | null
          assignment_role: Database["public"]["Enums"]["assignment_role_type"]
          created_at: string
          effective_from: string
          effective_until: string | null
          floor_id: string
          id: string
          is_active: boolean
          is_system_counter: boolean
          notes: string | null
          restaurant_id: string
          section_id: string
          shift_assignment_id: string | null
          unassigned_at: string | null
          unassigned_by: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          assignment_role?: Database["public"]["Enums"]["assignment_role_type"]
          created_at?: string
          effective_from?: string
          effective_until?: string | null
          floor_id: string
          id?: string
          is_active?: boolean
          is_system_counter?: boolean
          notes?: string | null
          restaurant_id: string
          section_id: string
          shift_assignment_id?: string | null
          unassigned_at?: string | null
          unassigned_by?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          assignment_role?: Database["public"]["Enums"]["assignment_role_type"]
          created_at?: string
          effective_from?: string
          effective_until?: string | null
          floor_id?: string
          id?: string
          is_active?: boolean
          is_system_counter?: boolean
          notes?: string | null
          restaurant_id?: string
          section_id?: string
          shift_assignment_id?: string | null
          unassigned_at?: string | null
          unassigned_by?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_section_assignments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_section_assignments_restaurant_id_floor_id_fkey"
            columns: ["restaurant_id", "floor_id"]
            isOneToOne: false
            referencedRelation: "restaurant_floors"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_section_assignments_restaurant_id_section_id_fkey"
            columns: ["restaurant_id", "section_id"]
            isOneToOne: false
            referencedRelation: "restaurant_sections"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_section_assignments_restaurant_id_shift_assignment_i_fkey"
            columns: ["restaurant_id", "shift_assignment_id"]
            isOneToOne: false
            referencedRelation: "staff_shift_assignments"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_section_assignments_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurant_members"
            referencedColumns: ["restaurant_id", "user_id"]
          },
        ]
      }
      staff_settings: {
        Row: {
          allow_multi_primary_table_assignment: boolean
          allow_staff_self_check_in: boolean
          allow_waiter_self_availability: boolean
          auto_route_requests_to_assigned_waiter: boolean
          break_grace_minutes: number
          created_at: string
          default_shift_hours: number
          fallback_unassigned_to_managers: boolean
          id: string
          restaurant_id: string
          sound_alerts_waiter_enabled: boolean
          updated_at: string
          version: number
          waiter_theme_preference: string
        }
        ComputedFields: never
        Insert: {
          allow_multi_primary_table_assignment?: boolean
          allow_staff_self_check_in?: boolean
          allow_waiter_self_availability?: boolean
          auto_route_requests_to_assigned_waiter?: boolean
          break_grace_minutes?: number
          created_at?: string
          default_shift_hours?: number
          fallback_unassigned_to_managers?: boolean
          id?: string
          restaurant_id: string
          sound_alerts_waiter_enabled?: boolean
          updated_at?: string
          version?: number
          waiter_theme_preference?: string
        }
        Update: {
          allow_multi_primary_table_assignment?: boolean
          allow_staff_self_check_in?: boolean
          allow_waiter_self_availability?: boolean
          auto_route_requests_to_assigned_waiter?: boolean
          break_grace_minutes?: number
          created_at?: string
          default_shift_hours?: number
          fallback_unassigned_to_managers?: boolean
          id?: string
          restaurant_id?: string
          sound_alerts_waiter_enabled?: boolean
          updated_at?: string
          version?: number
          waiter_theme_preference?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shift_assignments: {
        Row: {
          assigned_by: string | null
          created_at: string
          department: Database["public"]["Enums"]["staff_department"]
          ends_at_utc: string
          id: string
          is_overnight: boolean
          notes: string | null
          planned_break_minutes: number
          restaurant_id: string
          shift_date: string
          shift_id: string
          starts_at_utc: string
          status: Database["public"]["Enums"]["shift_assignment_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          department?: Database["public"]["Enums"]["staff_department"]
          ends_at_utc: string
          id?: string
          is_overnight?: boolean
          notes?: string | null
          planned_break_minutes?: number
          restaurant_id: string
          shift_date: string
          shift_id: string
          starts_at_utc: string
          status?: Database["public"]["Enums"]["shift_assignment_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          department?: Database["public"]["Enums"]["staff_department"]
          ends_at_utc?: string
          id?: string
          is_overnight?: boolean
          notes?: string | null
          planned_break_minutes?: number
          restaurant_id?: string
          shift_date?: string
          shift_id?: string
          starts_at_utc?: string
          status?: Database["public"]["Enums"]["shift_assignment_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shift_assignments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shift_assignments_restaurant_id_shift_id_fkey"
            columns: ["restaurant_id", "shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shifts"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_shift_assignments_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurant_members"
            referencedColumns: ["restaurant_id", "user_id"]
          },
        ]
      }
      staff_shifts: {
        Row: {
          break_minutes: number
          color_hex: string
          created_at: string
          days_of_week: number[]
          deleted_at: string | null
          end_time: string
          id: string
          is_active: boolean
          is_overnight: boolean
          notes: string | null
          restaurant_id: string
          shift_name: string
          shift_type: Database["public"]["Enums"]["shift_type"]
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number
          color_hex?: string
          created_at?: string
          days_of_week?: number[]
          deleted_at?: string | null
          end_time: string
          id?: string
          is_active?: boolean
          is_overnight?: boolean
          notes?: string | null
          restaurant_id: string
          shift_name: string
          shift_type?: Database["public"]["Enums"]["shift_type"]
          start_time: string
          updated_at?: string
        }
        Update: {
          break_minutes?: number
          color_hex?: string
          created_at?: string
          days_of_week?: number[]
          deleted_at?: string | null
          end_time?: string
          id?: string
          is_active?: boolean
          is_overnight?: boolean
          notes?: string | null
          restaurant_id?: string
          shift_name?: string
          shift_type?: Database["public"]["Enums"]["shift_type"]
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shifts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_table_assignments: {
        Row: {
          assigned_by: string | null
          assignment_role: Database["public"]["Enums"]["assignment_role_type"]
          created_at: string
          effective_from: string
          effective_until: string | null
          id: string
          is_active: boolean
          is_system_counter: boolean
          notes: string | null
          restaurant_id: string
          shift_assignment_id: string | null
          table_id: string
          unassigned_at: string | null
          unassigned_by: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          assignment_role?: Database["public"]["Enums"]["assignment_role_type"]
          created_at?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          is_active?: boolean
          is_system_counter?: boolean
          notes?: string | null
          restaurant_id: string
          shift_assignment_id?: string | null
          table_id: string
          unassigned_at?: string | null
          unassigned_by?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          assignment_role?: Database["public"]["Enums"]["assignment_role_type"]
          created_at?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          is_active?: boolean
          is_system_counter?: boolean
          notes?: string | null
          restaurant_id?: string
          shift_assignment_id?: string | null
          table_id?: string
          unassigned_at?: string | null
          unassigned_by?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_table_assignments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_table_assignments_restaurant_id_shift_assignment_id_fkey"
            columns: ["restaurant_id", "shift_assignment_id"]
            isOneToOne: false
            referencedRelation: "staff_shift_assignments"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_table_assignments_restaurant_id_table_id_fkey"
            columns: ["restaurant_id", "table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "staff_table_assignments_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurant_members"
            referencedColumns: ["restaurant_id", "user_id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          balance_after: number
          batch_id: string | null
          created_at: string
          id: string
          idempotency_key: string | null
          inventory_item_id: string
          location_id: string | null
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          notes: string | null
          original_quantity: number | null
          previous_balance: number | null
          quantity_delta: number
          reason: string | null
          recorded_by: string | null
          reference_id: string | null
          reference_type: string | null
          restaurant_id: string
          target_location_id: string | null
          total_cost_paise: number | null
          unit_code: string | null
          unit_cost_paise: number | null
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          batch_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          inventory_item_id: string
          location_id?: string | null
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          notes?: string | null
          original_quantity?: number | null
          previous_balance?: number | null
          quantity_delta: number
          reason?: string | null
          recorded_by?: string | null
          reference_id?: string | null
          reference_type?: string | null
          restaurant_id: string
          target_location_id?: string | null
          total_cost_paise?: number | null
          unit_code?: string | null
          unit_cost_paise?: number | null
        }
        Update: {
          balance_after?: number
          batch_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          inventory_item_id?: string
          location_id?: string | null
          movement_type?: Database["public"]["Enums"]["stock_movement_type"]
          notes?: string | null
          original_quantity?: number | null
          previous_balance?: number | null
          quantity_delta?: number
          reason?: string | null
          recorded_by?: string | null
          reference_id?: string | null
          reference_type?: string | null
          restaurant_id?: string
          target_location_id?: string | null
          total_cost_paise?: number | null
          unit_code?: string | null
          unit_cost_paise?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_stock_movements_batch"
            columns: ["restaurant_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "inventory_batches"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_stock_movements_location"
            columns: ["restaurant_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "fk_stock_movements_target_location"
            columns: ["restaurant_id", "target_location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["restaurant_id", "id"]
          },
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
          address: string | null
          contact_name: string | null
          created_at: string
          deleted_at: string | null
          email: string | null
          gstin: string | null
          id: string
          is_active: boolean
          lead_time_days: number | null
          name: string
          notes: string | null
          payment_terms: string | null
          phone: string | null
          restaurant_id: string
          supplied_categories: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          contact_name?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          gstin?: string | null
          id?: string
          is_active?: boolean
          lead_time_days?: number | null
          name: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          restaurant_id: string
          supplied_categories?: string[]
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_name?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          gstin?: string | null
          id?: string
          is_active?: boolean
          lead_time_days?: number | null
          name?: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          restaurant_id?: string
          supplied_categories?: string[]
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
          session_kind: string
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
          session_kind?: string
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
          session_kind?: string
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
      acknowledge_notifications: {
        Args: { p_notification_ids?: string[]; p_restaurant_id: string }
        Returns: Json
      }
      adjust_inventory_stock_signed: {
        Args: {
          p_idempotency_key?: string
          p_inventory_item_id: string
          p_location_id?: string
          p_reason?: string
          p_restaurant_id: string
          p_signed_delta: number
        }
        Returns: Json
      }
      advance_kitchen_item_status: {
        Args: {
          p_delta_quantity?: number
          p_expected_version?: number
          p_reason?: string
          p_restaurant_id: string
          p_target_status: Database["public"]["Enums"]["kitchen_item_status"]
          p_ticket_item_id: string
        }
        Returns: Json
      }
      approve_inventory_stock_count: {
        Args: {
          p_action?: string
          p_restaurant_id: string
          p_stock_count_id: string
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
      archive_or_restore_inventory_item: {
        Args: { p_action: string; p_item_id: string; p_restaurant_id: string }
        Returns: Json
      }
      archive_or_restore_kitchen_station: {
        Args: {
          p_action: string
          p_reassign_to_station_id?: string
          p_restaurant_id: string
          p_station_id: string
        }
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
      assign_kitchen_ticket_chef: {
        Args: {
          p_chef_user_id?: string
          p_expected_version?: number
          p_restaurant_id: string
          p_ticket_id: string
        }
        Returns: Json
      }
      assign_staff_section: {
        Args: {
          p_apply_to_section_tables?: boolean
          p_assignment_role?: Database["public"]["Enums"]["assignment_role_type"]
          p_notes?: string
          p_restaurant_id: string
          p_section_id: string
          p_waiter_user_id?: string
        }
        Returns: Json
      }
      assign_staff_shift: {
        Args: {
          p_department?: Database["public"]["Enums"]["staff_department"]
          p_notes?: string
          p_restaurant_id: string
          p_shift_date: string
          p_shift_id: string
          p_user_id: string
        }
        Returns: Json
      }
      assign_staff_tables: {
        Args: {
          p_assignment_role?: Database["public"]["Enums"]["assignment_role_type"]
          p_notes?: string
          p_restaurant_id: string
          p_shift_assignment_id?: string
          p_table_ids: string[]
          p_waiter_user_id?: string
        }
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
      cancel_shift_assignment: {
        Args: {
          p_assignment_id: string
          p_reason?: string
          p_restaurant_id: string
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
      confirm_kitchen_food_delivery: {
        Args: {
          p_notes?: string
          p_order_id: string
          p_restaurant_id: string
          p_serve_quantity?: number
          p_ticket_item_id?: string
        }
        Returns: Json
      }
      correct_staff_attendance: {
        Args: {
          p_attendance_id: string
          p_break_minutes?: number
          p_check_in_at: string
          p_check_out_at?: string
          p_reason?: string
          p_restaurant_id: string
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
      create_inventory_stock_count: {
        Args: {
          p_items?: Json
          p_location_id?: string
          p_notes?: string
          p_restaurant_id: string
          p_submit_for_approval?: boolean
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
      create_staff_invitation_atomic: {
        Args: {
          p_actor_user_id: string
          p_department: Database["public"]["Enums"]["staff_department"]
          p_email: string
          p_employee_code_draft: string
          p_intended_role: Database["public"]["Enums"]["user_role"]
          p_invitation_notes?: string
          p_job_title: string
          p_phone: string
          p_recipient_name: string
          p_request_id?: string
          p_restaurant_id: string
          p_token_hash: string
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
      day11_generate_kots_for_order: {
        Args: { p_order_id: string }
        Returns: Json
      }
      day11_sync_ticket_and_order_state: {
        Args: { p_actor_id?: string; p_ticket_id: string }
        Returns: undefined
      }
      day11_touch_food_ready_channel: {
        Args: { p_restaurant_id: string }
        Returns: undefined
      }
      day12_assert_active_employee: {
        Args: { p_restaurant_id: string; p_user_id: string }
        Returns: {
          availability_note: string | null
          availability_status: Database["public"]["Enums"]["staff_availability_status"]
          availability_updated_at: string
          avatar_path: string | null
          created_at: string
          default_section_id: string | null
          default_station_id: string | null
          department: Database["public"]["Enums"]["staff_department"]
          display_name: string
          employee_code: string
          employment_status: Database["public"]["Enums"]["staff_employment_status"]
          id: string
          job_title: string | null
          joining_date: string | null
          phone: string | null
          preferred_language: string
          restaurant_id: string
          updated_at: string
          user_id: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "staff_profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      day12_log_staff_activity: {
        Args: {
          p_activity_type: string
          p_actor_user_id: string
          p_entity_id: string
          p_entity_type: string
          p_metadata?: Json
          p_restaurant_id: string
          p_summary: string
          p_user_id: string
        }
        Returns: undefined
      }
      day13_apply_stock_movement_internal: {
        Args: {
          p_actor_id?: string
          p_batch_id?: string
          p_idempotency_key?: string
          p_inventory_item_id: string
          p_location_id: string
          p_movement_type: Database["public"]["Enums"]["stock_movement_type"]
          p_notes?: string
          p_original_quantity?: number
          p_quantity_delta_base: number
          p_reason?: string
          p_reference_id?: string
          p_reference_type?: string
          p_restaurant_id: string
          p_target_location_id?: string
          p_unit_code?: string
          p_unit_cost_paise?: number
        }
        Returns: {
          balance_after: number
          batch_id: string | null
          created_at: string
          id: string
          idempotency_key: string | null
          inventory_item_id: string
          location_id: string | null
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          notes: string | null
          original_quantity: number | null
          previous_balance: number | null
          quantity_delta: number
          reason: string | null
          recorded_by: string | null
          reference_id: string | null
          reference_type: string | null
          restaurant_id: string
          target_location_id: string | null
          total_cost_paise: number | null
          unit_code: string | null
          unit_cost_paise: number | null
        }
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      day13_ensure_restaurant_inventory_defaults: {
        Args: { p_restaurant_id: string }
        Returns: undefined
      }
      day13_process_order_inventory_event: {
        Args: {
          p_action: string
          p_kitchen_ticket_item_id?: string
          p_only_order_item_id?: string
          p_order_id: string
          p_restaurant_id: string
        }
        Returns: undefined
      }
      day13_recompute_recipe_estimated_cost: {
        Args: { p_recipe_id: string; p_restaurant_id: string }
        Returns: number
      }
      day13_resolve_unit_conversion: {
        Args: {
          p_from_unit_id: string
          p_inventory_item_id: string
          p_restaurant_id: string
          p_to_unit_id: string
        }
        Returns: number
      }
      day13_sync_item_stock_alerts: {
        Args: { p_inventory_item_id: string; p_restaurant_id: string }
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
      get_operational_waiter_roster: {
        Args: { p_restaurant_id: string }
        Returns: {
          active_table_count: number
          availability_status: Database["public"]["Enums"]["staff_availability_status"]
          department: Database["public"]["Enums"]["staff_department"]
          display_name: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }[]
      }
      get_platform_dashboard_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_restaurant_analytics_summary: {
        Args: { p_restaurant_id: string; p_start_at: string; p_end_at: string }
        Returns: Json
      }
      get_super_admin_platform_analytics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      update_notification_read_state: {
        Args: {
          p_restaurant_id: string
          p_notification_ids?: string[] | null
          p_mark_all?: boolean
          p_archive?: boolean
        }
        Returns: number
      }
      retry_notification_delivery_job: {
        Args: { p_restaurant_id: string; p_job_id: string }
        Returns: boolean
      }
      upsert_restaurant_expense: {
        Args: {
          p_restaurant_id: string
          p_expense_id?: string | null
          p_title?: string | null
          p_category?: string
          p_category_id?: string | null
          p_expense_type?: string
          p_amount_paise?: number
          p_incurred_at?: string
          p_payment_method?: Database["public"]["Enums"]["payment_method"]
          p_vendor_reference?: string | null
          p_description?: string
          p_notes?: string | null
          p_dedupe_hash?: string | null
        }
        Returns: string
      }
      get_public_customer_menu_by_token: {
        Args: { p_client_ip_hash?: string; p_token: string }
        Returns: Json
      }
      get_public_food_ready_display: {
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
      quarantine_or_restore_batch: {
        Args: { p_action: string; p_batch_id: string; p_restaurant_id: string }
        Returns: Json
      }
      receive_purchase_order_goods: {
        Args: {
          p_idempotency_key?: string
          p_items: Json
          p_notes?: string
          p_purchase_order_id: string
          p_restaurant_id: string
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
      record_inventory_wastage: {
        Args: {
          p_already_consumed_in_prep?: boolean
          p_batch_id?: string
          p_idempotency_key?: string
          p_inventory_item_id: string
          p_location_id?: string
          p_notes?: string
          p_order_id?: string
          p_quantity: number
          p_reason: Database["public"]["Enums"]["inventory_wastage_reason"]
          p_restaurant_id: string
          p_unit_id?: string
        }
        Returns: Json
      }
      record_kitchen_print_job: {
        Args: {
          p_error_message?: string
          p_paper_size?: string
          p_restaurant_id: string
          p_status?: string
          p_ticket_id: string
        }
        Returns: Json
      }
      record_manual_stock_movement: {
        Args: {
          p_batch_id?: string
          p_idempotency_key?: string
          p_inventory_item_id: string
          p_location_id?: string
          p_movement_type: Database["public"]["Enums"]["stock_movement_type"]
          p_quantity: number
          p_reason?: string
          p_restaurant_id: string
          p_unit_cost_paise?: number
          p_unit_id?: string
        }
        Returns: Json
      }
      record_staff_attendance: {
        Args: {
          p_action: string
          p_notes?: string
          p_restaurant_id: string
          p_shift_assignment_id?: string
          p_target_user_id?: string
        }
        Returns: Json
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
      retry_pending_order_consumption: {
        Args: {
          p_order_id: string
          p_order_item_id: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      reverse_order_consumption: {
        Args: {
          p_consumption_id: string
          p_idempotency_key?: string
          p_reason: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      revoke_staff_invitation: {
        Args: {
          p_invitation_id: string
          p_reason?: string
          p_restaurant_id: string
        }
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
      send_manager_announcement: {
        Args: {
          p_body: string
          p_restaurant_id: string
          p_target_roles?: Database["public"]["Enums"]["user_role"][]
          p_title: string
        }
        Returns: Json
      }
      set_kitchen_station_members: {
        Args: { p_members: Json; p_restaurant_id: string; p_station_id: string }
        Returns: Json
      }
      set_menu_category_kitchen_station: {
        Args: {
          p_category_id: string
          p_restaurant_id: string
          p_station_id?: string
        }
        Returns: Json
      }
      set_menu_item_station_routes: {
        Args: {
          p_menu_item_id: string
          p_restaurant_id: string
          p_routes: Json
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
      sync_inventory_batch_statuses: {
        Args: { p_restaurant_id: string }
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
      transfer_inventory_stock: {
        Args: {
          p_from_location_id: string
          p_idempotency_key?: string
          p_inventory_item_id: string
          p_quantity: number
          p_reason?: string
          p_restaurant_id: string
          p_to_location_id: string
          p_unit_id?: string
        }
        Returns: Json
      }
      transition_kitchen_ticket_status: {
        Args: {
          p_expected_version?: number
          p_reason?: string
          p_restaurant_id: string
          p_target_status: Database["public"]["Enums"]["kitchen_ticket_status"]
          p_ticket_id: string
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
      update_inventory_alert_status: {
        Args: {
          p_alert_id: string
          p_restaurant_id: string
          p_status: Database["public"]["Enums"]["inventory_alert_status"]
        }
        Returns: Json
      }
      update_inventory_settings: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      update_kitchen_settings: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      update_kitchen_ticket_priority: {
        Args: {
          p_expected_version?: number
          p_priority: Database["public"]["Enums"]["kitchen_priority"]
          p_reason?: string
          p_restaurant_id: string
          p_ticket_id: string
        }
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
      update_staff_availability: {
        Args: {
          p_note?: string
          p_restaurant_id: string
          p_status: Database["public"]["Enums"]["staff_availability_status"]
          p_target_user_id: string
        }
        Returns: Json
      }
      update_staff_member_role: {
        Args: {
          p_new_role: Database["public"]["Enums"]["user_role"]
          p_restaurant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      update_staff_settings: {
        Args: { p_payload: Json; p_restaurant_id: string }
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
      upsert_inventory_category: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      upsert_inventory_item: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      upsert_inventory_item_conversion: {
        Args: {
          p_factor: number
          p_from_unit_id: string
          p_inventory_item_id: string
          p_notes?: string
          p_restaurant_id: string
          p_to_unit_id: string
        }
        Returns: Json
      }
      upsert_inventory_location: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      upsert_inventory_unit: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      upsert_kitchen_station: {
        Args: {
          p_code?: string
          p_color_hex?: string
          p_default_prep_minutes?: number
          p_description?: string
          p_display_order?: number
          p_is_active?: boolean
          p_is_default_fallback?: boolean
          p_name?: string
          p_restaurant_id: string
          p_station_id?: string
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
      upsert_purchase_order: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      upsert_recipe_version: {
        Args: { p_payload: Json; p_restaurant_id: string }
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
      upsert_staff_profile: {
        Args: { p_payload: Json; p_restaurant_id: string; p_user_id: string }
        Returns: Json
      }
      upsert_staff_shift: {
        Args: { p_payload: Json; p_restaurant_id: string }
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
      upsert_supplier: {
        Args: { p_payload: Json; p_restaurant_id: string }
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
      close_cash_register_session: {
        Args: {
          p_closing_notes?: string
          p_counted_closing_paise: number
          p_mark_manager_reviewed?: boolean
          p_register_session_id: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      close_settled_dining_session: {
        Args: {
          p_override_reason?: string
          p_override_unpaid?: boolean
          p_release_table_status?: Database["public"]["Enums"]["table_status"]
          p_restaurant_id: string
          p_session_id: string
        }
        Returns: Json
      }
      configure_invoice_splits: {
        Args: {
          p_invoice_id: string
          p_restaurant_id: string
          p_split_mode: Database["public"]["Enums"]["split_mode"]
          p_splits: Json
        }
        Returns: Json
      }
      confirm_invoice_payment: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      day14_build_upi_uri: {
        Args: {
          p_amount_paise: number
          p_payee_name: string
          p_tn?: string
          p_tr: string
          p_upi_id: string
        }
        Returns: string
      }
      day14_calc_gst_line: {
        Args: {
          p_gross_line_paise: number
          p_gst_enabled: boolean
          p_rate_bps: number
          p_supply_type: Database["public"]["Enums"]["tax_supply_type"]
          p_tax_exempt?: boolean
          p_tax_inclusive: boolean
          p_total_discount_paise: number
        }
        Returns: {
          cgst_paise: number
          igst_paise: number
          net_line_total_paise: number
          sgst_paise: number
          taxable_value_paise: number
          total_tax_paise: number
        }[]
      }
      day14_compute_round_off: {
        Args: { p_mode: string; p_raw_total_paise: number }
        Returns: number
      }
      day14_ensure_restaurant_billing_defaults: {
        Args: { p_restaurant_id: string }
        Returns: undefined
      }
      get_customer_session_bill_preview: {
        Args: {
          p_client_ip_hash: string
          p_cred_token: string
          p_qr_token: string
        }
        Returns: Json
      }
      get_public_receipt_by_token: {
        Args: { p_receipt_token: string }
        Returns: Json
      }
      initiate_upi_payment_attempt: {
        Args: {
          p_invoice_id: string
          p_notes?: string
          p_restaurant_id: string
          p_split_id?: string
        }
        Returns: Json
      }
      open_cash_register_session: {
        Args: {
          p_notes?: string
          p_opening_float_paise?: number
          p_register_id: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      prepare_or_finalize_session_invoice: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      record_cash_register_movement: {
        Args: {
          p_amount_paise: number
          p_movement_kind: Database["public"]["Enums"]["cash_movement_kind"]
          p_reason: string
          p_register_session_id: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      record_invoice_reprint: {
        Args: {
          p_format?: Database["public"]["Enums"]["receipt_print_format"]
          p_invoice_id: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      record_refund_and_credit_note: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      regenerate_invoice_receipt_link: {
        Args: { p_invoice_id: string; p_restaurant_id: string }
        Returns: Json
      }
      submit_pos_order: {
        Args: {
          p_billing_mode?: Database["public"]["Enums"]["billing_mode"]
          p_customer_instructions?: string
          p_guest_count?: number
          p_idempotency_key?: string
          p_items?: Json
          p_restaurant_id: string
          p_session_id?: string
          p_staff_notes?: string
          p_table_id?: string
        }
        Returns: Json
      }
      update_billing_settings: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      update_restaurant_payment_settings_secure: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      upsert_customer_record: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      upsert_receipt_template: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      void_invoice: {
        Args: {
          p_invoice_id: string
          p_reason: string
          p_restaurant_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      assignment_role_type: "PRIMARY" | "BACKUP"
      attendance_status: "CHECKED_IN" | "ON_BREAK" | "CHECKED_OUT" | "CORRECTED"
      billing_interval: "MONTHLY" | "ANNUAL" | "CUSTOM"
      billing_mode: "DINE_IN" | "COUNTER" | "TAKEAWAY"
      cash_movement_kind:
        | "OPENING_FLOAT"
        | "CASH_SALE"
        | "CASH_IN"
        | "CASH_OUT"
        | "CASH_REFUND"
        | "CLOSING_COUNT"
      cash_register_session_status: "OPEN" | "CLOSED"
      discount_scope: "ITEM" | "INVOICE"
      discount_value_type: "PERCENTAGE" | "FIXED_PAISE"
      floor_layout_element_type:
        | "ENTRANCE"
        | "EXIT"
        | "KITCHEN"
        | "SERVICE_COUNTER"
        | "RECEPTION"
        | "DECORATIVE_WALL"
      inventory_alert_status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED"
      inventory_alert_type:
        | "LOW_STOCK"
        | "OUT_OF_STOCK"
        | "EXPIRING_SOON"
        | "EXPIRED_BATCH"
        | "PENDING_DELIVERY"
        | "STOCK_DISCREPANCY"
        | "UNMAPPED_RECIPE"
      inventory_batch_status:
        | "AVAILABLE"
        | "EXPIRING_SOON"
        | "EXPIRED"
        | "QUARANTINED"
        | "DEPLETED"
      inventory_consumption_trigger: "ON_PREP_START" | "ON_ORDER_ACCEPT"
      inventory_count_status:
        | "DRAFT"
        | "IN_PROGRESS"
        | "PENDING_APPROVAL"
        | "APPROVED"
        | "CANCELLED"
      inventory_item_type:
        | "INGREDIENT"
        | "BEVERAGE"
        | "PACKAGING"
        | "CLEANING"
        | "SUPPLY"
      inventory_shortage_policy:
        | "ALLOW_SHORTAGE_WARNING"
        | "DEDUCT_AVAILABLE_ONLY"
        | "STRICT_BLOCK"
      inventory_unit_family: "WEIGHT" | "VOLUME" | "COUNT"
      inventory_valuation_method: "WEIGHTED_AVERAGE" | "FIFO" | "FEFO"
      inventory_wastage_reason:
        | "EXPIRED"
        | "DAMAGED"
        | "SPOILAGE"
        | "PREP_WASTE"
        | "CANCELLED_FOOD"
        | "DISCREPANCY"
        | "OTHER"
      invitation_delivery_status:
        | "PENDING_DELIVERY"
        | "SENT"
        | "DELIVERY_FAILED"
      invitation_status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED"
      invoice_settlement_status:
        | "UNPAID"
        | "PARTIALLY_PAID"
        | "PAID"
        | "PARTIALLY_REFUNDED"
        | "REFUNDED"
      invoice_status:
        | "DRAFT"
        | "FINALIZED"
        | "ISSUED"
        | "PAYMENT_PENDING"
        | "PAID"
        | "VOID"
        | "CREDITED"
      kitchen_item_status: "QUEUED" | "PREPARING" | "READY" | "CANCELLED"
      kitchen_priority: "NORMAL" | "HIGH" | "URGENT"
      kitchen_routing_mode:
        | "ITEM_THEN_CATEGORY_THEN_FALLBACK"
        | "CATEGORY_ONLY"
        | "ALL_TO_DEFAULT"
      kitchen_ticket_status:
        | "QUEUED"
        | "PREPARING"
        | "READY"
        | "COMPLETED"
        | "CANCELLED"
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
      notification_channel: "IN_APP" | "REALTIME" | "BROWSER_PUSH" | "WEB_PUSH" | "EMAIL" | "DESKTOP" | "MOBILE_PUSH"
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
      payment_method: "CASH" | "UPI" | "CARD" | "OTHER"
      payment_status:
        | "PENDING"
        | "INITIATED"
        | "AWAITING_VERIFICATION"
        | "VERIFIED"
        | "CONFIRMED"
        | "FAILED"
        | "CANCELLED"
        | "REJECTED"
        | "PARTIALLY_REFUNDED"
        | "REFUNDED"
      purchase_order_status:
        | "DRAFT"
        | "ORDERED"
        | "PARTIALLY_RECEIVED"
        | "RECEIVED"
        | "CANCELLED"
      receipt_print_format: "58mm" | "80mm" | "A4"
      refund_status: "PENDING_APPROVAL" | "CONFIRMED" | "REJECTED"
      restaurant_status: "PENDING" | "ACTIVE" | "SUSPENDED" | "ARCHIVED"
      session_status:
        | "ACTIVE"
        | "BILL_REQUESTED"
        | "BILLING_LOCKED"
        | "PAYMENT_PENDING"
        | "CLOSED"
        | "CANCELLED"
      shift_assignment_status:
        | "SCHEDULED"
        | "IN_PROGRESS"
        | "COMPLETED"
        | "CANCELLED"
      shift_type: "MORNING" | "AFTERNOON" | "EVENING" | "CUSTOM" | "SPLIT"
      split_mode: "EQUAL" | "CUSTOM_AMOUNT" | "ITEM_WISE"
      staff_availability_status:
        | "AVAILABLE"
        | "BUSY"
        | "ON_BREAK"
        | "OFF_DUTY"
        | "INACTIVE"
      staff_department:
        | "MANAGEMENT"
        | "SERVICE"
        | "KITCHEN"
        | "CASHIER"
        | "INVENTORY"
        | "SUPPORT"
      staff_employment_status: "ACTIVE" | "INACTIVE" | "ON_LEAVE" | "TERMINATED"
      stock_movement_type:
        | "IN"
        | "OUT"
        | "ADJUSTMENT"
        | "WASTAGE"
        | "OPENING_STOCK"
        | "PURCHASE_RECEIPT"
        | "RECIPE_CONSUMPTION"
        | "SUPPLIER_RETURN"
        | "TRANSFER_OUT"
        | "TRANSFER_IN"
        | "REVERSAL"
        | "RESERVATION"
        | "RESERVATION_RELEASE"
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
      tax_supply_type:
        | "INTRA_STATE"
        | "INTER_STATE"
        | "EXEMPT"
        | "UNREGISTERED"
      user_role:
        | "SUPER_ADMIN"
        | "RESTAURANT_ADMIN"
        | "MANAGER"
        | "CASHIER"
        | "WAITER"
        | "KITCHEN_STAFF"
        | "CUSTOMER"
        | "INVENTORY_MANAGER"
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
      assignment_role_type: ["PRIMARY", "BACKUP"],
      attendance_status: ["CHECKED_IN", "ON_BREAK", "CHECKED_OUT", "CORRECTED"],
      billing_interval: ["MONTHLY", "ANNUAL", "CUSTOM"],
      billing_mode: ["DINE_IN", "COUNTER", "TAKEAWAY"],
      cash_movement_kind: [
        "OPENING_FLOAT",
        "CASH_SALE",
        "CASH_IN",
        "CASH_OUT",
        "CASH_REFUND",
        "CLOSING_COUNT",
      ],
      cash_register_session_status: ["OPEN", "CLOSED"],
      discount_scope: ["ITEM", "INVOICE"],
      discount_value_type: ["PERCENTAGE", "FIXED_PAISE"],
      floor_layout_element_type: [
        "ENTRANCE",
        "EXIT",
        "KITCHEN",
        "SERVICE_COUNTER",
        "RECEPTION",
        "DECORATIVE_WALL",
      ],
      inventory_alert_status: ["OPEN", "ACKNOWLEDGED", "RESOLVED"],
      inventory_alert_type: [
        "LOW_STOCK",
        "OUT_OF_STOCK",
        "EXPIRING_SOON",
        "EXPIRED_BATCH",
        "PENDING_DELIVERY",
        "STOCK_DISCREPANCY",
        "UNMAPPED_RECIPE",
      ],
      inventory_batch_status: [
        "AVAILABLE",
        "EXPIRING_SOON",
        "EXPIRED",
        "QUARANTINED",
        "DEPLETED",
      ],
      inventory_consumption_trigger: ["ON_PREP_START", "ON_ORDER_ACCEPT"],
      inventory_count_status: [
        "DRAFT",
        "IN_PROGRESS",
        "PENDING_APPROVAL",
        "APPROVED",
        "CANCELLED",
      ],
      inventory_item_type: [
        "INGREDIENT",
        "BEVERAGE",
        "PACKAGING",
        "CLEANING",
        "SUPPLY",
      ],
      inventory_shortage_policy: [
        "ALLOW_SHORTAGE_WARNING",
        "DEDUCT_AVAILABLE_ONLY",
        "STRICT_BLOCK",
      ],
      inventory_unit_family: ["WEIGHT", "VOLUME", "COUNT"],
      inventory_valuation_method: ["WEIGHTED_AVERAGE", "FIFO", "FEFO"],
      inventory_wastage_reason: [
        "EXPIRED",
        "DAMAGED",
        "SPOILAGE",
        "PREP_WASTE",
        "CANCELLED_FOOD",
        "DISCREPANCY",
        "OTHER",
      ],
      invitation_delivery_status: [
        "PENDING_DELIVERY",
        "SENT",
        "DELIVERY_FAILED",
      ],
      invitation_status: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"],
      invoice_settlement_status: [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
      ],
      invoice_status: [
        "DRAFT",
        "FINALIZED",
        "ISSUED",
        "PAYMENT_PENDING",
        "PAID",
        "VOID",
        "CREDITED",
      ],
      kitchen_item_status: ["QUEUED", "PREPARING", "READY", "CANCELLED"],
      kitchen_priority: ["NORMAL", "HIGH", "URGENT"],
      kitchen_routing_mode: [
        "ITEM_THEN_CATEGORY_THEN_FALLBACK",
        "CATEGORY_ONLY",
        "ALL_TO_DEFAULT",
      ],
      kitchen_ticket_status: [
        "QUEUED",
        "PREPARING",
        "READY",
        "COMPLETED",
        "CANCELLED",
      ],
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
      payment_method: ["CASH", "UPI", "CARD", "OTHER"],
      payment_status: [
        "PENDING",
        "INITIATED",
        "AWAITING_VERIFICATION",
        "VERIFIED",
        "CONFIRMED",
        "FAILED",
        "CANCELLED",
        "REJECTED",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
      ],
      purchase_order_status: [
        "DRAFT",
        "ORDERED",
        "PARTIALLY_RECEIVED",
        "RECEIVED",
        "CANCELLED",
      ],
      receipt_print_format: ["58mm", "80mm", "A4"],
      refund_status: ["PENDING_APPROVAL", "CONFIRMED", "REJECTED"],
      restaurant_status: ["PENDING", "ACTIVE", "SUSPENDED", "ARCHIVED"],
      session_status: [
        "ACTIVE",
        "BILL_REQUESTED",
        "BILLING_LOCKED",
        "PAYMENT_PENDING",
        "CLOSED",
        "CANCELLED",
      ],
      shift_assignment_status: [
        "SCHEDULED",
        "IN_PROGRESS",
        "COMPLETED",
        "CANCELLED",
      ],
      shift_type: ["MORNING", "AFTERNOON", "EVENING", "CUSTOM", "SPLIT"],
      split_mode: ["EQUAL", "CUSTOM_AMOUNT", "ITEM_WISE"],
      staff_availability_status: [
        "AVAILABLE",
        "BUSY",
        "ON_BREAK",
        "OFF_DUTY",
        "INACTIVE",
      ],
      staff_department: [
        "MANAGEMENT",
        "SERVICE",
        "KITCHEN",
        "CASHIER",
        "INVENTORY",
        "SUPPORT",
      ],
      staff_employment_status: ["ACTIVE", "INACTIVE", "ON_LEAVE", "TERMINATED"],
      stock_movement_type: [
        "IN",
        "OUT",
        "ADJUSTMENT",
        "WASTAGE",
        "OPENING_STOCK",
        "PURCHASE_RECEIPT",
        "RECIPE_CONSUMPTION",
        "SUPPLIER_RETURN",
        "TRANSFER_OUT",
        "TRANSFER_IN",
        "REVERSAL",
        "RESERVATION",
        "RESERVATION_RELEASE",
      ],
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
      tax_supply_type: [
        "INTRA_STATE",
        "INTER_STATE",
        "EXEMPT",
        "UNREGISTERED",
      ],
      user_role: [
        "SUPER_ADMIN",
        "RESTAURANT_ADMIN",
        "MANAGER",
        "CASHIER",
        "WAITER",
        "KITCHEN_STAFF",
        "CUSTOMER",
        "INVENTORY_MANAGER",
      ],
    },
  },
} as const
