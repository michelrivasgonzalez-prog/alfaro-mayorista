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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      admin_accounts: {
        Row: {
          email: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          name: string
        }
        Update: {
          email?: string | null
          name?: string
        }
        Relationships: []
      }
      business_operations: {
        Row: {
          actor_id: string
          created_at: string
          entity_id: string | null
          id: string
          operation: string
          reason: string | null
          request_hash: string
          version: number
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          entity_id?: string | null
          id: string
          operation: string
          reason?: string | null
          request_hash: string
          version: number
        }
        Update: {
          actor_id?: string
          created_at?: string
          entity_id?: string | null
          id?: string
          operation?: string
          reason?: string | null
          request_hash?: string
          version?: number
        }
        Relationships: []
      }
      business_settings: {
        Row: {
          business_name: string
          current_rate: number
          id: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          business_name?: string
          current_rate?: number
          id?: number
          updated_at?: string
          version?: number
        }
        Update: {
          business_name?: string
          current_rate?: number
          id?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      business_states: {
        Row: {
          data: NonNullable<Json>
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      cash_boxes: {
        Row: {
          created_at: string
          created_by: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          created_at?: string
          created_by?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      cash_counts: {
        Row: {
          box_id: string
          created_at: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          box_id: string
          created_at?: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          box_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_counts_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "cash_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_movements: {
        Row: {
          amount: number
          box_id: string
          created_at: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          box_id: string
          created_at?: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          amount?: number
          box_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_movements_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "cash_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      client_payment_allocations: {
        Row: {
          amount: number
          document_id: string
          payment_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          document_id: string
          payment_id: string
        }
        Update: {
          amount?: number
          document_id?: string
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "client_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      client_payments: {
        Row: {
          amount: number
          box_id: string
          client_id: string
          created_at: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          box_id: string
          client_id: string
          created_at?: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          amount?: number
          box_id?: string
          client_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_payments_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "cash_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_payments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          created_at: string
          created_by: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          created_at?: string
          created_by?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      entry_lines: {
        Row: {
          data: NonNullable<Json>
          document_id: string
          line_number: number
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          document_id: string
          line_number: number
          product_id: string
          quantity: number
        }
        Update: {
          data?: NonNullable<Json>
          document_id?: string
          line_number?: number
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "entry_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "goods_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_rates: {
        Row: {
          created_at: string
          created_by: string
          data: NonNullable<Json>
          id: string
          rate: number
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          data: NonNullable<Json>
          id: string
          rate: number
          updated_at?: string
          updated_by: string
        }
        Update: {
          created_at?: string
          created_by?: string
          data?: NonNullable<Json>
          id?: string
          rate?: number
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          box_id: string
          created_at: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          box_id: string
          created_at?: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          amount?: number
          box_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "cash_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      goods_entries: {
        Row: {
          balance: number
          created_at: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          document_date: string
          id: string
          status: string
          supplier_id: string
          total: number
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          balance: number
          created_at?: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          document_date: string
          id: string
          status: string
          supplier_id: string
          total: number
          updated_at?: string
          updated_by: string
        }
        Update: {
          balance?: number
          created_at?: string
          created_by?: string
          currency?: string
          data?: NonNullable<Json>
          document_date?: string
          id?: string
          status?: string
          supplier_id?: string
          total?: number
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "goods_entries_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      operation_logs: {
        Row: {
          created_at: string
          entity_id: string | null
          id: string
          operation: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          id?: string
          operation: string
          reason?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          id?: string
          operation?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      order_lines: {
        Row: {
          data: NonNullable<Json>
          document_id: string
          line_number: number
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          document_id: string
          line_number: number
          product_id: string
          quantity: number
        }
        Update: {
          data?: NonNullable<Json>
          document_id?: string
          line_number?: number
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string
          data: NonNullable<Json>
          id: string
          status: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by: string
          data: NonNullable<Json>
          id: string
          status: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string
          data?: NonNullable<Json>
          id?: string
          status?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          average_cost: number
          created_at: string
          created_by: string
          data: NonNullable<Json>
          id: string
          stock: number
          supplier_id: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          average_cost: number
          created_at?: string
          created_by: string
          data: NonNullable<Json>
          id: string
          stock: number
          supplier_id?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          average_cost?: number
          created_at?: string
          created_by?: string
          data?: NonNullable<Json>
          id?: string
          stock?: number
          supplier_id?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          display_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          display_name: string
          id: string
        }
        Update: {
          display_name?: string
          id?: string
        }
        Relationships: []
      }
      sale_lines: {
        Row: {
          data: NonNullable<Json>
          document_id: string
          line_number: number
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          document_id: string
          line_number: number
          product_id: string
          quantity: number
        }
        Update: {
          data?: NonNullable<Json>
          document_id?: string
          line_number?: number
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          balance: number
          client_id: string | null
          created_at: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          document_date: string
          id: string
          status: string
          total: number
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          balance: number
          client_id?: string | null
          created_at?: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          document_date: string
          id: string
          status: string
          total: number
          updated_at?: string
          updated_by: string
        }
        Update: {
          balance?: number
          client_id?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          data?: NonNullable<Json>
          document_date?: string
          id?: string
          status?: string
          total?: number
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payment_allocations: {
        Row: {
          amount: number
          document_id: string
          payment_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          document_id: string
          payment_id: string
        }
        Update: {
          amount?: number
          document_id?: string
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payment_allocations_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "goods_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "supplier_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          amount: number
          box_id: string
          created_at: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          supplier_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          box_id: string
          created_at?: string
          created_by: string
          currency: string
          data: NonNullable<Json>
          id: string
          supplier_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          amount?: number
          box_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          data?: NonNullable<Json>
          id?: string
          supplier_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "cash_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          created_at: string
          created_by: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          created_at?: string
          created_by?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      read_shared_business: { Args: Record<PropertyKey, never>; Returns: Json }
      save_business_state: {
        Args: {
          p_data: Json
          p_entity_id?: string
          p_expected_version?: number
          p_operation: string
          p_reason?: string
        }
        Returns: number
      }
      save_shared_business: {
        Args: {
          p_data: Json
          p_entity_id?: string
          p_expected_version: number
          p_operation: string
          p_reason?: string
          p_request_id: string
        }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin"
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
  public: {
    Enums: {
      app_role: ["admin"],
    },
  },
} as const
