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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_invites: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          created_at: string
          email: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          content_id: string | null
          created_at: string
          event_type: string
          id: string
          template_id: string | null
          topic_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          template_id?: string | null
          topic_id?: string | null
          user_id: string
        }
        Update: {
          content_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          template_id?: string | null
          topic_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      bible_books: {
        Row: {
          abbreviation: string
          full_name: string
          sort_order: number
          testament: string
        }
        ComputedFields: never
        Insert: {
          abbreviation: string
          full_name: string
          sort_order: number
          testament: string
        }
        Update: {
          abbreviation?: string
          full_name?: string
          sort_order?: number
          testament?: string
        }
        Relationships: []
      }
      clips: {
        Row: {
          alt_text: string | null
          caption: string
          created_at: string
          created_by: string | null
          duration_seconds: number | null
          id: string
          position: number
          poster_path: string | null
          release_at: string | null
          series_id: string | null
          source_content_id: string | null
          source_seconds: number | null
          updated_at: string
          video_path: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          caption?: string
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          id?: string
          position?: number
          poster_path?: string | null
          release_at?: string | null
          series_id?: string | null
          source_content_id?: string | null
          source_seconds?: number | null
          updated_at?: string
          video_path: string
        }
        Update: {
          alt_text?: string | null
          caption?: string
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          id?: string
          position?: number
          poster_path?: string | null
          release_at?: string | null
          series_id?: string | null
          source_content_id?: string | null
          source_seconds?: number | null
          updated_at?: string
          video_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "clips_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clips_source_content_id_fkey"
            columns: ["source_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clips_source_content_id_fkey"
            columns: ["source_content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_items: {
        Row: {
          added_at: string
          collection_id: string
          content_id: string | null
          content_kind: string | null
          created_at: string
          id: string
          layout_slot: string
          planned_at: string | null
          planned_kind: string | null
          planned_title: string | null
          position: number
          release_at: string | null
          release_week: number | null
          show_title_publicly: boolean
          sort_order: number | null
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          collection_id: string
          content_id?: string | null
          content_kind?: string | null
          created_at?: string
          id?: string
          layout_slot?: string
          planned_at?: string | null
          planned_kind?: string | null
          planned_title?: string | null
          position?: number
          release_at?: string | null
          release_week?: number | null
          show_title_publicly?: boolean
          sort_order?: number | null
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          added_at?: string
          collection_id?: string
          content_id?: string | null
          content_kind?: string | null
          created_at?: string
          id?: string
          layout_slot?: string
          planned_at?: string | null
          planned_kind?: string | null
          planned_title?: string | null
          position?: number
          release_at?: string | null
          release_week?: number | null
          show_title_publicly?: boolean
          sort_order?: number | null
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          about_doc: Json | null
          banner_url: string | null
          cover_image_url: string | null
          created_at: string
          description: string | null
          description_md: string | null
          devotional_template_id: string | null
          eyebrow: string | null
          featured_clip_content_id: string | null
          hero_focal_desktop: string | null
          hero_focal_mobile: string | null
          id: string
          intro_video_content_id: string | null
          is_featured: boolean
          published_at: string | null
          rhythm_time: string | null
          rhythm_weekday: number | null
          series_month: string | null
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          summary: string | null
          tag_color: string | null
          taught_by: string[]
          themes: string[]
          title: string
          updated_at: string
          week_number: number | null
          writeup_body: string | null
          writeup_title: string | null
        }
        ComputedFields: never
        Insert: {
          about_doc?: Json | null
          banner_url?: string | null
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          description_md?: string | null
          devotional_template_id?: string | null
          eyebrow?: string | null
          featured_clip_content_id?: string | null
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          id?: string
          intro_video_content_id?: string | null
          is_featured?: boolean
          published_at?: string | null
          rhythm_time?: string | null
          rhythm_weekday?: number | null
          series_month?: string | null
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          tag_color?: string | null
          taught_by?: string[]
          themes?: string[]
          title: string
          updated_at?: string
          week_number?: number | null
          writeup_body?: string | null
          writeup_title?: string | null
        }
        Update: {
          about_doc?: Json | null
          banner_url?: string | null
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          description_md?: string | null
          devotional_template_id?: string | null
          eyebrow?: string | null
          featured_clip_content_id?: string | null
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          id?: string
          intro_video_content_id?: string | null
          is_featured?: boolean
          published_at?: string | null
          rhythm_time?: string | null
          rhythm_weekday?: number | null
          series_month?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          tag_color?: string | null
          taught_by?: string[]
          themes?: string[]
          title?: string
          updated_at?: string
          week_number?: number | null
          writeup_body?: string | null
          writeup_title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collections_devotional_template_id_fkey"
            columns: ["devotional_template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_featured_clip_content_id_fkey"
            columns: ["featured_clip_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_featured_clip_content_id_fkey"
            columns: ["featured_clip_content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_intro_video_content_id_fkey"
            columns: ["intro_video_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_intro_video_content_id_fkey"
            columns: ["intro_video_content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_agrees: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id?: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_agrees_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_agrees_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments_public"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_flags: {
        Row: {
          comment_id: string
          created_at: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          reason?: string | null
          user_id?: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_flags_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_flags_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments_public"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          agree_count: number
          author_name: string | null
          body: string
          content_id: string | null
          created_at: string
          day_number: number | null
          edited_at: string | null
          flag_count: number
          hidden_at: string | null
          hidden_by: string | null
          id: string
          parent_id: string | null
          reviewed_at: string | null
          template_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agree_count?: number
          author_name?: string | null
          body: string
          content_id?: string | null
          created_at?: string
          day_number?: number | null
          edited_at?: string | null
          flag_count?: number
          hidden_at?: string | null
          hidden_by?: string | null
          id?: string
          parent_id?: string | null
          reviewed_at?: string | null
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          agree_count?: number
          author_name?: string | null
          body?: string
          content_id?: string | null
          created_at?: string
          day_number?: number | null
          edited_at?: string | null
          flag_count?: number
          hidden_at?: string | null
          hidden_by?: string | null
          id?: string
          parent_id?: string | null
          reviewed_at?: string | null
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          reason: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          reason: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          reason?: string
          user_id?: string | null
        }
        Relationships: []
      }
      content_items: {
        Row: {
          author_name: string | null
          body: string | null
          body_doc: Json | null
          comments_enabled: boolean
          cover_image_url: string | null
          created_at: string
          duration_seconds: number | null
          excerpt: string | null
          external_url: string | null
          feature_new_this_month: boolean
          hero_caption: string | null
          hero_focal_desktop: string | null
          hero_focal_mobile: string | null
          hero_url: string | null
          id: string
          is_featured: boolean
          is_seed: boolean
          is_standalone: boolean
          kicker: string | null
          media_url: string | null
          published_at: string | null
          read_time_minutes: number | null
          release_at: string | null
          scheduled_at: string | null
          scripture_reference: string | null
          shelf: Database["public"]["Enums"]["content_shelf"] | null
          slug: string | null
          status: Database["public"]["Enums"]["content_status"]
          summary: string | null
          thumbnail_url: string | null
          title: string
          topic_id: string | null
          type: Database["public"]["Enums"]["content_type"]
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body?: string | null
          body_doc?: Json | null
          comments_enabled?: boolean
          cover_image_url?: string | null
          created_at?: string
          duration_seconds?: number | null
          excerpt?: string | null
          external_url?: string | null
          feature_new_this_month?: boolean
          hero_caption?: string | null
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          hero_url?: string | null
          id?: string
          is_featured?: boolean
          is_seed?: boolean
          is_standalone?: boolean
          kicker?: string | null
          media_url?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          release_at?: string | null
          scheduled_at?: string | null
          scripture_reference?: string | null
          shelf?: Database["public"]["Enums"]["content_shelf"] | null
          slug?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          thumbnail_url?: string | null
          title: string
          topic_id?: string | null
          type: Database["public"]["Enums"]["content_type"]
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          author_name?: string | null
          body?: string | null
          body_doc?: Json | null
          comments_enabled?: boolean
          cover_image_url?: string | null
          created_at?: string
          duration_seconds?: number | null
          excerpt?: string | null
          external_url?: string | null
          feature_new_this_month?: boolean
          hero_caption?: string | null
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          hero_url?: string | null
          id?: string
          is_featured?: boolean
          is_seed?: boolean
          is_standalone?: boolean
          kicker?: string | null
          media_url?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          release_at?: string | null
          scheduled_at?: string | null
          scripture_reference?: string | null
          shelf?: Database["public"]["Enums"]["content_shelf"] | null
          slug?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          thumbnail_url?: string | null
          title?: string
          topic_id?: string | null
          type?: Database["public"]["Enums"]["content_type"]
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_items_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      content_progress: {
        Row: {
          content_id: string | null
          day_number: number | null
          finished_at: string | null
          id: string
          progress: number
          response: string | null
          started_at: string
          template_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          day_number?: number | null
          finished_at?: string | null
          id?: string
          progress?: number
          response?: string | null
          started_at?: string
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          content_id?: string | null
          day_number?: number | null
          finished_at?: string | null
          id?: string
          progress?: number
          response?: string | null
          started_at?: string
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_progress_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      content_topics: {
        Row: {
          content_id: string
          created_at: string
          position: number
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          position?: number
          topic_id: string
        }
        Update: {
          content_id?: string
          created_at?: string
          position?: number
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_topics_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_topics_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_scriptures: {
        Row: {
          created_at: string
          id: string
          reference: string
          updated_at: string
          verse_text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reference: string
          updated_at?: string
          verse_text: string
        }
        Update: {
          created_at?: string
          id?: string
          reference?: string
          updated_at?: string
          verse_text?: string
        }
        Relationships: []
      }
      day_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          note_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          note_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          note_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      devotional_days: {
        Row: {
          apply_prompt: string | null
          created_at: string
          day_number: number
          focus_preview: string | null
          id: string
          is_override: boolean
          medium: Database["public"]["Enums"]["devotional_medium"]
          pray_prompt: string | null
          preview_carry: string | null
          preview_read: string | null
          preview_reflect: string | null
          questions: NonNullable<Json>
          reflect_prompt: string | null
          reflection_doc: Json | null
          scripture_note: string | null
          scripture_passage: string | null
          scripture_reference: string | null
          template_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          apply_prompt?: string | null
          created_at?: string
          day_number: number
          focus_preview?: string | null
          id?: string
          is_override?: boolean
          medium?: Database["public"]["Enums"]["devotional_medium"]
          pray_prompt?: string | null
          preview_carry?: string | null
          preview_read?: string | null
          preview_reflect?: string | null
          questions?: NonNullable<Json>
          reflect_prompt?: string | null
          reflection_doc?: Json | null
          scripture_note?: string | null
          scripture_passage?: string | null
          scripture_reference?: string | null
          template_id: string
          title: string
          updated_at?: string
        }
        Update: {
          apply_prompt?: string | null
          created_at?: string
          day_number?: number
          focus_preview?: string | null
          id?: string
          is_override?: boolean
          medium?: Database["public"]["Enums"]["devotional_medium"]
          pray_prompt?: string | null
          preview_carry?: string | null
          preview_read?: string | null
          preview_reflect?: string | null
          questions?: NonNullable<Json>
          reflect_prompt?: string | null
          reflection_doc?: Json | null
          scripture_note?: string | null
          scripture_passage?: string | null
          scripture_reference?: string | null
          template_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "devotional_days_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      devotional_entries: {
        Row: {
          apply_text: string | null
          book_confirmed: boolean
          book_of_bible: string | null
          book_source: Database["public"]["Enums"]["book_tag_source"] | null
          books_of_bible: string[]
          created_at: string
          entry_date: string
          entry_subtitle: string | null
          entry_title: string | null
          further_reading_text: string | null
          id: string
          is_starred: boolean
          pray_items: NonNullable<Json>
          pray_text: string | null
          reflect_text: string | null
          scripture_reference: string | null
          scripture_text: string | null
          template_id: string | null
          todo_items: NonNullable<Json>
          todo_text: string | null
          topic_ids: string[]
          updated_at: string
          user_id: string
          where_text: string | null
        }
        ComputedFields: never
        Insert: {
          apply_text?: string | null
          book_confirmed?: boolean
          book_of_bible?: string | null
          book_source?: Database["public"]["Enums"]["book_tag_source"] | null
          books_of_bible?: string[]
          created_at?: string
          entry_date?: string
          entry_subtitle?: string | null
          entry_title?: string | null
          further_reading_text?: string | null
          id?: string
          is_starred?: boolean
          pray_items?: NonNullable<Json>
          pray_text?: string | null
          reflect_text?: string | null
          scripture_reference?: string | null
          scripture_text?: string | null
          template_id?: string | null
          todo_items?: NonNullable<Json>
          todo_text?: string | null
          topic_ids?: string[]
          updated_at?: string
          user_id: string
          where_text?: string | null
        }
        Update: {
          apply_text?: string | null
          book_confirmed?: boolean
          book_of_bible?: string | null
          book_source?: Database["public"]["Enums"]["book_tag_source"] | null
          books_of_bible?: string[]
          created_at?: string
          entry_date?: string
          entry_subtitle?: string | null
          entry_title?: string | null
          further_reading_text?: string | null
          id?: string
          is_starred?: boolean
          pray_items?: NonNullable<Json>
          pray_text?: string | null
          reflect_text?: string | null
          scripture_reference?: string | null
          scripture_text?: string | null
          template_id?: string | null
          todo_items?: NonNullable<Json>
          todo_text?: string | null
          topic_ids?: string[]
          updated_at?: string
          user_id?: string
          where_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devotional_entries_book_of_bible_fkey"
            columns: ["book_of_bible"]
            isOneToOne: false
            referencedRelation: "bible_books"
            referencedColumns: ["abbreviation"]
          },
          {
            foreignKeyName: "devotional_entries_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      devotional_entries_backup_20261102: {
        Row: {
          apply_text: string | null
          book_confirmed: boolean | null
          book_of_bible: string | null
          book_source: Database["public"]["Enums"]["book_tag_source"] | null
          books_of_bible: string[] | null
          created_at: string | null
          entry_date: string | null
          entry_subtitle: string | null
          entry_title: string | null
          further_reading_text: string | null
          id: string | null
          pray_text: string | null
          reflect_text: string | null
          scripture_reference: string | null
          scripture_text: string | null
          template_id: string | null
          todo_items: Json | null
          todo_text: string | null
          topic_ids: string[] | null
          updated_at: string | null
          user_id: string | null
          where_text: string | null
        }
        ComputedFields: never
        Insert: {
          apply_text?: string | null
          book_confirmed?: boolean | null
          book_of_bible?: string | null
          book_source?: Database["public"]["Enums"]["book_tag_source"] | null
          books_of_bible?: string[] | null
          created_at?: string | null
          entry_date?: string | null
          entry_subtitle?: string | null
          entry_title?: string | null
          further_reading_text?: string | null
          id?: string | null
          pray_text?: string | null
          reflect_text?: string | null
          scripture_reference?: string | null
          scripture_text?: string | null
          template_id?: string | null
          todo_items?: Json | null
          todo_text?: string | null
          topic_ids?: string[] | null
          updated_at?: string | null
          user_id?: string | null
          where_text?: string | null
        }
        Update: {
          apply_text?: string | null
          book_confirmed?: boolean | null
          book_of_bible?: string | null
          book_source?: Database["public"]["Enums"]["book_tag_source"] | null
          books_of_bible?: string[] | null
          created_at?: string | null
          entry_date?: string | null
          entry_subtitle?: string | null
          entry_title?: string | null
          further_reading_text?: string | null
          id?: string | null
          pray_text?: string | null
          reflect_text?: string | null
          scripture_reference?: string | null
          scripture_text?: string | null
          template_id?: string | null
          todo_items?: Json | null
          todo_text?: string | null
          topic_ids?: string[] | null
          updated_at?: string | null
          user_id?: string | null
          where_text?: string | null
        }
        Relationships: []
      }
      devotional_movements: {
        Row: {
          created_at: string
          day_end: number
          day_start: number
          description: string | null
          id: string
          position: number
          template_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_end: number
          day_start: number
          description?: string | null
          id?: string
          position?: number
          template_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_end?: number
          day_start?: number
          description?: string | null
          id?: string
          position?: number
          template_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "devotional_movements_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      devotional_templates: {
        Row: {
          accent_color: string | null
          apply_prompt: string | null
          comments_enabled: boolean
          created_at: string
          description: string | null
          duration_days: number | null
          feature_new_this_month: boolean
          fill_mode: string
          hero_focal_desktop: string | null
          hero_focal_mobile: string | null
          hero_url: string | null
          id: string
          intro_video_url: string | null
          is_default: boolean
          is_featured: boolean
          is_seed: boolean
          is_standalone: boolean
          overview_aim: string | null
          overview_belief: string | null
          overview_intro: string | null
          overview_philosophy: string | null
          overview_problem: string | null
          overview_text: string | null
          pray_items: NonNullable<Json>
          pray_prompt: string | null
          reflect_prompt: string | null
          release_at: string | null
          scheduled_at: string | null
          scripture_focus: string | null
          scripture_items: NonNullable<Json>
          slug: string | null
          status: Database["public"]["Enums"]["content_status"]
          summary: string | null
          title: string
          todo_items_pool: NonNullable<Json>
          topic_id: string | null
          updated_at: string
          widget_cta_label: string | null
          widget_heading: string | null
          widget_subheading: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          apply_prompt?: string | null
          comments_enabled?: boolean
          created_at?: string
          description?: string | null
          duration_days?: number | null
          feature_new_this_month?: boolean
          fill_mode?: string
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          hero_url?: string | null
          id?: string
          intro_video_url?: string | null
          is_default?: boolean
          is_featured?: boolean
          is_seed?: boolean
          is_standalone?: boolean
          overview_aim?: string | null
          overview_belief?: string | null
          overview_intro?: string | null
          overview_philosophy?: string | null
          overview_problem?: string | null
          overview_text?: string | null
          pray_items?: NonNullable<Json>
          pray_prompt?: string | null
          reflect_prompt?: string | null
          release_at?: string | null
          scheduled_at?: string | null
          scripture_focus?: string | null
          scripture_items?: NonNullable<Json>
          slug?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          title: string
          todo_items_pool?: NonNullable<Json>
          topic_id?: string | null
          updated_at?: string
          widget_cta_label?: string | null
          widget_heading?: string | null
          widget_subheading?: string | null
        }
        Update: {
          accent_color?: string | null
          apply_prompt?: string | null
          comments_enabled?: boolean
          created_at?: string
          description?: string | null
          duration_days?: number | null
          feature_new_this_month?: boolean
          fill_mode?: string
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          hero_url?: string | null
          id?: string
          intro_video_url?: string | null
          is_default?: boolean
          is_featured?: boolean
          is_seed?: boolean
          is_standalone?: boolean
          overview_aim?: string | null
          overview_belief?: string | null
          overview_intro?: string | null
          overview_philosophy?: string | null
          overview_problem?: string | null
          overview_text?: string | null
          pray_items?: NonNullable<Json>
          pray_prompt?: string | null
          reflect_prompt?: string | null
          release_at?: string | null
          scheduled_at?: string | null
          scripture_focus?: string | null
          scripture_items?: NonNullable<Json>
          slug?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          title?: string
          todo_items_pool?: NonNullable<Json>
          topic_id?: string | null
          updated_at?: string
          widget_cta_label?: string | null
          widget_heading?: string | null
          widget_subheading?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devotional_templates_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      devotional_topics: {
        Row: {
          created_at: string
          position: number
          template_id: string
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          position?: number
          template_id: string
          topic_id: string
        }
        Update: {
          created_at?: string
          position?: number
          template_id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "devotional_topics_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devotional_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      discipleship_invites: {
        Row: {
          channel: string
          contact: string
          created_at: string
          id: string
          invitee_name: string | null
          inviter_id: string
          role: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          contact: string
          created_at?: string
          id?: string
          invitee_name?: string | null
          inviter_id: string
          role: string
          status?: string
          updated_at?: string
        }
        Update: {
          channel?: string
          contact?: string
          created_at?: string
          id?: string
          invitee_name?: string | null
          inviter_id?: string
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      discipleships: {
        Row: {
          created_at: string
          disciple_id: string
          id: string
          mentor_id: string
          requester_id: string
          status: Database["public"]["Enums"]["discipleship_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disciple_id: string
          id?: string
          mentor_id: string
          requester_id: string
          status?: Database["public"]["Enums"]["discipleship_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          disciple_id?: string
          id?: string
          mentor_id?: string
          requester_id?: string
          status?: Database["public"]["Enums"]["discipleship_status"]
          updated_at?: string
        }
        Relationships: []
      }
      discussion_comments: {
        Row: {
          body: string
          created_at: string
          essay_id: string
          id: string
          is_admin_pinned: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          essay_id: string
          id?: string
          is_admin_pinned?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          essay_id?: string
          id?: string
          is_admin_pinned?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_comments_essay_id_fkey"
            columns: ["essay_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_comments_essay_id_fkey"
            columns: ["essay_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_annotations: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          quote: string
          reference: string | null
          resolved_at: string | null
          updated_at: string
          user_id: string
          word_study_id: string | null
          workspace_item_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          kind: string
          quote?: string
          reference?: string | null
          resolved_at?: string | null
          updated_at?: string
          user_id: string
          word_study_id?: string | null
          workspace_item_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          quote?: string
          reference?: string | null
          resolved_at?: string | null
          updated_at?: string
          user_id?: string
          word_study_id?: string | null
          workspace_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doc_annotations_workspace_item_id_fkey"
            columns: ["workspace_item_id"]
            isOneToOne: false
            referencedRelation: "workspace_items"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_study_links: {
        Row: {
          created_at: string
          entry_date: string
          id: string
          status: string
          user_id: string
          workspace_item_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          id?: string
          status?: string
          user_id: string
          workspace_item_id: string
        }
        Update: {
          created_at?: string
          entry_date?: string
          id?: string
          status?: string
          user_id?: string
          workspace_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_study_links_workspace_item_id_fkey"
            columns: ["workspace_item_id"]
            isOneToOne: false
            referencedRelation: "workspace_items"
            referencedColumns: ["id"]
          },
        ]
      }
      facilitator_group_announcements: {
        Row: {
          body: string
          created_at: string
          group_id: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          group_id: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          group_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facilitator_group_announcements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "facilitator_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      facilitator_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facilitator_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "facilitator_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      facilitator_group_messages: {
        Row: {
          body: string
          created_at: string
          group_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          group_id: string
          id?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          group_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facilitator_group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "facilitator_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      facilitator_groups: {
        Row: {
          created_at: string
          description: string | null
          facilitator_id: string
          id: string
          invite_code: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          facilitator_id: string
          id?: string
          invite_code: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          facilitator_id?: string
          id?: string
          invite_code?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: Database["public"]["Enums"]["friendship_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: Database["public"]["Enums"]["friendship_status"]
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: Database["public"]["Enums"]["friendship_status"]
          updated_at?: string
        }
        Relationships: []
      }
      message_threads: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_group: boolean
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_group?: boolean
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_group?: boolean
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          body: string
          content_item_id: string | null
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          content_item_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          content_item_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe_key: string | null
          id: string
          kind: string
          link_params: NonNullable<Json>
          link_route: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind: string
          link_params?: NonNullable<Json>
          link_route?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind?: string
          link_params?: NonNullable<Json>
          link_route?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      page_content: {
        Row: {
          created_at: string
          field_key: string
          field_value: string
          id: string
          page_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_key: string
          field_value?: string
          id?: string
          page_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          field_key?: string
          field_value?: string
          id?: string
          page_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      pinned_quotes: {
        Row: {
          content_item_id: string
          created_at: string
          id: string
          quote_text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_item_id: string
          created_at?: string
          id?: string
          quote_text: string
          user_id: string
        }
        Update: {
          content_item_id?: string
          created_at?: string
          id?: string
          quote_text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pinned_quotes_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pinned_quotes_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_assignments: {
        Row: {
          completed_at: string | null
          created_at: string
          current_day: number
          id: string
          plan_id: string
          start_date: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_day?: number
          id?: string
          plan_id: string
          start_date: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_day?: number
          id?: string
          plan_id?: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_assignments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_day_completions: {
        Row: {
          assignment_id: string
          completed_at: string
          day_number: number
          id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          completed_at?: string
          day_number: number
          id?: string
        }
        Update: {
          assignment_id?: string
          completed_at?: string
          day_number?: number
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_day_completions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "plan_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_day_responses: {
        Row: {
          assignment_id: string
          created_at: string
          day_number: number
          id: string
          pray_reflection: string | null
          read_reflection: string | null
          task_done: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          day_number: number
          id?: string
          pray_reflection?: string | null
          read_reflection?: string | null
          task_done?: boolean
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          day_number?: number
          id?: string
          pray_reflection?: string | null
          read_reflection?: string | null
          task_done?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_day_responses_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "plan_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_days: {
        Row: {
          created_at: string
          day_number: number
          id: string
          plan_id: string
          pray_prompt: string | null
          read_content: string | null
          task_content: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_number: number
          id?: string
          plan_id: string
          pray_prompt?: string | null
          read_content?: string | null
          task_content?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_number?: number
          id?: string
          plan_id?: string
          pray_prompt?: string | null
          read_content?: string | null
          task_content?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_days_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          color: string
          created_at: string
          id: string
          length_days: number
          name: string
          owner_id: string
          source: string
          source_plan_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          length_days: number
          name: string
          owner_id: string
          source?: string
          source_plan_id?: string | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          length_days?: number
          name?: string
          owner_id?: string
          source?: string
          source_plan_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plans_source_plan_id_fkey"
            columns: ["source_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_tokens: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          revoked_at: string | null
          scope: string
          target_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          scope: string
          target_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          scope?: string
          target_id?: string
          token_hash?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          facilitator_level: number | null
          id: string
          member_since: string
          name: string | null
          skin: string
          space_name: string | null
          space_tagline: string | null
          streak_count: number
          theme_mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          facilitator_level?: number | null
          id: string
          member_since?: string
          name?: string | null
          skin?: string
          space_name?: string | null
          space_tagline?: string | null
          streak_count?: number
          theme_mode?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          facilitator_level?: number | null
          id?: string
          member_since?: string
          name?: string | null
          skin?: string
          space_name?: string | null
          space_tagline?: string | null
          streak_count?: number
          theme_mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      recurring_task_completions: {
        Row: {
          completed_at: string
          id: string
          occurrence_date: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          occurrence_date: string
          task_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          occurrence_date?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_task_completions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "recurring_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_task_exceptions: {
        Row: {
          action: string
          created_at: string
          id: string
          new_date: string | null
          new_end_time: string | null
          new_start_time: string | null
          original_date: string
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_date?: string | null
          new_end_time?: string | null
          new_start_time?: string | null
          original_date: string
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_date?: string | null
          new_end_time?: string | null
          new_start_time?: string | null
          original_date?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_task_exceptions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "recurring_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_tasks: {
        Row: {
          color: string
          created_at: string
          end_date: string | null
          end_time: string | null
          frequency: string
          hide_from_workspace: boolean
          id: string
          is_active: boolean
          item_kind: string
          month_days: number[]
          notes: string | null
          repeat_rule: Json | null
          start_date: string
          start_time: string | null
          title: string
          updated_at: string
          user_id: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          end_date?: string | null
          end_time?: string | null
          frequency: string
          hide_from_workspace?: boolean
          id?: string
          is_active?: boolean
          item_kind?: string
          month_days?: number[]
          notes?: string | null
          repeat_rule?: Json | null
          start_date?: string
          start_time?: string | null
          title: string
          updated_at?: string
          user_id: string
          weekdays?: number[]
        }
        Update: {
          color?: string
          created_at?: string
          end_date?: string | null
          end_time?: string | null
          frequency?: string
          hide_from_workspace?: boolean
          id?: string
          is_active?: boolean
          item_kind?: string
          month_days?: number[]
          notes?: string | null
          repeat_rule?: Json | null
          start_date?: string
          start_time?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          weekdays?: number[]
        }
        Relationships: []
      }
      release_reminders: {
        Row: {
          collection_item_id: string | null
          content_id: string | null
          created_at: string
          day_number: number | null
          id: string
          remind_at: string | null
          sent_at: string | null
          template_id: string | null
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection_item_id?: string | null
          content_id?: string | null
          created_at?: string
          day_number?: number | null
          id?: string
          remind_at?: string | null
          sent_at?: string | null
          template_id?: string | null
          title?: string | null
          user_id?: string
        }
        Update: {
          collection_item_id?: string | null
          content_id?: string | null
          created_at?: string
          day_number?: number | null
          id?: string
          remind_at?: string | null
          sent_at?: string | null
          template_id?: string | null
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "release_reminders_collection_item_id_fkey"
            columns: ["collection_item_id"]
            isOneToOne: false
            referencedRelation: "collection_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "release_reminders_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "release_reminders_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "release_reminders_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_items: {
        Row: {
          content_item_id: string | null
          devotional_template_id: string | null
          finished_at: string | null
          id: string
          kept: boolean
          saved_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_item_id?: string | null
          devotional_template_id?: string | null
          finished_at?: string | null
          id?: string
          kept?: boolean
          saved_at?: string
          user_id: string
        }
        Update: {
          content_item_id?: string | null
          devotional_template_id?: string | null
          finished_at?: string | null
          id?: string
          kept?: boolean
          saved_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_items_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_devotional_template_id_fkey"
            columns: ["devotional_template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_prayers: {
        Row: {
          categories: string[]
          created_at: string
          id: string
          notes: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          created_at?: string
          id?: string
          notes?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          categories?: string[]
          created_at?: string
          id?: string
          notes?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      series_follows: {
        Row: {
          collection_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          collection_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "series_follows_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_products: {
        Row: {
          category: string | null
          checkout_url: string | null
          cover_image_url: string | null
          created_at: string
          id: string
          is_active: boolean
          price_label: string | null
          season: string | null
          slug: string
          sort_order: number
          subtitle: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          checkout_url?: string | null
          cover_image_url?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          price_label?: string | null
          season?: string | null
          slug: string
          sort_order?: number
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          checkout_url?: string | null
          cover_image_url?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          price_label?: string | null
          season?: string | null
          slug?: string
          sort_order?: number
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      sticky_notes: {
        Row: {
          body: string
          color: string
          created_at: string
          id: string
          position: number
          rotation: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          color?: string
          created_at?: string
          id?: string
          position?: number
          rotation?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          color?: string
          created_at?: string
          id?: string
          position?: number
          rotation?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscribers: {
        Row: {
          created_at: string
          email: string
          first_name: string | null
          id: string
          season_interest: string | null
          source: string | null
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          season_interest?: string | null
          source?: string | null
          tags?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          season_interest?: string | null
          source?: string | null
          tags?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      thread_participants: {
        Row: {
          id: string
          joined_at: string
          last_read_at: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          last_read_at?: string
          thread_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          last_read_at?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_participants_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_subscriptions: {
        Row: {
          created_at: string
          id: string
          topic_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          topic_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          topic_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_subscriptions_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      topics: {
        Row: {
          color_key: string
          created_at: string
          created_by: string | null
          display_name: string | null
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color_key: string
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          color_key?: string
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      user_event_types: {
        Row: {
          color: string
          created_at: string
          id: string
          label: string
          sort_order: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          label: string
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          label?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_events: {
        Row: {
          color: string
          created_at: string
          end_date: string | null
          end_time: string | null
          event_date: string
          event_type: string
          hide_from_workspace: boolean
          id: string
          item_type: string
          notes: string | null
          repeat_rule: Json | null
          start_time: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          end_date?: string | null
          end_time?: string | null
          event_date: string
          event_type: string
          hide_from_workspace?: boolean
          id?: string
          item_type?: string
          notes?: string | null
          repeat_rule?: Json | null
          start_time?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          end_date?: string | null
          end_time?: string | null
          event_date?: string
          event_type?: string
          hide_from_workspace?: boolean
          id?: string
          item_type?: string
          notes?: string | null
          repeat_rule?: Json | null
          start_time?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_recommendations: {
        Row: {
          computed_at: string
          content_ids: string[]
          is_cold_start: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          content_ids?: string[]
          is_cold_start?: boolean
          user_id: string
        }
        Update: {
          computed_at?: string
          content_ids?: string[]
          is_cold_start?: boolean
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_tag_colors: {
        Row: {
          color: string
          created_at: string
          id: string
          tag: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          id?: string
          tag: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          tag?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      word_studies: {
        Row: {
          created_at: string
          id: string
          language: string | null
          meaning: string
          notes: Json | null
          notes_text: string
          original: string
          original_script: string | null
          part_of_speech: string | null
          strongs: string | null
          term: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          language?: string | null
          meaning?: string
          notes?: Json | null
          notes_text?: string
          original?: string
          original_script?: string | null
          part_of_speech?: string | null
          strongs?: string | null
          term: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          language?: string | null
          meaning?: string
          notes?: Json | null
          notes_text?: string
          original?: string
          original_script?: string | null
          part_of_speech?: string | null
          strongs?: string | null
          term?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workspace_items: {
        Row: {
          body: NonNullable<Json>
          body_text: string
          books_of_bible: string[]
          closed_at: string | null
          created_at: string
          devotional_entry_id: string | null
          folder_id: string | null
          hidden_from_recent_at: string | null
          id: string
          kind: string
          legacy_entry_id: string | null
          manual_order: number | null
          pages: Json | null
          pinned: boolean
          plan_assignment_id: string | null
          plan_day_number: number | null
          status: string
          tags: string[]
          title: string
          topic_ids: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: NonNullable<Json>
          body_text?: string
          books_of_bible?: string[]
          closed_at?: string | null
          created_at?: string
          devotional_entry_id?: string | null
          folder_id?: string | null
          hidden_from_recent_at?: string | null
          id?: string
          kind?: string
          legacy_entry_id?: string | null
          manual_order?: number | null
          pages?: Json | null
          pinned?: boolean
          plan_assignment_id?: string | null
          plan_day_number?: number | null
          status?: string
          tags?: string[]
          title?: string
          topic_ids?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: NonNullable<Json>
          body_text?: string
          books_of_bible?: string[]
          closed_at?: string | null
          created_at?: string
          devotional_entry_id?: string | null
          folder_id?: string | null
          hidden_from_recent_at?: string | null
          id?: string
          kind?: string
          legacy_entry_id?: string | null
          manual_order?: number | null
          pages?: Json | null
          pinned?: boolean
          plan_assignment_id?: string | null
          plan_day_number?: number | null
          status?: string
          tags?: string[]
          title?: string
          topic_ids?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_items_devotional_entry_id_fkey"
            columns: ["devotional_entry_id"]
            isOneToOne: false
            referencedRelation: "devotional_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_items_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "study_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_items_plan_assignment_id_fkey"
            columns: ["plan_assignment_id"]
            isOneToOne: false
            referencedRelation: "plan_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_items_backup_20261102: {
        Row: {
          body: Json | null
          body_text: string | null
          closed_at: string | null
          created_at: string | null
          devotional_entry_id: string | null
          id: string | null
          pinned: boolean | null
          plan_assignment_id: string | null
          plan_day_number: number | null
          status: string | null
          tags: string[] | null
          title: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: Json | null
          body_text?: string | null
          closed_at?: string | null
          created_at?: string | null
          devotional_entry_id?: string | null
          id?: string | null
          pinned?: boolean | null
          plan_assignment_id?: string | null
          plan_day_number?: number | null
          status?: string | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          body?: Json | null
          body_text?: string | null
          closed_at?: string | null
          created_at?: string | null
          devotional_entry_id?: string | null
          id?: string | null
          pinned?: boolean | null
          plan_assignment_id?: string | null
          plan_day_number?: number | null
          status?: string | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      workspace_items_grey_backup_20261230: {
        Row: {
          body: Json | null
          body_text: string | null
          id: string | null
          kind: string | null
          pages: Json | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          body?: Json | null
          body_text?: string | null
          id?: string | null
          kind?: string | null
          pages?: Json | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          body?: Json | null
          body_text?: string | null
          id?: string | null
          kind?: string | null
          pages?: Json | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      comments_public: {
        Row: {
          agree_count: number | null
          author_name: string | null
          body: string | null
          content_id: string | null
          created_at: string | null
          day_number: number | null
          edited_at: string | null
          id: string | null
          is_hidden: boolean | null
          parent_id: string | null
          template_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "comments_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "devotional_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items_public: {
        Row: {
          author_name: string | null
          body: string | null
          cover_image_url: string | null
          created_at: string | null
          duration_seconds: number | null
          excerpt: string | null
          external_url: string | null
          feature_new_this_month: boolean | null
          hero_focal_desktop: string | null
          hero_focal_mobile: string | null
          hero_url: string | null
          id: string | null
          is_featured: boolean | null
          kicker: string | null
          published_at: string | null
          read_time_minutes: number | null
          release_at: string | null
          scripture_reference: string | null
          shelf: Database["public"]["Enums"]["content_shelf"] | null
          slug: string | null
          summary: string | null
          thumbnail_url: string | null
          title: string | null
          topic_id: string | null
          type: Database["public"]["Enums"]["content_type"] | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body?: never
          cover_image_url?: string | null
          created_at?: string | null
          duration_seconds?: number | null
          excerpt?: string | null
          external_url?: string | null
          feature_new_this_month?: boolean | null
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          hero_url?: string | null
          id?: string | null
          is_featured?: boolean | null
          kicker?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          release_at?: string | null
          scripture_reference?: string | null
          shelf?: Database["public"]["Enums"]["content_shelf"] | null
          slug?: string | null
          summary?: string | null
          thumbnail_url?: string | null
          title?: string | null
          topic_id?: string | null
          type?: Database["public"]["Enums"]["content_type"] | null
          video_url?: string | null
        }
        Update: {
          author_name?: string | null
          body?: never
          cover_image_url?: string | null
          created_at?: string | null
          duration_seconds?: number | null
          excerpt?: string | null
          external_url?: string | null
          feature_new_this_month?: boolean | null
          hero_focal_desktop?: string | null
          hero_focal_mobile?: string | null
          hero_url?: string | null
          id?: string | null
          is_featured?: boolean | null
          kicker?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          release_at?: string | null
          scripture_reference?: string | null
          shelf?: Database["public"]["Enums"]["content_shelf"] | null
          slug?: string | null
          summary?: string | null
          thumbnail_url?: string | null
          title?: string | null
          topic_id?: string | null
          type?: Database["public"]["Enums"]["content_type"] | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_items_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      calendar_entry_days: {
        Args: Record<PropertyKey, never>
        Returns: {
          entry_date: string
          has_prayer: boolean
          has_where: boolean
          id: string
          is_starred: boolean
          photo_paths: string[]
          preview: string
          search_text: string
          template_id: string
          title: string
        }[]
      }
      calendar_entry_months: {
        Args: Record<PropertyKey, never>
        Returns: {
          entries: number
          month: string
        }[]
      }
      comments_review_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      compute_user_recommendations: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      deliver_release_notifications: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      detect_bible_book: { Args: { _txt: string }; Returns: string }
      get_facilitator_group_preview: {
        Args: { _code: string }
        Returns: {
          description: string
          facilitator_name: string
          id: string
          is_full: boolean
          member_count: number
          name: string
        }[]
      }
      get_facilitator_level: { Args: { _user_id: string }; Returns: number }
      get_popular_content_ids: { Args: { _limit?: number }; Returns: string[] }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_facilitator_group_member: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_facilitator_group_owner: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_facilitator_group_participant: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_thread_creator: {
        Args: { _thread_id: string; _user_id: string }
        Returns: boolean
      }
      is_thread_participant: {
        Args: { _thread_id: string; _user_id: string }
        Returns: boolean
      }
      join_facilitator_group_by_code: {
        Args: { _code: string }
        Returns: string
      }
      list_admins: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          email: string
          name: string
          user_id: string
        }[]
      }
      most_read_week: {
        Args: { _now?: string }
        Returns: {
          content_id: string
          n: number
        }[]
      }
      note_photo_paths_in_use: { Args: { _paths: string[] }; Returns: string[] }
      owns_plan: {
        Args: { _plan_id: string; _user_id: string }
        Returns: boolean
      }
      owns_plan_assignment: {
        Args: { _assignment_id: string; _user_id: string }
        Returns: boolean
      }
      publish_scheduled_content: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      search_profiles: {
        Args: { _q: string }
        Returns: {
          avatar_url: string
          created_at: string
          id: string
          member_since: string
          name: string
          streak_count: number
          updated_at: string
        }[]
      }
      series_stats: { Args: { _collection_id: string }; Returns: Json }
      subscribe_email: {
        Args: {
          _email: string
          _first_name: string
          _season: string
          _source: string
          _tags: string[]
        }
        Returns: undefined
      }
      viewer_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      book_tag_source: "manual" | "auto"
      content_shelf:
        | "watch"
        | "shorts"
        | "read"
        | "listen"
        | "devotionals"
        | "guides"
      content_status: "draft" | "published"
      content_type:
        | "teaching"
        | "essay"
        | "podcast"
        | "blog"
        | "clip"
        | "promoted"
      devotional_medium: "scripture" | "podcast" | "reflect"
      discipleship_status: "pending" | "accepted"
      friendship_status: "pending" | "accepted"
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
      app_role: ["admin", "moderator", "user"],
      book_tag_source: ["manual", "auto"],
      content_shelf: [
        "watch",
        "shorts",
        "read",
        "listen",
        "devotionals",
        "guides",
      ],
      content_status: ["draft", "published"],
      content_type: [
        "teaching",
        "essay",
        "podcast",
        "blog",
        "clip",
        "promoted",
      ],
      devotional_medium: ["scripture", "podcast", "reflect"],
      discipleship_status: ["pending", "accepted"],
      friendship_status: ["pending", "accepted"],
    },
  },
} as const
