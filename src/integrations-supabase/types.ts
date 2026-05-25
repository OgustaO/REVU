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
      annotations: {
        Row: {
          author_email: string | null
          author_name: string
          author_token: string | null
          content: string
          created_at: string
          id: string
          position_x: number
          position_y: number
          project_image_id: string
          reply: string | null
          reply_at: string | null
          resolved: boolean
          updated_at: string
        }
        Insert: {
          author_email?: string | null
          author_name: string
          author_token?: string | null
          content: string
          created_at?: string
          id?: string
          position_x: number
          position_y: number
          project_image_id: string
          reply?: string | null
          reply_at?: string | null
          resolved?: boolean
          updated_at?: string
        }
        Update: {
          author_email?: string | null
          author_name?: string
          author_token?: string | null
          content?: string
          created_at?: string
          id?: string
          position_x?: number
          position_y?: number
          project_image_id?: string
          reply?: string | null
          reply_at?: string | null
          resolved?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "annotations_project_image_id_fkey"
            columns: ["project_image_id"]
            isOneToOne: false
            referencedRelation: "project_images"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          project_id: string
          read: boolean
          related_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          project_id: string
          read?: boolean
          related_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          project_id?: string
          read?: boolean
          related_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_image_favorites: {
        Row: {
          author_token: string
          created_at: string
          id: string
          project_image_id: string
        }
        Insert: {
          author_token: string
          created_at?: string
          id?: string
          project_image_id: string
        }
        Update: {
          author_token?: string
          created_at?: string
          id?: string
          project_image_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_image_favorites_project_image_id_fkey"
            columns: ["project_image_id"]
            isOneToOne: false
            referencedRelation: "project_images"
            referencedColumns: ["id"]
          },
        ]
      }
      project_image_versions: {
        Row: {
          id: string
          image_name: string
          image_url: string
          project_image_id: string
          replaced_at: string
          replaced_by: string | null
        }
        Insert: {
          id?: string
          image_name: string
          image_url: string
          project_image_id: string
          replaced_at?: string
          replaced_by?: string | null
        }
        Update: {
          id?: string
          image_name?: string
          image_url?: string
          project_image_id?: string
          replaced_at?: string
          replaced_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_image_versions_project_image_id_fkey"
            columns: ["project_image_id"]
            isOneToOne: false
            referencedRelation: "project_images"
            referencedColumns: ["id"]
          },
        ]
      }
      project_images: {
        Row: {
          approved: boolean
          approved_at: string | null
          created_at: string
          id: string
          image_name: string
          image_url: string
          order_index: number
          private_storage_path: string | null
          project_id: string
        }
        Insert: {
          approved?: boolean
          approved_at?: string | null
          created_at?: string
          id?: string
          image_name: string
          image_url: string
          order_index?: number
          private_storage_path?: string | null
          project_id: string
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          created_at?: string
          id?: string
          image_name?: string
          image_url?: string
          order_index?: number
          private_storage_path?: string | null
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_images_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          cover_image_url: string | null
          created_at: string
          description: string | null
          id: string
          share_token: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          share_token?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          share_token?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_tracking: {
        Row: {
          identifier: string
          request_count: number | null
          window_start: string | null
        }
        Insert: {
          identifier: string
          request_count?: number | null
          window_start?: string | null
        }
        Update: {
          identifier?: string
          request_count?: number | null
          window_start?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_annotation_with_share_token: {
        Args: {
          p_author_email: string
          p_author_name: string
          p_author_token: string
          p_content: string
          p_position_x: number
          p_position_y: number
          p_project_image_id: string
          p_share_token: string
        }
        Returns: {
          author_email: string | null
          author_name: string
          author_token: string | null
          content: string
          created_at: string
          id: string
          position_x: number
          position_y: number
          project_image_id: string
          reply: string | null
          reply_at: string | null
          resolved: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "annotations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_image_with_share_token: {
        Args: { p_approved: boolean; p_image_id: string; p_share_token: string }
        Returns: {
          approved: boolean
          approved_at: string | null
          created_at: string
          id: string
          image_name: string
          image_url: string
          order_index: number
          private_storage_path: string | null
          project_id: string
        }
        SetofOptions: {
          from: "*"
          to: "project_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      check_rate_limit: {
        Args: {
          p_identifier: string
          p_max_requests: number
          p_window_seconds: number
        }
        Returns: boolean
      }
      delete_annotation_with_token: {
        Args: { p_annotation_id: string; p_author_token: string }
        Returns: boolean
      }
      get_annotations_by_share_token: {
        Args: { p_project_image_id: string; p_share_token: string }
        Returns: {
          author_name: string
          author_token: string
          content: string
          created_at: string
          id: string
          position_x: number
          position_y: number
          project_image_id: string
          reply: string
          reply_at: string
          resolved: boolean
          updated_at: string
        }[]
      }
      get_favorites_by_share_token: {
        Args: { p_author_token: string; p_share_token: string }
        Returns: {
          author_token: string
          created_at: string
          id: string
          project_image_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "project_image_favorites"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_image_versions_by_share_token: {
        Args: { p_project_image_id: string; p_share_token: string }
        Returns: {
          id: string
          image_name: string
          image_url: string
          project_image_id: string
          replaced_at: string
          replaced_by: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "project_image_versions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_project_by_share_token: {
        Args: { p_share_token: string }
        Returns: {
          cover_image_url: string | null
          created_at: string
          description: string | null
          id: string
          share_token: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "projects"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_project_images_by_share_token: {
        Args: { p_share_token: string }
        Returns: {
          approved: boolean
          approved_at: string | null
          created_at: string
          id: string
          image_name: string
          image_url: string
          order_index: number
          private_storage_path: string | null
          project_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "project_images"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      replace_image_with_share_token: {
        Args: {
          p_image_id: string
          p_new_image_name: string
          p_new_image_url: string
          p_share_token: string
        }
        Returns: {
          approved: boolean
          approved_at: string | null
          created_at: string
          id: string
          image_name: string
          image_url: string
          order_index: number
          private_storage_path: string | null
          project_id: string
        }
        SetofOptions: {
          from: "*"
          to: "project_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      restore_image_version: {
        Args: { p_image_id: string; p_version_id: string }
        Returns: {
          approved: boolean
          approved_at: string | null
          created_at: string
          id: string
          image_name: string
          image_url: string
          order_index: number
          private_storage_path: string | null
          project_id: string
        }
        SetofOptions: {
          from: "*"
          to: "project_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      restore_image_version_with_share_token: {
        Args: {
          p_image_id: string
          p_share_token: string
          p_version_id: string
        }
        Returns: {
          approved: boolean
          approved_at: string | null
          created_at: string
          id: string
          image_name: string
          image_url: string
          order_index: number
          private_storage_path: string | null
          project_id: string
        }
        SetofOptions: {
          from: "*"
          to: "project_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      toggle_favorite_with_share_token: {
        Args: {
          p_author_token: string
          p_project_image_id: string
          p_share_token: string
        }
        Returns: boolean
      }
      update_annotation_with_token: {
        Args: {
          p_annotation_id: string
          p_author_token: string
          p_content?: string
          p_reply?: string
          p_resolved?: boolean
        }
        Returns: {
          author_email: string | null
          author_name: string
          author_token: string | null
          content: string
          created_at: string
          id: string
          position_x: number
          position_y: number
          project_image_id: string
          reply: string | null
          reply_at: string | null
          resolved: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "annotations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
