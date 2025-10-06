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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      customers: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          hotel_id: string
          id: string
          phone: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          hotel_id: string
          id?: string
          phone?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          hotel_id?: string
          id?: string
          phone?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      home_room_cards: {
        Row: {
          amenities: string[] | null
          created_at: string
          description: string | null
          features: string[] | null
          guests: number | null
          id: string
          image_url: string
          name: string
          price: number
          published: boolean
          size: string | null
          sort_order: number | null
          updated_at: string
        }
        Insert: {
          amenities?: string[] | null
          created_at?: string
          description?: string | null
          features?: string[] | null
          guests?: number | null
          id?: string
          image_url: string
          name: string
          price?: number
          published?: boolean
          size?: string | null
          sort_order?: number | null
          updated_at?: string
        }
        Update: {
          amenities?: string[] | null
          created_at?: string
          description?: string | null
          features?: string[] | null
          guests?: number | null
          id?: string
          image_url?: string
          name?: string
          price?: number
          published?: boolean
          size?: string | null
          sort_order?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      hotel_settings: {
        Row: {
          address: string | null
          city: string | null
          contact_email: string | null
          contact_phone: string | null
          country: string | null
          created_at: string
          favicon_url: string | null
          hotel_id: string
          is_public: boolean
          logo_url: string | null
          primary_color: string | null
          secondary_color: string | null
          state: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          favicon_url?: string | null
          hotel_id: string
          is_public?: boolean
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          favicon_url?: string | null
          hotel_id?: string
          is_public?: boolean
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_settings_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: true
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotels: {
        Row: {
          created_at: string
          domain: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          domain?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          domain?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      integration_settings: {
        Row: {
          config: Json
          created_at: string
          hotel_id: string
          id: string
          is_enabled: boolean
          provider: Database["public"]["Enums"]["integration_provider"]
          secret_ref: string | null
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          hotel_id: string
          id?: string
          is_enabled?: boolean
          provider: Database["public"]["Enums"]["integration_provider"]
          secret_ref?: string | null
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          hotel_id?: string
          id?: string
          is_enabled?: boolean
          provider?: Database["public"]["Enums"]["integration_provider"]
          secret_ref?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_settings_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          hotel_id: string
          id: string
          payload: Json
          provider: string
          reservation_id: string | null
          status: Database["public"]["Enums"]["notification_status"]
          template: string
          to_email: string | null
        }
        Insert: {
          created_at?: string
          hotel_id: string
          id?: string
          payload?: Json
          provider?: string
          reservation_id?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          template: string
          to_email?: string | null
        }
        Update: {
          created_at?: string
          hotel_id?: string
          id?: string
          payload?: Json
          provider?: string
          reservation_id?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          template?: string
          to_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          hotel_id: string
          id: string
          provider: string
          provider_payment_id: string | null
          raw: Json
          reservation_id: string
          status: Database["public"]["Enums"]["payment_status"]
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          hotel_id: string
          id?: string
          provider: string
          provider_payment_id?: string | null
          raw?: Json
          reservation_id: string
          status?: Database["public"]["Enums"]["payment_status"]
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          hotel_id?: string
          id?: string
          provider?: string
          provider_payment_id?: string | null
          raw?: Json
          reservation_id?: string
          status?: Database["public"]["Enums"]["payment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payments_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_rules: {
        Row: {
          created_at: string
          date_end: string
          date_start: string
          days_of_week: number[]
          hotel_id: string
          id: string
          is_active: boolean
          min_nights: number
          price: number
          room_type_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          date_end: string
          date_start: string
          days_of_week?: number[]
          hotel_id: string
          id?: string
          is_active?: boolean
          min_nights?: number
          price: number
          room_type_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_end?: string
          date_start?: string
          days_of_week?: number[]
          hotel_id?: string
          id?: string
          is_active?: boolean
          min_nights?: number
          price?: number
          room_type_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rules_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rules_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "home_room_cards_view"
            referencedColumns: ["room_type_id"]
          },
          {
            foreignKeyName: "pricing_rules_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "room_types"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          created_at: string | null
          description: string | null
          hotel_id: string
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          hotel_id: string
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          hotel_id?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean | null
          category: string | null
          created_at: string
          currency: string | null
          description: string | null
          hotel_id: string | null
          id: string
          image_url: string | null
          name: string
          price: number
          product_type: string | null
          sku: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean | null
          category?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          hotel_id?: string | null
          id?: string
          image_url?: string | null
          name: string
          price?: number
          product_type?: string | null
          sku?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean | null
          category?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          hotel_id?: string | null
          id?: string
          image_url?: string | null
          name?: string
          price?: number
          product_type?: string | null
          sku?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          currency: string | null
          id: string
          issued_at: string
          receipt_html: string | null
          reservation_id: string | null
          total: number | null
        }
        Insert: {
          currency?: string | null
          id?: string
          issued_at?: string
          receipt_html?: string | null
          reservation_id?: string | null
          total?: number | null
        }
        Update: {
          currency?: string | null
          id?: string
          issued_at?: string
          receipt_html?: string | null
          reservation_id?: string | null
          total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "receipts_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_events: {
        Row: {
          by_user: string | null
          created_at: string
          id: string
          new_status: Database["public"]["Enums"]["reservation_status"] | null
          notes: string | null
          old_status: Database["public"]["Enums"]["reservation_status"] | null
          reservation_id: string
          type: string
        }
        Insert: {
          by_user?: string | null
          created_at?: string
          id?: string
          new_status?: Database["public"]["Enums"]["reservation_status"] | null
          notes?: string | null
          old_status?: Database["public"]["Enums"]["reservation_status"] | null
          reservation_id: string
          type: string
        }
        Update: {
          by_user?: string | null
          created_at?: string
          id?: string
          new_status?: Database["public"]["Enums"]["reservation_status"] | null
          notes?: string | null
          old_status?: Database["public"]["Enums"]["reservation_status"] | null
          reservation_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_events_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_items: {
        Row: {
          created_at: string
          day: string
          id: string
          nightly_rate: number
          reservation_id: string
          room_id: string | null
          room_type_id: string
        }
        Insert: {
          created_at?: string
          day: string
          id?: string
          nightly_rate: number
          reservation_id: string
          room_id?: string | null
          room_type_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          nightly_rate?: number
          reservation_id?: string
          room_id?: string | null
          room_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_items_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "home_room_cards_view"
            referencedColumns: ["room_type_id"]
          },
          {
            foreignKeyName: "reservation_items_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "room_types"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          check_in: string
          check_out: string
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          currency: string
          customer_id: string
          guests: number
          hotel_id: string
          id: string
          nights: number | null
          notes: string | null
          reservation_code: string | null
          room_id: string | null
          status: Database["public"]["Enums"]["reservation_status"]
          total_amount: number
          updated_at: string
          user_id: string | null
        }
        Insert: {
          check_in: string
          check_out: string
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          currency?: string
          customer_id: string
          guests: number
          hotel_id: string
          id?: string
          nights?: number | null
          notes?: string | null
          reservation_code?: string | null
          room_id?: string | null
          status?: Database["public"]["Enums"]["reservation_status"]
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          check_in?: string
          check_out?: string
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          currency?: string
          customer_id?: string
          guests?: number
          hotel_id?: string
          id?: string
          nights?: number | null
          notes?: string | null
          reservation_code?: string | null
          room_id?: string | null
          status?: Database["public"]["Enums"]["reservation_status"]
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reservations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          hotel_id: string
          id: string
          is_featured: boolean
          rating: number
          reservation_id: string | null
          status: Database["public"]["Enums"]["review_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          comment?: string | null
          created_at?: string
          hotel_id: string
          id?: string
          is_featured?: boolean
          rating: number
          reservation_id?: string | null
          status?: Database["public"]["Enums"]["review_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          hotel_id?: string
          id?: string
          is_featured?: boolean
          rating?: number
          reservation_id?: string | null
          status?: Database["public"]["Enums"]["review_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      room_charges: {
        Row: {
          created_at: string
          currency: string | null
          description: string | null
          id: string
          product_id: string | null
          quantity: number | null
          reservation_id: string | null
          total: number | null
          unit_price: number | null
        }
        Insert: {
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          product_id?: string | null
          quantity?: number | null
          reservation_id?: string | null
          total?: number | null
          unit_price?: number | null
        }
        Update: {
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          product_id?: string | null
          quantity?: number | null
          reservation_id?: string | null
          total?: number | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "room_charges_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_charges_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      room_types: {
        Row: {
          amenities: Json
          base_price: number
          created_at: string
          description: string | null
          hotel_id: string
          id: string
          images: Json
          is_active: boolean
          max_guests: number
          name: string
          published: boolean
          updated_at: string
        }
        Insert: {
          amenities?: Json
          base_price: number
          created_at?: string
          description?: string | null
          hotel_id: string
          id?: string
          images?: Json
          is_active?: boolean
          max_guests: number
          name: string
          published?: boolean
          updated_at?: string
        }
        Update: {
          amenities?: Json
          base_price?: number
          created_at?: string
          description?: string | null
          hotel_id?: string
          id?: string
          images?: Json
          is_active?: boolean
          max_guests?: number
          name?: string
          published?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_types_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          created_at: string
          floor: string | null
          hotel_id: string
          id: string
          is_active: boolean
          number: string
          room_number: string | null
          room_type_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          floor?: string | null
          hotel_id: string
          id?: string
          is_active?: boolean
          number: string
          room_number?: string | null
          room_type_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          floor?: string | null
          hotel_id?: string
          id?: string
          is_active?: boolean
          number?: string
          room_number?: string | null
          room_type_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rooms_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "home_room_cards_view"
            referencedColumns: ["room_type_id"]
          },
          {
            foreignKeyName: "rooms_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "room_types"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          hotel_id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          hotel_id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          hotel_id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_events: {
        Row: {
          created_at: string
          event_type: string | null
          hotel_id: string
          id: string
          payload: Json
          processed_at: string | null
          provider: string
          signature: string | null
        }
        Insert: {
          created_at?: string
          event_type?: string | null
          hotel_id: string
          id?: string
          payload: Json
          processed_at?: string | null
          provider: string
          signature?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string | null
          hotel_id?: string
          id?: string
          payload?: Json
          processed_at?: string | null
          provider?: string
          signature?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webhook_events_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      home_room_cards_view: {
        Row: {
          amenities: string[] | null
          created_at: string | null
          description: string | null
          features: string[] | null
          guests: number | null
          image_url: string | null
          name: string | null
          price: number | null
          published: boolean | null
          room_type_id: string | null
          size: string | null
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          amenities?: never
          created_at?: string | null
          description?: never
          features?: never
          guests?: number | null
          image_url?: never
          name?: string | null
          price?: number | null
          published?: boolean | null
          room_type_id?: string | null
          size?: never
          sort_order?: never
          updated_at?: string | null
        }
        Update: {
          amenities?: never
          created_at?: string | null
          description?: never
          features?: never
          guests?: number | null
          image_url?: never
          name?: string | null
          price?: number | null
          published?: boolean | null
          room_type_id?: string | null
          size?: never
          sort_order?: never
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      citext: {
        Args: { "": boolean } | { "": string } | { "": unknown }
        Returns: string
      }
      citext_hash: {
        Args: { "": string }
        Returns: number
      }
      citextin: {
        Args: { "": unknown }
        Returns: string
      }
      citextout: {
        Args: { "": string }
        Returns: unknown
      }
      citextrecv: {
        Args: { "": unknown }
        Returns: string
      }
      citextsend: {
        Args: { "": string }
        Returns: string
      }
      is_hotel_admin: {
        Args: { hotel: string }
        Returns: boolean
      }
    }
    Enums: {
      integration_provider:
        | "supabase"
        | "mercadopago"
        | "resend"
        | "imagekit"
        | "builder_cms"
      notification_status: "queued" | "sent" | "failed"
      payment_status:
        | "pending"
        | "approved"
        | "rejected"
        | "refunded"
        | "cancelled"
      reservation_status:
        | "pending"
        | "confirmed"
        | "cancelled"
        | "paid"
        | "refunded"
      review_status: "pending" | "approved" | "rejected"
      user_role: "admin" | "staff" | "customer"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      integration_provider: [
        "supabase",
        "mercadopago",
        "resend",
        "imagekit",
        "builder_cms",
      ],
      notification_status: ["queued", "sent", "failed"],
      payment_status: [
        "pending",
        "approved",
        "rejected",
        "refunded",
        "cancelled",
      ],
      reservation_status: [
        "pending",
        "confirmed",
        "cancelled",
        "paid",
        "refunded",
      ],
      review_status: ["pending", "approved", "rejected"],
      user_role: ["admin", "staff", "customer"],
    },
  },
} as const
