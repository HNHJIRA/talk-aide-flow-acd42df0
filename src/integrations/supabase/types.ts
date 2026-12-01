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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      account_controls: {
        Row: {
          last_active_at: string | null
          reason: string | null
          status: string
          suspended_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_active_at?: string | null
          reason?: string | null
          status?: string
          suspended_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          last_active_at?: string | null
          reason?: string | null
          status?: string
          suspended_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ad_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          provider: string
          provider_event_id: string | null
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          provider: string
          provider_event_id?: string | null
          session_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          provider?: string
          provider_event_id?: string | null
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_rewards: {
        Row: {
          ad_event_id: string | null
          created_at: string
          id: string
          seconds_granted: number
          session_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ad_event_id?: string | null
          created_at?: string
          id?: string
          seconds_granted: number
          session_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          ad_event_id?: string | null
          created_at?: string
          id?: string
          seconds_granted?: number
          session_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_rewards_ad_event_id_fkey"
            columns: ["ad_event_id"]
            isOneToOne: true
            referencedRelation: "ad_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_rewards_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_sources: {
        Row: {
          device_label: string | null
          ended_at: string | null
          id: string
          metadata: NonNullable<Json>
          session_id: string
          source_type: string
          started_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_label?: string | null
          ended_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          session_id: string
          source_type: string
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          device_label?: string | null
          ended_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          session_id?: string
          source_type?: string
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_sources_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_events: {
        Row: {
          amount_cents: number
          currency: string
          environment: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          occurred_at: string
          reconciled_at_ms: number
          status: string
          stripe_event_id: string | null
          stripe_invoice_id: string | null
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          currency?: string
          environment?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          reconciled_at_ms?: number
          status: string
          stripe_event_id?: string | null
          stripe_invoice_id?: string | null
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          currency?: string
          environment?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          reconciled_at_ms?: number
          status?: string
          stripe_event_id?: string | null
          stripe_invoice_id?: string | null
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      business_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      candidate_claims: {
        Row: {
          claim: string
          confidence: number
          created_at: string
          id: string
          project_id: string | null
          said_by: string
          session_id: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claim: string
          confidence?: number
          created_at?: string
          id?: string
          project_id?: string | null
          said_by?: string
          session_id: string
          topic: string
          user_id: string
        }
        Update: {
          claim?: string
          confidence?: number
          created_at?: string
          id?: string
          project_id?: string | null
          said_by?: string
          session_id?: string
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_claims_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_claims_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_pairings: {
        Row: {
          approved_at: string | null
          bridge_token: string
          code: string
          companion_os: string | null
          companion_version: string | null
          created_at: string
          expires_at: string
          id: string
          revoked_at: string | null
          session_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          bridge_token: string
          code: string
          companion_os?: string | null
          companion_version?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          session_id: string
          status?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          bridge_token?: string
          code?: string
          companion_os?: string | null
          companion_version?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          session_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_pairings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_usage: {
        Row: {
          consumed_seconds: number
          extension_seconds: number
          total_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consumed_seconds?: number
          extension_seconds?: number
          total_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          consumed_seconds?: number
          extension_seconds?: number
          total_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      desktop_releases: {
        Row: {
          architecture: string
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          is_active: boolean
          is_test_build: boolean
          minimum_os: string | null
          platform: string
          release_notes: string | null
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          architecture?: string
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url: string
          id?: string
          is_active?: boolean
          is_test_build?: boolean
          minimum_os?: string | null
          platform?: string
          release_notes?: string | null
          updated_at?: string
          version: string
        }
        Update: {
          architecture?: string
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          is_active?: boolean
          is_test_build?: boolean
          minimum_os?: string | null
          platform?: string
          release_notes?: string | null
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      detected_questions: {
        Row: {
          category: string
          confidence: number | null
          created_at: string
          id: string
          normalized_question: string
          question_text: string
          session_id: string
          status: string
          transcript_segment_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          confidence?: number | null
          created_at?: string
          id?: string
          normalized_question: string
          question_text: string
          session_id: string
          status?: string
          transcript_segment_id?: string | null
          user_id: string
        }
        Update: {
          category?: string
          confidence?: number | null
          created_at?: string
          id?: string
          normalized_question?: string
          question_text?: string
          session_id?: string
          status?: string
          transcript_segment_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "detected_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "detected_questions_transcript_segment_id_fkey"
            columns: ["transcript_segment_id"]
            isOneToOne: false
            referencedRelation: "transcript_segments"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_code_plans: {
        Row: {
          discount_code_id: string
          plan_id: string
        }
        ComputedFields: never
        Insert: {
          discount_code_id: string
          plan_id: string
        }
        Update: {
          discount_code_id?: string
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_code_plans_discount_code_id_fkey"
            columns: ["discount_code_id"]
            isOneToOne: false
            referencedRelation: "discount_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_code_plans_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_codes: {
        Row: {
          active: boolean
          amount_cents: number | null
          code: string
          created_at: string
          currency: string | null
          discount_type: string
          expires_at: string | null
          id: string
          minimum_amount_cents: number
          per_user_limit: number
          percentage: number | null
          starts_at: string | null
          updated_at: string
          usage_limit: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_cents?: number | null
          code: string
          created_at?: string
          currency?: string | null
          discount_type: string
          expires_at?: string | null
          id?: string
          minimum_amount_cents?: number
          per_user_limit?: number
          percentage?: number | null
          starts_at?: string | null
          updated_at?: string
          usage_limit?: number | null
        }
        Update: {
          active?: boolean
          amount_cents?: number | null
          code?: string
          created_at?: string
          currency?: string | null
          discount_type?: string
          expires_at?: string | null
          id?: string
          minimum_amount_cents?: number
          per_user_limit?: number
          percentage?: number | null
          starts_at?: string | null
          updated_at?: string
          usage_limit?: number | null
        }
        Relationships: []
      }
      discount_redemptions: {
        Row: {
          amount_cents: number
          checkout_session_id: string | null
          created_at: string
          discount_code_id: string
          id: string
          status: string
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          checkout_session_id?: string | null
          created_at?: string
          discount_code_id: string
          id?: string
          status?: string
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          checkout_session_id?: string | null
          created_at?: string
          discount_code_id?: string
          id?: string
          status?: string
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_redemptions_discount_code_id_fkey"
            columns: ["discount_code_id"]
            isOneToOne: false
            referencedRelation: "discount_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_redemptions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      document_chunks: {
        Row: {
          chunk_index: number
          chunk_type: string
          content: string
          created_at: string
          document_id: string
          id: string
          metadata: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chunk_index?: number
          chunk_type?: string
          content: string
          created_at?: string
          document_id: string
          id?: string
          metadata?: NonNullable<Json>
          user_id: string
        }
        Update: {
          chunk_index?: number
          chunk_type?: string
          content?: string
          created_at?: string
          document_id?: string
          id?: string
          metadata?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          error_message: string | null
          extracted_text: string | null
          file_name: string
          file_size: number | null
          id: string
          is_primary: boolean
          metadata: NonNullable<Json>
          mime_type: string | null
          processing_status: string
          storage_path: string | null
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          extracted_text?: string | null
          file_name: string
          file_size?: number | null
          id?: string
          is_primary?: boolean
          metadata?: NonNullable<Json>
          mime_type?: string | null
          processing_status?: string
          storage_path?: string | null
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          extracted_text?: string | null
          file_name?: string
          file_size?: number | null
          id?: string
          is_primary?: boolean
          metadata?: NonNullable<Json>
          mime_type?: string | null
          processing_status?: string
          storage_path?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      generated_answers: {
        Row: {
          answer_length: string
          answer_style: string
          answer_text: string
          created_at: string
          first_token_ms: number | null
          generation_ms: number | null
          id: string
          is_pinned: boolean
          model: string | null
          question_id: string | null
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer_length?: string
          answer_style?: string
          answer_text?: string
          created_at?: string
          first_token_ms?: number | null
          generation_ms?: number | null
          id?: string
          is_pinned?: boolean
          model?: string | null
          question_id?: string | null
          session_id: string
          user_id: string
        }
        Update: {
          answer_length?: string
          answer_style?: string
          answer_text?: string
          created_at?: string
          first_token_ms?: number | null
          generation_ms?: number | null
          id?: string
          is_pinned?: boolean
          model?: string | null
          question_id?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "detected_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_sessions: {
        Row: {
          access_type: string
          answer_language: string
          answer_length: string
          answer_style: string
          company_name: string | null
          created_at: string
          credits_used: number
          duration_seconds: number
          ended_at: string | null
          id: string
          job_description: string | null
          language: string
          meeting_platform: string
          payment_environment: string
          project_id: string | null
          resume_document_id: string | null
          rolling_summary: string | null
          session_type: string
          started_at: string | null
          status: string
          target_role: string | null
          title: string | null
          updated_at: string
          usage_accounted_seconds: number
          usage_last_synced_at: string | null
          usage_started_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_type?: string
          answer_language?: string
          answer_length?: string
          answer_style?: string
          company_name?: string | null
          created_at?: string
          credits_used?: number
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          job_description?: string | null
          language?: string
          meeting_platform?: string
          payment_environment?: string
          project_id?: string | null
          resume_document_id?: string | null
          rolling_summary?: string | null
          session_type?: string
          started_at?: string | null
          status?: string
          target_role?: string | null
          title?: string | null
          updated_at?: string
          usage_accounted_seconds?: number
          usage_last_synced_at?: string | null
          usage_started_at?: string | null
          user_id: string
        }
        Update: {
          access_type?: string
          answer_language?: string
          answer_length?: string
          answer_style?: string
          company_name?: string | null
          created_at?: string
          credits_used?: number
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          job_description?: string | null
          language?: string
          meeting_platform?: string
          payment_environment?: string
          project_id?: string | null
          resume_document_id?: string | null
          rolling_summary?: string | null
          session_type?: string
          started_at?: string | null
          status?: string
          target_role?: string | null
          title?: string | null
          updated_at?: string
          usage_accounted_seconds?: number
          usage_last_synced_at?: string | null
          usage_started_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_sessions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_sessions_resume_document_id_fkey"
            columns: ["resume_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_facts: {
        Row: {
          confidence: number
          created_at: string
          id: string
          label: string
          project_id: string | null
          said_by: string
          session_id: string
          superseded_at: string | null
          user_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          id?: string
          label: string
          project_id?: string | null
          said_by?: string
          session_id: string
          superseded_at?: string | null
          user_id: string
          value: string
        }
        Update: {
          confidence?: number
          created_at?: string
          id?: string
          label?: string
          project_id?: string | null
          said_by?: string
          session_id?: string
          superseded_at?: string | null
          user_id?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_facts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_facts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_preparations: {
        Row: {
          avoid_claims: string | null
          brief: string | null
          budget_notes: string | null
          challenges: string | null
          client_concerns: string | null
          client_website: string | null
          company_name: string | null
          created_at: string
          custom_notes: string | null
          emphasize: string | null
          goals: string | null
          id: string
          important_facts: string | null
          meeting_title: string | null
          meeting_type: string
          previous_communication: string | null
          project_description: string | null
          project_id: string | null
          project_name: string | null
          requirements: string | null
          role_discussed: string | null
          session_id: string
          tech_stack: string | null
          timeline: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avoid_claims?: string | null
          brief?: string | null
          budget_notes?: string | null
          challenges?: string | null
          client_concerns?: string | null
          client_website?: string | null
          company_name?: string | null
          created_at?: string
          custom_notes?: string | null
          emphasize?: string | null
          goals?: string | null
          id?: string
          important_facts?: string | null
          meeting_title?: string | null
          meeting_type?: string
          previous_communication?: string | null
          project_description?: string | null
          project_id?: string | null
          project_name?: string | null
          requirements?: string | null
          role_discussed?: string | null
          session_id: string
          tech_stack?: string | null
          timeline?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avoid_claims?: string | null
          brief?: string | null
          budget_notes?: string | null
          challenges?: string | null
          client_concerns?: string | null
          client_website?: string | null
          company_name?: string | null
          created_at?: string
          custom_notes?: string | null
          emphasize?: string | null
          goals?: string | null
          id?: string
          important_facts?: string | null
          meeting_title?: string | null
          meeting_type?: string
          previous_communication?: string | null
          project_description?: string | null
          project_id?: string | null
          project_name?: string | null
          requirements?: string | null
          role_discussed?: string | null
          session_id?: string
          tech_stack?: string | null
          timeline?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_preparations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_preparations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          answer_language: string
          avatar_url: string | null
          created_at: string
          current_position: string | null
          default_answer_length: string
          default_answer_style: string
          experience_level: string | null
          full_name: string | null
          id: string
          onboarded: boolean
          preferred_language: string
          settings: NonNullable<Json>
          target_role: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer_language?: string
          avatar_url?: string | null
          created_at?: string
          current_position?: string | null
          default_answer_length?: string
          default_answer_style?: string
          experience_level?: string | null
          full_name?: string | null
          id?: string
          onboarded?: boolean
          preferred_language?: string
          settings?: NonNullable<Json>
          target_role?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          answer_language?: string
          avatar_url?: string | null
          created_at?: string
          current_position?: string | null
          default_answer_length?: string
          default_answer_style?: string
          experience_level?: string | null
          full_name?: string | null
          id?: string
          onboarded?: boolean
          preferred_language?: string
          settings?: NonNullable<Json>
          target_role?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          client_name: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          shared_notes: string | null
          updated_at: string
          user_id: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          client_name?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          shared_notes?: string | null
          updated_at?: string
          user_id: string
          website_url?: string | null
        }
        Update: {
          client_name?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          shared_notes?: string | null
          updated_at?: string
          user_id?: string
          website_url?: string | null
        }
        Relationships: []
      }
      session_notes: {
        Row: {
          action_items: string | null
          created_at: string
          follow_up_topics: string | null
          id: string
          improvement_areas: string | null
          key_topics: string | null
          questions_summary: string | null
          session_id: string
          strengths: string | null
          summary: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_items?: string | null
          created_at?: string
          follow_up_topics?: string | null
          id?: string
          improvement_areas?: string | null
          key_topics?: string | null
          questions_summary?: string | null
          session_id: string
          strengths?: string | null
          summary?: string | null
          user_id: string
        }
        Update: {
          action_items?: string | null
          created_at?: string
          follow_up_topics?: string | null
          id?: string
          improvement_areas?: string | null
          key_topics?: string | null
          questions_summary?: string | null
          session_id?: string
          strengths?: string | null
          summary?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_customers: {
        Row: {
          created_at: string
          environment: string
          id: string
          stripe_customer_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment?: string
          id?: string
          stripe_customer_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          stripe_customer_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          environment: string
          event_id: string
          event_type: string
          metadata: NonNullable<Json>
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          environment?: string
          event_id: string
          event_type: string
          metadata?: NonNullable<Json>
          processed_at?: string
        }
        Update: {
          environment?: string
          event_id?: string
          event_type?: string
          metadata?: NonNullable<Json>
          processed_at?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          display_order: number
          features: NonNullable<Json>
          id: string
          interval_count: number
          interval_unit: string
          is_recommended: boolean
          name: string
          price_cents: number
          session_duration_limit_seconds: number | null
          session_limit: number | null
          status: string
          stripe_price_id: string | null
          stripe_product_id: string | null
          updated_at: string
          usage_limit_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          features?: NonNullable<Json>
          id?: string
          interval_count?: number
          interval_unit: string
          is_recommended?: boolean
          name: string
          price_cents: number
          session_duration_limit_seconds?: number | null
          session_limit?: number | null
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
          usage_limit_seconds?: number | null
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          features?: NonNullable<Json>
          id?: string
          interval_count?: number
          interval_unit?: string
          is_recommended?: boolean
          name?: string
          price_cents?: number
          session_duration_limit_seconds?: number | null
          session_limit?: number | null
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
          usage_limit_seconds?: number | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          cancelled_at: string | null
          created_at: string
          currency: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          interval_count: number
          interval_unit: string
          plan_id: string | null
          price_cents: number
          price_id: string | null
          product_id: string | null
          reconciled_at_ms: number
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          currency?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          interval_count?: number
          interval_unit?: string
          plan_id?: string | null
          price_cents?: number
          price_id?: string | null
          product_id?: string | null
          reconciled_at_ms?: number
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          currency?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          interval_count?: number
          interval_unit?: string
          plan_id?: string | null
          price_cents?: number
          price_id?: string | null
          product_id?: string | null
          reconciled_at_ms?: number
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      transcript_segments: {
        Row: {
          confidence: number | null
          created_at: string
          ended_at_ms: number | null
          id: string
          is_final: boolean
          sequence_number: number
          session_id: string
          source: string
          speaker: string
          started_at_ms: number | null
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          ended_at_ms?: number | null
          id?: string
          is_final?: boolean
          sequence_number?: number
          session_id: string
          source?: string
          speaker?: string
          started_at_ms?: number | null
          text: string
          user_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          ended_at_ms?: number | null
          id?: string
          is_final?: boolean
          sequence_number?: number
          session_id?: string
          source?: string
          speaker?: string
          started_at_ms?: number | null
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transcript_segments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          quantity: number
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          quantity?: number
          session_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          quantity?: number
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_credits: {
        Row: {
          available_seconds: number
          id: string
          plan: string
          subscription_status: string
          updated_at: string
          used_seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_seconds?: number
          id?: string
          plan?: string
          subscription_status?: string
          updated_at?: string
          used_seconds?: number
          user_id: string
        }
        Update: {
          available_seconds?: number
          id?: string
          plan?: string
          subscription_status?: string
          updated_at?: string
          used_seconds?: number
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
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
      apply_verified_payment_event: {
        Args: {
          p_discount?: Json
          p_environment: string
          p_event_id: string
          p_event_type: string
          p_invoice?: Json
          p_snapshot_ms: number
          p_subscription?: Json
        }
        Returns: Json
      }
      begin_session_usage: { Args: { p_session_id: string }; Returns: Json }
      check_session_entitlement: {
        Args: { p_session_id: string; p_user_id?: string }
        Returns: Json
      }
      current_billable_subscription: {
        Args: { p_environment: string; p_user_id: string }
        Returns: {
          cancel_at_period_end: boolean
          cancelled_at: string | null
          created_at: string
          currency: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          interval_count: number
          interval_unit: string
          plan_id: string | null
          price_cents: number
          price_id: string | null
          product_id: string | null
          reconciled_at_ms: number
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      grant_verified_ad_reward: {
        Args: {
          p_extension_seconds: number
          p_provider: string
          p_provider_event_id: string
          p_session_id: string
          p_user_id: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      record_ad_intent: {
        Args: { p_event_type: string; p_provider: string; p_session_id: string }
        Returns: string
      }
      sync_session_usage: {
        Args: { p_end?: boolean; p_session_id: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    },
  },
} as const
