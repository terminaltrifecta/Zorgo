export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      category: {
        Row: {
          category_id: number
          name: string
        }
        Insert: {
          category_id?: number
          name: string
        }
        Update: {
          category_id?: number
          name?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          customer_id: number
          email: string
          first_name: string
          last_name: string
          phone_number: number | null
          points: number | null
        }
        Insert: {
          customer_id?: number
          email: string
          first_name: string
          last_name: string
          phone_number?: number | null
          points?: number | null
        }
        Update: {
          customer_id?: number
          email?: string
          first_name?: string
          last_name?: string
          phone_number?: number | null
          points?: number | null
        }
        Relationships: []
      }
      franchise: {
        Row: {
          franchise_id: number
          name: string
        }
        Insert: {
          franchise_id?: number
          name: string
        }
        Update: {
          franchise_id?: number
          name?: string
        }
        Relationships: []
      }
      items: {
        Row: {
          category_id: number | null
          franchise_id: number
          ingredients: Json | null
          item_id: number
          name: string
          price: number
          status_id: number
        }
        Insert: {
          category_id?: number | null
          franchise_id: number
          ingredients?: Json | null
          item_id?: number
          name: string
          price: number
          status_id: number
        }
        Update: {
          category_id?: number | null
          franchise_id?: number
          ingredients?: Json | null
          item_id?: number
          name?: string
          price?: number
          status_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "items_franchise_id_foreign"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchise"
            referencedColumns: ["franchise_id"]
          },
          {
            foreignKeyName: "items_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "status"
            referencedColumns: ["status_id"]
          },
        ]
      }
      locations: {
        Row: {
          force_close: boolean
          franchise_id: number
          friday_close: string | null
          friday_open: string | null
          location: unknown
          location_id: number
          location_name: string | null
          monday_close: string | null
          monday_open: string | null
          saturday_close: string | null
          saturday_open: string | null
          schedule: Json | null
          sunday_close: string | null
          sunday_open: string | null
          thursday_close: string | null
          thursday_open: string | null
          tuesday_close: string | null
          tuesday_open: string | null
          user_id: string | null
          wednesday_close: string | null
          wednesday_open: string | null
        }
        Insert: {
          force_close?: boolean
          franchise_id: number
          friday_close?: string | null
          friday_open?: string | null
          location: unknown
          location_id?: number
          location_name?: string | null
          monday_close?: string | null
          monday_open?: string | null
          saturday_close?: string | null
          saturday_open?: string | null
          schedule?: Json | null
          sunday_close?: string | null
          sunday_open?: string | null
          thursday_close?: string | null
          thursday_open?: string | null
          tuesday_close?: string | null
          tuesday_open?: string | null
          user_id?: string | null
          wednesday_close?: string | null
          wednesday_open?: string | null
        }
        Update: {
          force_close?: boolean
          franchise_id?: number
          friday_close?: string | null
          friday_open?: string | null
          location?: unknown
          location_id?: number
          location_name?: string | null
          monday_close?: string | null
          monday_open?: string | null
          saturday_close?: string | null
          saturday_open?: string | null
          schedule?: Json | null
          sunday_close?: string | null
          sunday_open?: string | null
          thursday_close?: string | null
          thursday_open?: string | null
          tuesday_close?: string | null
          tuesday_open?: string | null
          user_id?: string | null
          wednesday_close?: string | null
          wednesday_open?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "locations_franchise_id_foreign"
            columns: ["franchise_id"]
            isOneToOne: false
            referencedRelation: "franchise"
            referencedColumns: ["franchise_id"]
          },
        ]
      }
      modifications: {
        Row: {
          category_id: number | null
          item_id: number | null
          location_id: number
          modification: string
          modification_id: number
          price: number
        }
        Insert: {
          category_id?: number | null
          item_id?: number | null
          location_id: number
          modification: string
          modification_id?: number
          price: number
        }
        Update: {
          category_id?: number | null
          item_id?: number | null
          location_id?: number
          modification?: string
          modification_id?: number
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "modifications_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "modifications_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "modifications_location_id_foreign"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["location_id"]
          },
        ]
      }
      modified_ordered_items: {
        Row: {
          modification_id: number
          ordered_item_id: number
        }
        Insert: {
          modification_id?: number
          ordered_item_id: number
        }
        Update: {
          modification_id?: number
          ordered_item_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "modifications"
            columns: ["modification_id"]
            isOneToOne: false
            referencedRelation: "modifications"
            referencedColumns: ["modification_id"]
          },
          {
            foreignKeyName: "ordered_items"
            columns: ["ordered_item_id"]
            isOneToOne: false
            referencedRelation: "ordered_items"
            referencedColumns: ["ordered_item_id"]
          },
        ]
      }
      ordered_items: {
        Row: {
          comments: string | null
          item_id: number
          order_id: number
          ordered_item_id: number
          quantity: number
        }
        Insert: {
          comments?: string | null
          item_id: number
          order_id: number
          ordered_item_id?: number
          quantity: number
        }
        Update: {
          comments?: string | null
          item_id?: number
          order_id?: number
          ordered_item_id?: number
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "ordered_items_item_id_foreign"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "ordered_items_order_id_foreign"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      orders: {
        Row: {
          customer_id: number
          is_pickup: boolean
          location: unknown | null
          location_id: number
          order_id: number
          status_id: number
          time_placed: string
          time_requested: number | null
        }
        Insert: {
          customer_id: number
          is_pickup: boolean
          location?: unknown | null
          location_id: number
          order_id?: number
          status_id: number
          time_placed: string
          time_requested?: number | null
        }
        Update: {
          customer_id?: number
          is_pickup?: boolean
          location?: unknown | null
          location_id?: number
          order_id?: number
          status_id?: number
          time_placed?: string
          time_requested?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_foreign"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "orders_location_id_foreign"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "orders_status_id_foreign"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "status"
            referencedColumns: ["status_id"]
          },
        ]
      }
      spatial_ref_sys: {
        Row: {
          auth_name: string | null
          auth_srid: number | null
          proj4text: string | null
          srid: number
          srtext: string | null
        }
        Insert: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid: number
          srtext?: string | null
        }
        Update: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid?: number
          srtext?: string | null
        }
        Relationships: []
      }
      status: {
        Row: {
          name: string
          status_id: number
        }
        Insert: {
          name: string
          status_id?: number
        }
        Update: {
          name?: string
          status_id?: number
        }
        Relationships: []
      }
      temporary_orders: {
        Row: {
          cart: Json
          id: string
          location_id: number | null
          time_created: string | null
          time_requested: number | null
        }
        Insert: {
          cart: Json
          id?: string
          location_id?: number | null
          time_created?: string | null
          time_requested?: number | null
        }
        Update: {
          cart?: Json
          id?: string
          location_id?: number | null
          time_created?: string | null
          time_requested?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "temporary_orders_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["location_id"]
          },
        ]
      }
    }
    Views: {
      geography_columns: {
        Row: {
          coord_dimension: number | null
          f_geography_column: unknown | null
          f_table_catalog: unknown | null
          f_table_name: unknown | null
          f_table_schema: unknown | null
          srid: number | null
          type: string | null
        }
        Relationships: []
      }
      geometry_columns: {
        Row: {
          coord_dimension: number | null
          f_geometry_column: unknown | null
          f_table_catalog: string | null
          f_table_name: unknown | null
          f_table_schema: unknown | null
          srid: number | null
          type: string | null
        }
        Insert: {
          coord_dimension?: number | null
          f_geometry_column?: unknown | null
          f_table_catalog?: string | null
          f_table_name?: unknown | null
          f_table_schema?: unknown | null
          srid?: number | null
          type?: string | null
        }
        Update: {
          coord_dimension?: number | null
          f_geometry_column?: unknown | null
          f_table_catalog?: string | null
          f_table_name?: unknown | null
          f_table_schema?: unknown | null
          srid?: number | null
          type?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      geometry_dump: {
        path: number[] | null
        geom: unknown | null
      }
      valid_detail: {
        valid: boolean | null
        reason: string | null
        location: unknown | null
      }
    }
  }
}

type PublicSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof PublicSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema["Enums"]
    ? PublicSchema["Enums"][PublicEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof PublicSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof PublicSchema["CompositeTypes"]
    ? PublicSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never