export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      ai_spend_reservations: {
        Row: {
          charged_micro_usd: number | null;
          created_at: string;
          currency: string;
          expires_at: string;
          id: string;
          operation: string;
          rate_card_version: string;
          reserved_micro_usd: number;
          settled_at: string | null;
          settlement_token: string;
          spend_day: string;
          user_id: string;
        };
        Insert: {
          charged_micro_usd?: number | null;
          created_at?: string;
          currency?: string;
          expires_at: string;
          id?: string;
          operation: string;
          rate_card_version: string;
          reserved_micro_usd: number;
          settled_at?: string | null;
          settlement_token?: string;
          spend_day: string;
          user_id: string;
        };
        Update: {
          charged_micro_usd?: number | null;
          created_at?: string;
          currency?: string;
          expires_at?: string;
          id?: string;
          operation?: string;
          rate_card_version?: string;
          reserved_micro_usd?: number;
          settled_at?: string | null;
          settlement_token?: string;
          spend_day?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_spend_reservations_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      completion_activities: {
        Row: {
          actual_measurement: Json | null;
          completion_id: string;
          created_at: string;
          id: string;
          instructions: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id: string | null;
          planned_position: number | null;
          position: number;
          sport: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          actual_measurement?: Json | null;
          completion_id: string;
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id?: string | null;
          planned_position?: number | null;
          position: number;
          sport: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          actual_measurement?: Json | null;
          completion_id?: string;
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode?: string;
          name?: string;
          personal_activity_id?: string | null;
          planned_position?: number | null;
          position?: number;
          sport?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "completion_activities_completion_fkey";
            columns: ["completion_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "completions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "completion_activities_personal_fkey";
            columns: ["personal_activity_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personal_activities";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      completion_saves: {
        Row: {
          completion_id: string;
          created_at: string;
          result: string;
          revision: number;
          save_id: string;
          user_id: string;
        };
        Insert: {
          completion_id: string;
          created_at?: string;
          result: string;
          revision: number;
          save_id: string;
          user_id: string;
        };
        Update: {
          completion_id?: string;
          created_at?: string;
          result?: string;
          revision?: number;
          save_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "completion_saves_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      completions: {
        Row: {
          actual_local_date: string;
          actual_started_at: string | null;
          created_at: string;
          duration_minutes: number | null;
          id: string;
          note: string | null;
          perceived_effort: number | null;
          plan_session_id: string | null;
          planned_snapshot: Json | null;
          replaced_by_completion_id: string | null;
          replacement_description: string | null;
          revision: number;
          sport: string | null;
          status: string;
          timezone_name: string;
          title: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          actual_local_date: string;
          actual_started_at?: string | null;
          created_at?: string;
          duration_minutes?: number | null;
          id?: string;
          note?: string | null;
          perceived_effort?: number | null;
          plan_session_id?: string | null;
          planned_snapshot?: Json | null;
          replaced_by_completion_id?: string | null;
          replacement_description?: string | null;
          revision?: number;
          sport?: string | null;
          status: string;
          timezone_name: string;
          title?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          actual_local_date?: string;
          actual_started_at?: string | null;
          created_at?: string;
          duration_minutes?: number | null;
          id?: string;
          note?: string | null;
          perceived_effort?: number | null;
          plan_session_id?: string | null;
          planned_snapshot?: Json | null;
          replaced_by_completion_id?: string | null;
          replacement_description?: string | null;
          revision?: number;
          sport?: string | null;
          status?: string;
          timezone_name?: string;
          title?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "completions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "completions_plan_fkey";
            columns: ["plan_session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "completions_replaced_by_fkey";
            columns: ["replaced_by_completion_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "completions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      consent_decisions: {
        Row: {
          decided_at: string;
          decision: string;
          id: number;
          kind: string;
          user_id: string;
          version: string;
        };
        Insert: {
          decided_at?: string;
          decision: string;
          id?: never;
          kind: string;
          user_id?: string;
          version: string;
        };
        Update: {
          decided_at?: string;
          decision?: string;
          id?: never;
          kind?: string;
          user_id?: string;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consent_decisions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      goal_collections: {
        Row: {
          revision: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          revision?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_collections_owner_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      goal_lifecycle_events: {
        Row: {
          collection_revision: number;
          created_at: string;
          from_status: string;
          goal_id: string;
          id: string;
          to_status: string;
          user_id: string;
        };
        Insert: {
          collection_revision: number;
          created_at?: string;
          from_status: string;
          goal_id: string;
          id?: string;
          to_status: string;
          user_id: string;
        };
        Update: {
          collection_revision?: number;
          created_at?: string;
          from_status?: string;
          goal_id?: string;
          id?: string;
          to_status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_lifecycle_events_goal_fkey";
            columns: ["goal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "goal_lifecycle_events_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      goal_suggestions: {
        Row: {
          created_at: string;
          decided_at: string | null;
          desired_outcome: string;
          goal_id: string | null;
          id: string;
          source_reference: string;
          sports: string[];
          status: string;
          target_date: string | null;
          title: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          desired_outcome: string;
          goal_id?: string | null;
          id?: string;
          source_reference: string;
          sports: string[];
          status?: string;
          target_date?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          desired_outcome?: string;
          goal_id?: string | null;
          id?: string;
          source_reference?: string;
          sports?: string[];
          status?: string;
          target_date?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_suggestions_goal_fkey";
            columns: ["goal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "goal_suggestions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      goals: {
        Row: {
          achieved_at: string | null;
          active_rank: number | null;
          created_at: string;
          desired_outcome: string;
          id: string;
          last_active_rank: number | null;
          priority_tier: string;
          sports: string[];
          status: string;
          target_date: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          achieved_at?: string | null;
          active_rank?: number | null;
          created_at?: string;
          desired_outcome: string;
          id?: string;
          last_active_rank?: number | null;
          priority_tier: string;
          sports?: string[];
          status?: string;
          target_date?: string | null;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          achieved_at?: string | null;
          active_rank?: number | null;
          created_at?: string;
          desired_outcome?: string;
          id?: string;
          last_active_rank?: number | null;
          priority_tier?: string;
          sports?: string[];
          status?: string;
          target_date?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      live_workouts: {
        Row: {
          id: string;
          paused_at: string | null;
          paused_seconds: number;
          plan_session_id: string | null;
          revision: number;
          sport: string;
          started_at: string;
          state: Json;
          title: string;
          user_id: string;
        };
        Insert: {
          id?: string;
          paused_at?: string | null;
          paused_seconds?: number;
          plan_session_id?: string | null;
          revision?: number;
          sport: string;
          started_at?: string;
          state?: Json;
          title: string;
          user_id?: string;
        };
        Update: {
          id?: string;
          paused_at?: string | null;
          paused_seconds?: number;
          plan_session_id?: string | null;
          revision?: number;
          sport?: string;
          started_at?: string;
          state?: Json;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "live_workouts_owner_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "live_workouts_session_fkey";
            columns: ["plan_session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      memory_collections: {
        Row: {
          revision: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          revision?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memory_collections_owner_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      memory_deletion_events: {
        Row: {
          collection_revision: number;
          created_at: string;
          id: string;
          item_id: string;
          memory_type: string;
          purged_revision_count: number;
          user_id: string;
        };
        Insert: {
          collection_revision: number;
          created_at?: string;
          id?: string;
          item_id: string;
          memory_type: string;
          purged_revision_count: number;
          user_id: string;
        };
        Update: {
          collection_revision?: number;
          created_at?: string;
          id?: string;
          item_id?: string;
          memory_type?: string;
          purged_revision_count?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memory_deletion_events_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      memory_items: {
        Row: {
          confidence: number | null;
          created_at: string;
          current_revision_id: string;
          expires_on: string | null;
          id: string;
          intake_field_key: string | null;
          memory_type: string;
          provenance: string;
          source_reference: string | null;
          status: string;
          status_changed_at: string;
          updated_at: string;
          user_confirmed_at: string | null;
          user_id: string;
        };
        Insert: {
          confidence?: number | null;
          created_at?: string;
          current_revision_id: string;
          expires_on?: string | null;
          id?: string;
          intake_field_key?: string | null;
          memory_type: string;
          provenance: string;
          source_reference?: string | null;
          status: string;
          status_changed_at?: string;
          updated_at?: string;
          user_confirmed_at?: string | null;
          user_id: string;
        };
        Update: {
          confidence?: number | null;
          created_at?: string;
          current_revision_id?: string;
          expires_on?: string | null;
          id?: string;
          intake_field_key?: string | null;
          memory_type?: string;
          provenance?: string;
          source_reference?: string | null;
          status?: string;
          status_changed_at?: string;
          updated_at?: string;
          user_confirmed_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memory_items_current_revision_fkey";
            columns: ["current_revision_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "memory_revisions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "memory_items_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      memory_revisions: {
        Row: {
          author_class: string;
          change_kind: string;
          content: string;
          created_at: string;
          id: string;
          item_id: string;
          previous_revision_id: string | null;
          provenance: string;
          revision_number: number;
          status_after: string;
          user_id: string;
        };
        Insert: {
          author_class: string;
          change_kind: string;
          content: string;
          created_at?: string;
          id?: string;
          item_id: string;
          previous_revision_id?: string | null;
          provenance: string;
          revision_number: number;
          status_after: string;
          user_id: string;
        };
        Update: {
          author_class?: string;
          change_kind?: string;
          content?: string;
          created_at?: string;
          id?: string;
          item_id?: string;
          previous_revision_id?: string | null;
          provenance?: string;
          revision_number?: number;
          status_after?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memory_revisions_item_fkey";
            columns: ["item_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "memory_items";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "memory_revisions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "memory_revisions_previous_fkey";
            columns: ["previous_revision_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "memory_revisions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      personal_activities: {
        Row: {
          archived_at: string | null;
          created_at: string;
          default_measurement: Json | null;
          description: string | null;
          id: string;
          measurement_mode: string;
          name: string;
          sport: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          default_measurement?: Json | null;
          description?: string | null;
          id?: string;
          measurement_mode: string;
          name: string;
          sport: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          default_measurement?: Json | null;
          description?: string | null;
          id?: string;
          measurement_mode?: string;
          name?: string;
          sport?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "personal_activities_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      plan_generation_replaceable_sessions: {
        Row: {
          handle: string;
          request_id: string;
          session_id: string;
          user_id: string;
        };
        Insert: {
          handle: string;
          request_id: string;
          session_id: string;
          user_id: string;
        };
        Update: {
          handle?: string;
          request_id?: string;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_generation_replaceable_sessions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_generation_replaceable_sessions_request_fkey";
            columns: ["request_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_generation_requests";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      plan_generation_requests: {
        Row: {
          completion_token: string;
          created_at: string;
          day_count: number;
          expected_plan_revision: number;
          failure_code: string | null;
          id: string;
          idempotency_key: string;
          planning_note_hash: string | null;
          previous_proposal_id: string | null;
          proposal_id: string | null;
          regeneration_feedback_hash: string | null;
          regeneration_number: number;
          request_fingerprint: string;
          requested_end_date: string;
          requested_start_date: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          completion_token?: string;
          created_at?: string;
          day_count: number;
          expected_plan_revision: number;
          failure_code?: string | null;
          id?: string;
          idempotency_key: string;
          planning_note_hash?: string | null;
          previous_proposal_id?: string | null;
          proposal_id?: string | null;
          regeneration_feedback_hash?: string | null;
          regeneration_number?: number;
          request_fingerprint: string;
          requested_end_date: string;
          requested_start_date: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          completion_token?: string;
          created_at?: string;
          day_count?: number;
          expected_plan_revision?: number;
          failure_code?: string | null;
          id?: string;
          idempotency_key?: string;
          planning_note_hash?: string | null;
          previous_proposal_id?: string | null;
          proposal_id?: string | null;
          regeneration_feedback_hash?: string | null;
          regeneration_number?: number;
          request_fingerprint?: string;
          requested_end_date?: string;
          requested_start_date?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_generation_requests_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_generation_requests_previous_fkey";
            columns: ["previous_proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      plan_proposal_cancellations: {
        Row: {
          cancelled_at: string;
          proposal_id: string;
          replaced_by_session_id: string | null;
          session_id: string;
          user_id: string;
        };
        Insert: {
          cancelled_at: string;
          proposal_id: string;
          replaced_by_session_id?: string | null;
          session_id: string;
          user_id: string;
        };
        Update: {
          cancelled_at?: string;
          proposal_id?: string;
          replaced_by_session_id?: string | null;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_proposal_cancellations_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_proposal_cancellations_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_proposals";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "plan_proposal_cancellations_replacement_fkey";
            columns: ["replaced_by_session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "plan_proposal_cancellations_session_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      plan_proposal_decisions: {
        Row: {
          applied_count: number;
          change_set_id: string | null;
          decided_at: string;
          decision: string;
          plan_revision: number | null;
          proposal_id: string;
          user_id: string;
        };
        Insert: {
          applied_count?: number;
          change_set_id?: string | null;
          decided_at?: string;
          decision: string;
          plan_revision?: number | null;
          proposal_id: string;
          user_id: string;
        };
        Update: {
          applied_count?: number;
          change_set_id?: string | null;
          decided_at?: string;
          decision?: string;
          plan_revision?: number | null;
          proposal_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_proposal_decisions_change_set_fkey";
            columns: ["change_set_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_change_sets";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "plan_proposal_decisions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_proposal_decisions_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: true;
            referencedRelation: "plan_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      plan_proposal_item_decisions: {
        Row: {
          decided_at: string;
          decision: string;
          ordinal: number;
          proposal_id: string;
          user_id: string;
        };
        Insert: {
          decided_at?: string;
          decision: string;
          ordinal: number;
          proposal_id: string;
          user_id: string;
        };
        Update: {
          decided_at?: string;
          decision?: string;
          ordinal?: number;
          proposal_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_proposal_item_decisions_item_fkey";
            columns: ["proposal_id", "ordinal"];
            isOneToOne: true;
            referencedRelation: "plan_proposal_items";
            referencedColumns: ["proposal_id", "ordinal"];
          },
          {
            foreignKeyName: "plan_proposal_item_decisions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_proposal_item_decisions_owner_item_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      plan_proposal_items: {
        Row: {
          content_index: number | null;
          expected_duration_minutes: number | null;
          intent: string | null;
          kind: string;
          local_date: string;
          ordinal: number;
          proposal_id: string;
          rationale: string | null;
          replaces_session_id: string | null;
          session_id: string | null;
          sport: string | null;
          title: string | null;
          user_id: string;
        };
        Insert: {
          content_index?: number | null;
          expected_duration_minutes?: number | null;
          intent?: string | null;
          kind: string;
          local_date: string;
          ordinal: number;
          proposal_id: string;
          rationale?: string | null;
          replaces_session_id?: string | null;
          session_id?: string | null;
          sport?: string | null;
          title?: string | null;
          user_id: string;
        };
        Update: {
          content_index?: number | null;
          expected_duration_minutes?: number | null;
          intent?: string | null;
          kind?: string;
          local_date?: string;
          ordinal?: number;
          proposal_id?: string;
          rationale?: string | null;
          replaces_session_id?: string | null;
          session_id?: string | null;
          sport?: string | null;
          title?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_proposal_items_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_proposal_items_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      plan_proposal_sources: {
        Row: {
          ordinal: number;
          proposal_id: string;
          record_id: string;
          revision_id: string | null;
          revision_number: number | null;
          source_kind: string;
          user_id: string;
        };
        Insert: {
          ordinal: number;
          proposal_id: string;
          record_id: string;
          revision_id?: string | null;
          revision_number?: number | null;
          source_kind: string;
          user_id: string;
        };
        Update: {
          ordinal?: number;
          proposal_id?: string;
          record_id?: string;
          revision_id?: string | null;
          revision_number?: number | null;
          source_kind?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_proposal_sources_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_proposal_sources_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      plan_proposals: {
        Row: {
          content: Json;
          created_at: string;
          generation_request_id: string;
          id: string;
          model_code: string;
          origin: string;
          planning_note: string | null;
          prompt_version: string;
          provider_code: string;
          rate_card_version: string;
          regeneration_feedback: string | null;
          schema_version: string;
          source_proposal_id: string | null;
          spend_reservation_id: string | null;
          user_id: string;
        };
        Insert: {
          content: Json;
          created_at?: string;
          generation_request_id: string;
          id?: string;
          model_code: string;
          origin: string;
          planning_note?: string | null;
          prompt_version: string;
          provider_code: string;
          rate_card_version: string;
          regeneration_feedback?: string | null;
          schema_version: string;
          source_proposal_id?: string | null;
          spend_reservation_id?: string | null;
          user_id: string;
        };
        Update: {
          content?: Json;
          created_at?: string;
          generation_request_id?: string;
          id?: string;
          model_code?: string;
          origin?: string;
          planning_note?: string | null;
          prompt_version?: string;
          provider_code?: string;
          rate_card_version?: string;
          regeneration_feedback?: string | null;
          schema_version?: string;
          source_proposal_id?: string | null;
          spend_reservation_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_proposals_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "plan_proposals_request_fkey";
            columns: ["generation_request_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_generation_requests";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "plan_proposals_source_fkey";
            columns: ["source_proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "plan_proposals";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "plan_proposals_spend_fkey";
            columns: ["spend_reservation_id"];
            isOneToOne: false;
            referencedRelation: "ai_spend_reservations";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          availability_note: string | null;
          birth_date: string | null;
          coach_push_level: string;
          created_at: string;
          display_name: string | null;
          gender: string | null;
          height_cm: number | null;
          home_equipment: string[];
          sessions_per_week: number | null;
          setup_finished_at: string | null;
          setup_skipped_at: string | null;
          setup_step: number | null;
          timezone_name: string | null;
          training_places: string[];
          unavailable_days: string[];
          units_system: string | null;
          user_id: string;
        };
        Insert: {
          availability_note?: string | null;
          birth_date?: string | null;
          coach_push_level?: string;
          created_at?: string;
          display_name?: string | null;
          gender?: string | null;
          height_cm?: number | null;
          home_equipment?: string[];
          sessions_per_week?: number | null;
          setup_finished_at?: string | null;
          setup_skipped_at?: string | null;
          setup_step?: number | null;
          timezone_name?: string | null;
          training_places?: string[];
          unavailable_days?: string[];
          units_system?: string | null;
          user_id: string;
        };
        Update: {
          availability_note?: string | null;
          birth_date?: string | null;
          coach_push_level?: string;
          created_at?: string;
          display_name?: string | null;
          gender?: string | null;
          height_cm?: number | null;
          home_equipment?: string[];
          sessions_per_week?: number | null;
          setup_finished_at?: string | null;
          setup_skipped_at?: string | null;
          setup_step?: number | null;
          timezone_name?: string | null;
          training_places?: string[];
          unavailable_days?: string[];
          units_system?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      roadmap_generation_requests: {
        Row: {
          changes_roadmap: boolean;
          completion_token: string;
          created_at: string;
          expected_head_revision: number;
          failure_code: string | null;
          id: string;
          idempotency_key: string;
          planning_note_hash: string | null;
          previous_proposal_id: string | null;
          proposal_id: string | null;
          regeneration_feedback_hash: string | null;
          regeneration_number: number;
          request_fingerprint: string;
          requested_end_date: string;
          requested_start_date: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          changes_roadmap?: boolean;
          completion_token?: string;
          created_at?: string;
          expected_head_revision: number;
          failure_code?: string | null;
          id?: string;
          idempotency_key: string;
          planning_note_hash?: string | null;
          previous_proposal_id?: string | null;
          proposal_id?: string | null;
          regeneration_feedback_hash?: string | null;
          regeneration_number?: number;
          request_fingerprint: string;
          requested_end_date: string;
          requested_start_date: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          changes_roadmap?: boolean;
          completion_token?: string;
          created_at?: string;
          expected_head_revision?: number;
          failure_code?: string | null;
          id?: string;
          idempotency_key?: string;
          planning_note_hash?: string | null;
          previous_proposal_id?: string | null;
          proposal_id?: string | null;
          regeneration_feedback_hash?: string | null;
          regeneration_number?: number;
          request_fingerprint?: string;
          requested_end_date?: string;
          requested_start_date?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_generation_requests_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      roadmap_heads: {
        Row: {
          current_version_id: string | null;
          revision: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          current_version_id?: string | null;
          revision?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          current_version_id?: string | null;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_heads_current_fkey";
            columns: ["current_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_versions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "roadmap_heads_owner_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      roadmap_milestone_marks: {
        Row: {
          created_at: string;
          milestone_index: number;
          phase_index: number;
          reached_on: string;
          user_id: string;
          version_id: string;
        };
        Insert: {
          created_at?: string;
          milestone_index: number;
          phase_index: number;
          reached_on: string;
          user_id: string;
          version_id: string;
        };
        Update: {
          created_at?: string;
          milestone_index?: number;
          phase_index?: number;
          reached_on?: string;
          user_id?: string;
          version_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_milestone_marks_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "roadmap_milestone_marks_version_fkey";
            columns: ["version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_versions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      roadmap_proposal_decisions: {
        Row: {
          accepted_version_id: string | null;
          decided_at: string;
          decision: string;
          proposal_id: string;
          user_id: string;
        };
        Insert: {
          accepted_version_id?: string | null;
          decided_at?: string;
          decision: string;
          proposal_id: string;
          user_id: string;
        };
        Update: {
          accepted_version_id?: string | null;
          decided_at?: string;
          decision?: string;
          proposal_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_proposal_decisions_accepted_fkey";
            columns: ["accepted_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_versions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "roadmap_proposal_decisions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "roadmap_proposal_decisions_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: true;
            referencedRelation: "roadmap_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      roadmap_proposal_sources: {
        Row: {
          ordinal: number;
          proposal_id: string;
          record_id: string;
          revision_id: string | null;
          revision_number: number | null;
          source_kind: string;
          user_id: string;
        };
        Insert: {
          ordinal: number;
          proposal_id: string;
          record_id: string;
          revision_id?: string | null;
          revision_number?: number | null;
          source_kind: string;
          user_id: string;
        };
        Update: {
          ordinal?: number;
          proposal_id?: string;
          record_id?: string;
          revision_id?: string | null;
          revision_number?: number | null;
          source_kind?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_proposal_sources_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "roadmap_proposal_sources_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      roadmap_proposals: {
        Row: {
          content: Json;
          created_at: string;
          generation_request_id: string | null;
          id: string;
          model_code: string | null;
          origin: string;
          planning_note: string | null;
          prompt_version: string | null;
          provider_code: string | null;
          rate_card_version: string | null;
          regeneration_feedback: string | null;
          schema_version: string;
          source_proposal_id: string | null;
          spend_reservation_id: string | null;
          user_id: string;
        };
        Insert: {
          content: Json;
          created_at?: string;
          generation_request_id?: string | null;
          id?: string;
          model_code?: string | null;
          origin: string;
          planning_note?: string | null;
          prompt_version?: string | null;
          provider_code?: string | null;
          rate_card_version?: string | null;
          regeneration_feedback?: string | null;
          schema_version: string;
          source_proposal_id?: string | null;
          spend_reservation_id?: string | null;
          user_id: string;
        };
        Update: {
          content?: Json;
          created_at?: string;
          generation_request_id?: string | null;
          id?: string;
          model_code?: string | null;
          origin?: string;
          planning_note?: string | null;
          prompt_version?: string | null;
          provider_code?: string | null;
          rate_card_version?: string | null;
          regeneration_feedback?: string | null;
          schema_version?: string;
          source_proposal_id?: string | null;
          spend_reservation_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_proposals_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "roadmap_proposals_request_fkey";
            columns: ["generation_request_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_generation_requests";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "roadmap_proposals_source_fkey";
            columns: ["source_proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_proposals";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "roadmap_proposals_spend_fkey";
            columns: ["spend_reservation_id"];
            isOneToOne: false;
            referencedRelation: "ai_spend_reservations";
            referencedColumns: ["id"];
          },
        ];
      };
      roadmap_review_marks: {
        Row: {
          phase_index: number;
          reviewed_on: string;
          updated_at: string;
          user_id: string;
          version_id: string;
        };
        Insert: {
          phase_index: number;
          reviewed_on: string;
          updated_at?: string;
          user_id: string;
          version_id: string;
        };
        Update: {
          phase_index?: number;
          reviewed_on?: string;
          updated_at?: string;
          user_id?: string;
          version_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_review_marks_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "roadmap_review_marks_version_fkey";
            columns: ["version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_versions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      roadmap_versions: {
        Row: {
          accepted_at: string;
          content: Json;
          id: string;
          previous_version_id: string | null;
          source_proposal_id: string;
          user_id: string;
          version_number: number;
        };
        Insert: {
          accepted_at?: string;
          content: Json;
          id?: string;
          previous_version_id?: string | null;
          source_proposal_id: string;
          user_id: string;
          version_number: number;
        };
        Update: {
          accepted_at?: string;
          content?: Json;
          id?: string;
          previous_version_id?: string | null;
          source_proposal_id?: string;
          user_id?: string;
          version_number?: number;
        };
        Relationships: [
          {
            foreignKeyName: "roadmap_versions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "roadmap_versions_previous_fkey";
            columns: ["previous_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_versions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "roadmap_versions_proposal_fkey";
            columns: ["source_proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "roadmap_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      rolling_plan_activities: {
        Row: {
          created_at: string;
          id: string;
          instructions: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id: string | null;
          plan_id: string;
          position: number;
          rationale: string | null;
          session_id: string;
          sport: string;
          target: Json | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id?: string | null;
          plan_id: string;
          position: number;
          rationale?: string | null;
          session_id: string;
          sport: string;
          target?: Json | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode?: string;
          name?: string;
          personal_activity_id?: string | null;
          plan_id?: string;
          position?: number;
          rationale?: string | null;
          session_id?: string;
          sport?: string;
          target?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_activities_personal_fkey";
            columns: ["personal_activity_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personal_activities";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "rolling_plan_activities_session_fkey";
            columns: ["session_id", "user_id", "plan_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id", "plan_id"];
          },
        ];
      };
      rolling_plan_change_entries: {
        Row: {
          after_state: Json;
          before_state: Json | null;
          change_kind: string;
          change_set_id: string;
          created_at: string;
          id: string;
          local_date: string | null;
          ordinal: number;
          plan_id: string;
          series_id: string | null;
          session_id: string | null;
          user_id: string;
        };
        Insert: {
          after_state: Json;
          before_state?: Json | null;
          change_kind: string;
          change_set_id: string;
          created_at?: string;
          id?: string;
          local_date?: string | null;
          ordinal: number;
          plan_id: string;
          series_id?: string | null;
          session_id?: string | null;
          user_id: string;
        };
        Update: {
          after_state?: Json;
          before_state?: Json | null;
          change_kind?: string;
          change_set_id?: string;
          created_at?: string;
          id?: string;
          local_date?: string | null;
          ordinal?: number;
          plan_id?: string;
          series_id?: string | null;
          session_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_change_entries_change_set_fkey";
            columns: ["change_set_id", "user_id", "plan_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_change_sets";
            referencedColumns: ["id", "user_id", "plan_id"];
          },
          {
            foreignKeyName: "rolling_plan_change_entries_series_fkey";
            columns: ["series_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_series";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "rolling_plan_change_entries_session_fkey";
            columns: ["session_id", "user_id", "plan_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id", "plan_id"];
          },
        ];
      };
      rolling_plan_change_sets: {
        Row: {
          created_at: string;
          id: string;
          idempotency_key: string;
          plan_id: string;
          plan_revision: number;
          provenance: string;
          request_fingerprint: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          idempotency_key: string;
          plan_id: string;
          plan_revision: number;
          provenance: string;
          request_fingerprint: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          idempotency_key?: string;
          plan_id?: string;
          plan_revision?: number;
          provenance?: string;
          request_fingerprint?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_change_sets_plan_fkey";
            columns: ["plan_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plans";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      rolling_plan_recovery_days: {
        Row: {
          created_at: string;
          id: string;
          local_date: string;
          plan_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          local_date: string;
          plan_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          local_date?: string;
          plan_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_recovery_days_plan_fkey";
            columns: ["plan_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plans";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      rolling_plan_series: {
        Row: {
          coach_note: string | null;
          created_at: string;
          end_date: string | null;
          expected_duration_minutes: number | null;
          frequency: string;
          id: string;
          intent: string | null;
          interval_count: number;
          note: string | null;
          plan_id: string;
          predecessor_series_id: string | null;
          skipped_occurrence_dates: string[];
          sport: string;
          start_date: string;
          start_time: string | null;
          title: string;
          updated_at: string;
          user_id: string;
          weekdays: number[] | null;
        };
        Insert: {
          coach_note?: string | null;
          created_at?: string;
          end_date?: string | null;
          expected_duration_minutes?: number | null;
          frequency: string;
          id: string;
          intent?: string | null;
          interval_count: number;
          note?: string | null;
          plan_id: string;
          predecessor_series_id?: string | null;
          skipped_occurrence_dates?: string[];
          sport: string;
          start_date: string;
          start_time?: string | null;
          title: string;
          updated_at?: string;
          user_id: string;
          weekdays?: number[] | null;
        };
        Update: {
          coach_note?: string | null;
          created_at?: string;
          end_date?: string | null;
          expected_duration_minutes?: number | null;
          frequency?: string;
          id?: string;
          intent?: string | null;
          interval_count?: number;
          note?: string | null;
          plan_id?: string;
          predecessor_series_id?: string | null;
          skipped_occurrence_dates?: string[];
          sport?: string;
          start_date?: string;
          start_time?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
          weekdays?: number[] | null;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_series_plan_fkey";
            columns: ["plan_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plans";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "rolling_plan_series_predecessor_fkey";
            columns: ["predecessor_series_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_series";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      rolling_plan_series_activities: {
        Row: {
          created_at: string;
          id: string;
          instructions: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id: string | null;
          position: number;
          rationale: string | null;
          series_id: string;
          sport: string;
          target: Json | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id?: string | null;
          position: number;
          rationale?: string | null;
          series_id: string;
          sport: string;
          target?: Json | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode?: string;
          name?: string;
          personal_activity_id?: string | null;
          position?: number;
          rationale?: string | null;
          series_id?: string;
          sport?: string;
          target?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_series_activities_personal_fkey";
            columns: ["personal_activity_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personal_activities";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "rolling_plan_series_activities_series_fkey";
            columns: ["series_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_series";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      rolling_plan_session_cancellations: {
        Row: {
          created_at: string;
          reason: string;
          session_id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          reason: string;
          session_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          reason?: string;
          session_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_session_cancellations_session_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      rolling_plan_sessions: {
        Row: {
          active_position: number | null;
          cancelled_at: string | null;
          coach_note: string | null;
          created_at: string;
          expected_duration_minutes: number | null;
          has_diverged: boolean;
          id: string;
          intent: string | null;
          local_date: string;
          note: string | null;
          occurrence_date: string | null;
          plan_id: string;
          position: number;
          series_id: string | null;
          sport: string;
          start_time: string | null;
          status: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          active_position?: number | null;
          cancelled_at?: string | null;
          coach_note?: string | null;
          created_at?: string;
          expected_duration_minutes?: number | null;
          has_diverged?: boolean;
          id: string;
          intent?: string | null;
          local_date: string;
          note?: string | null;
          occurrence_date?: string | null;
          plan_id: string;
          position: number;
          series_id?: string | null;
          sport: string;
          start_time?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active_position?: number | null;
          cancelled_at?: string | null;
          coach_note?: string | null;
          created_at?: string;
          expected_duration_minutes?: number | null;
          has_diverged?: boolean;
          id?: string;
          intent?: string | null;
          local_date?: string;
          note?: string | null;
          occurrence_date?: string | null;
          plan_id?: string;
          position?: number;
          series_id?: string | null;
          sport?: string;
          start_time?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plan_sessions_plan_fkey";
            columns: ["plan_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plans";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "rolling_plan_sessions_series_fkey";
            columns: ["series_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_series";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      rolling_plans: {
        Row: {
          created_at: string;
          id: string;
          revision: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          revision?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rolling_plans_owner_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      saved_session_activities: {
        Row: {
          created_at: string;
          id: string;
          instructions: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id: string | null;
          position: number;
          saved_session_id: string;
          sport: string;
          target: Json | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode: string;
          name: string;
          personal_activity_id?: string | null;
          position: number;
          saved_session_id: string;
          sport: string;
          target?: Json | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          instructions?: string | null;
          measurement_mode?: string;
          name?: string;
          personal_activity_id?: string | null;
          position?: number;
          saved_session_id?: string;
          sport?: string;
          target?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_session_activities_personal_fkey";
            columns: ["personal_activity_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personal_activities";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "saved_session_activities_session_fkey";
            columns: ["saved_session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saved_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      saved_sessions: {
        Row: {
          created_at: string;
          expected_duration_minutes: number | null;
          id: string;
          intent: string | null;
          name: string;
          note: string | null;
          revision: number;
          sport: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          expected_duration_minutes?: number | null;
          id?: string;
          intent?: string | null;
          name: string;
          note?: string | null;
          revision?: number;
          sport: string;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          expected_duration_minutes?: number | null;
          id?: string;
          intent?: string | null;
          name?: string;
          note?: string | null;
          revision?: number;
          sport?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_sessions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      session_activity_decisions: {
        Row: {
          decided_at: string;
          decision: string;
          proposal_id: string;
          user_id: string;
        };
        Insert: {
          decided_at?: string;
          decision: string;
          proposal_id: string;
          user_id: string;
        };
        Update: {
          decided_at?: string;
          decision?: string;
          proposal_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_activity_decisions_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "session_activity_decisions_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "session_activity_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      session_activity_proposal_sources: {
        Row: {
          ordinal: number;
          proposal_id: string;
          record_id: string;
          revision_id: string | null;
          revision_number: number | null;
          source_kind: string;
          user_id: string;
        };
        Insert: {
          ordinal: number;
          proposal_id: string;
          record_id: string;
          revision_id?: string | null;
          revision_number?: number | null;
          source_kind: string;
          user_id: string;
        };
        Update: {
          ordinal?: number;
          proposal_id?: string;
          record_id?: string;
          revision_id?: string | null;
          revision_number?: number | null;
          source_kind?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_activity_proposal_sources_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "session_activity_proposal_sources_proposal_fkey";
            columns: ["proposal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "session_activity_proposals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      session_activity_proposals: {
        Row: {
          content: Json;
          created_at: string;
          id: string;
          local_date: string;
          model_code: string;
          note: string | null;
          prompt_version: string;
          provider_code: string;
          rate_card_version: string;
          request_id: string;
          schema_version: string;
          session_id: string | null;
          spend_reservation_id: string | null;
          user_id: string;
        };
        Insert: {
          content: Json;
          created_at?: string;
          id?: string;
          local_date: string;
          model_code: string;
          note?: string | null;
          prompt_version: string;
          provider_code: string;
          rate_card_version: string;
          request_id: string;
          schema_version: string;
          session_id?: string | null;
          spend_reservation_id?: string | null;
          user_id: string;
        };
        Update: {
          content?: Json;
          created_at?: string;
          id?: string;
          local_date?: string;
          model_code?: string;
          note?: string | null;
          prompt_version?: string;
          provider_code?: string;
          rate_card_version?: string;
          request_id?: string;
          schema_version?: string;
          session_id?: string | null;
          spend_reservation_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_activity_proposals_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "session_activity_proposals_request_fkey";
            columns: ["request_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "session_activity_requests";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "session_activity_proposals_session_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "session_activity_proposals_spend_fkey";
            columns: ["spend_reservation_id"];
            isOneToOne: false;
            referencedRelation: "ai_spend_reservations";
            referencedColumns: ["id"];
          },
        ];
      };
      session_activity_requests: {
        Row: {
          completion_token: string;
          created_at: string;
          expected_plan_revision: number;
          failure_code: string | null;
          id: string;
          idempotency_key: string;
          local_date: string;
          note_hash: string | null;
          proposal_id: string | null;
          request_fingerprint: string;
          session_id: string | null;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          completion_token?: string;
          created_at?: string;
          expected_plan_revision: number;
          failure_code?: string | null;
          id?: string;
          idempotency_key: string;
          local_date: string;
          note_hash?: string | null;
          proposal_id?: string | null;
          request_fingerprint: string;
          session_id?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          completion_token?: string;
          created_at?: string;
          expected_plan_revision?: number;
          failure_code?: string | null;
          id?: string;
          idempotency_key?: string;
          local_date?: string;
          note_hash?: string | null;
          proposal_id?: string | null;
          request_fingerprint?: string;
          session_id?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_activity_requests_owner_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "session_activity_requests_session_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "rolling_plan_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      sports: {
        Row: {
          colour: string;
          created_at: string;
          id: string;
          name: string;
          position: number;
          user_id: string;
        };
        Insert: {
          colour: string;
          created_at?: string;
          id?: string;
          name: string;
          position: number;
          user_id?: string;
        };
        Update: {
          colour?: string;
          created_at?: string;
          id?: string;
          name?: string;
          position?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sports_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      weight_entries: {
        Row: {
          created_at: string;
          measured_on: string;
          user_id: string;
          weight_kg: number;
        };
        Insert: {
          created_at?: string;
          measured_on: string;
          user_id: string;
          weight_kg: number;
        };
        Update: {
          created_at?: string;
          measured_on?: string;
          user_id?: string;
          weight_kg?: number;
        };
        Relationships: [
          {
            foreignKeyName: "weight_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_roadmap_proposal: {
        Args: { p_expected_head_revision: number; p_proposal_id: string };
        Returns: Database["public"]["CompositeTypes"]["roadmap_acceptance_receipt"];
        SetofOptions: {
          from: "*";
          to: "roadmap_acceptance_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      add_sport: { Args: { p_name: string }; Returns: string };
      apply_completion_change: {
        Args: {
          p_completion?: Json;
          p_completion_id?: string;
          p_expected_revision?: number;
          p_operation: string;
        };
        Returns: Database["public"]["CompositeTypes"]["completion_receipt"];
        SetofOptions: {
          from: "*";
          to: "completion_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_completion_change_once: {
        Args: {
          p_completion?: Json;
          p_completion_id?: string;
          p_expected_revision?: number;
          p_operation: string;
          p_save_id: string;
        };
        Returns: Database["public"]["CompositeTypes"]["completion_receipt"];
        SetofOptions: {
          from: "*";
          to: "completion_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_goal_change: {
        Args: {
          p_desired_outcome?: string;
          p_expected_collection_revision: number;
          p_goal_id?: string;
          p_operation: string;
          p_ordered_goal_ids?: string[];
          p_priority_tier?: string;
          p_sports?: string[];
          p_target_date?: string;
          p_target_rank?: number;
          p_title?: string;
        };
        Returns: Database["public"]["CompositeTypes"]["goal_change_receipt"];
        SetofOptions: {
          from: "*";
          to: "goal_change_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_live_workout_log: {
        Args: { p_completion: Json; p_live_workout_id: string };
        Returns: Database["public"]["CompositeTypes"]["completion_receipt"];
        SetofOptions: {
          from: "*";
          to: "completion_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_memory_change: {
        Args: {
          p_content?: string;
          p_expected_collection_revision: number;
          p_expires_on?: string;
          p_item_id?: string;
          p_memory_type?: string;
          p_operation: string;
        };
        Returns: Database["public"]["CompositeTypes"]["memory_change_receipt"];
        SetofOptions: {
          from: "*";
          to: "memory_change_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_roadmap_proposal_change: {
        Args: { p_content?: Json; p_operation: string; p_proposal_id: string };
        Returns: Database["public"]["CompositeTypes"]["roadmap_proposal_change_receipt"];
        SetofOptions: {
          from: "*";
          to: "roadmap_proposal_change_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_rolling_plan_change_set: {
        Args: {
          p_changes: Json;
          p_expected_plan_revision: number;
          p_idempotency_key: string;
          p_provenance: string;
        };
        Returns: Database["public"]["CompositeTypes"]["rolling_plan_change_receipt"];
        SetofOptions: {
          from: "*";
          to: "rolling_plan_change_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_saved_session_change: {
        Args: {
          p_activities?: Json;
          p_expected_duration_minutes?: number;
          p_expected_revision?: number;
          p_intent?: string;
          p_name?: string;
          p_note?: string;
          p_operation: string;
          p_saved_session_id?: string;
          p_sport?: string;
          p_title?: string;
        };
        Returns: Database["public"]["CompositeTypes"]["saved_session_receipt"];
        SetofOptions: {
          from: "*";
          to: "saved_session_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      begin_plan_generation: {
        Args: {
          p_day_count: number;
          p_expected_plan_revision: number;
          p_idempotency_key: string;
          p_planning_note?: string;
          p_previous_proposal_id?: string;
          p_regeneration_feedback?: string;
          p_replaceable_session_ids?: string[];
          p_request_fingerprint: string;
          p_start_date: string;
        };
        Returns: Database["public"]["CompositeTypes"]["plan_generation_receipt"];
        SetofOptions: {
          from: "*";
          to: "plan_generation_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      begin_roadmap_generation: {
        Args: {
          p_change_roadmap?: boolean;
          p_end_date: string;
          p_expected_head_revision: number;
          p_idempotency_key: string;
          p_planning_note?: string;
          p_previous_proposal_id?: string;
          p_regeneration_feedback?: string;
          p_request_fingerprint: string;
          p_start_date: string;
        };
        Returns: Database["public"]["CompositeTypes"]["roadmap_generation_receipt"];
        SetofOptions: {
          from: "*";
          to: "roadmap_generation_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      begin_session_activity_generation: {
        Args: {
          p_expected_plan_revision: number;
          p_idempotency_key: string;
          p_note?: string;
          p_request_fingerprint: string;
          p_session_id: string;
        };
        Returns: Database["public"]["CompositeTypes"]["plan_generation_receipt"];
        SetofOptions: {
          from: "*";
          to: "plan_generation_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      completion_activity_input_is_valid: {
        Args: { p_value: Json };
        Returns: boolean;
      };
      completion_input_is_valid: {
        Args: { p_operation: string; p_value: Json };
        Returns: boolean;
      };
      decide_goal_suggestion: {
        Args: {
          p_decision: string;
          p_expected_goal_revision?: number;
          p_priority_tier?: string;
          p_suggestion_id: string;
        };
        Returns: Database["public"]["CompositeTypes"]["goal_suggestion_receipt"];
        SetofOptions: {
          from: "*";
          to: "goal_suggestion_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      decide_plan_proposal_item: {
        Args: { p_decision: string; p_ordinal: number; p_proposal_id: string };
        Returns: undefined;
      };
      decide_session_activity_proposal: {
        Args: { p_decision: string; p_proposal_id: string };
        Returns: string;
      };
      delete_my_account: {
        Args: { p_confirmation: string };
        Returns: undefined;
      };
      delete_roadmap: { Args: { p_version_id: string }; Returns: string };
      discard_plan_proposal: {
        Args: { p_proposal_id: string };
        Returns: Database["public"]["CompositeTypes"]["plan_review_receipt"];
        SetofOptions: {
          from: "*";
          to: "plan_review_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      edit_roadmap: {
        Args: { p_content: Json; p_expected_head_revision: number };
        Returns: Database["public"]["CompositeTypes"]["roadmap_acceptance_receipt"];
        SetofOptions: {
          from: "*";
          to: "roadmap_acceptance_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      finish_plan_generation: {
        Args: {
          p_completion_token: string;
          p_content?: Json;
          p_model_code?: string;
          p_outcome: string;
          p_planning_note?: string;
          p_prompt_version?: string;
          p_provider_code?: string;
          p_rate_card_version?: string;
          p_regeneration_feedback?: string;
          p_safe_failure_code?: string;
          p_schema_version?: string;
          p_sources?: Json;
          p_spend_reservation_id?: string;
        };
        Returns: Database["public"]["CompositeTypes"]["plan_generation_result"];
        SetofOptions: {
          from: "*";
          to: "plan_generation_result";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      finish_plan_proposal_review: {
        Args: {
          p_expected_plan_revision: number;
          p_idempotency_key: string;
          p_proposal_id: string;
        };
        Returns: Database["public"]["CompositeTypes"]["plan_review_receipt"];
        SetofOptions: {
          from: "*";
          to: "plan_review_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      finish_roadmap_generation: {
        Args: {
          p_completion_token: string;
          p_content?: Json;
          p_model_code?: string;
          p_outcome: string;
          p_planning_note?: string;
          p_prompt_version?: string;
          p_provider_code?: string;
          p_rate_card_version?: string;
          p_regeneration_feedback?: string;
          p_safe_failure_code?: string;
          p_schema_version?: string;
          p_sources?: Json;
          p_spend_reservation_id?: string;
        };
        Returns: Database["public"]["CompositeTypes"]["roadmap_generation_result"];
        SetofOptions: {
          from: "*";
          to: "roadmap_generation_result";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      finish_session_activity_generation: {
        Args: {
          p_completion_token: string;
          p_content?: Json;
          p_model_code?: string;
          p_note?: string;
          p_outcome: string;
          p_prompt_version?: string;
          p_provider_code?: string;
          p_rate_card_version?: string;
          p_safe_failure_code?: string;
          p_schema_version?: string;
          p_sources?: Json;
          p_spend_reservation_id?: string;
        };
        Returns: Database["public"]["CompositeTypes"]["plan_generation_result"];
        SetofOptions: {
          from: "*";
          to: "plan_generation_result";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      get_rolling_plan_slice: {
        Args: { p_end_date: string; p_start_date: string };
        Returns: Database["public"]["CompositeTypes"]["rolling_plan_slice_receipt"];
        SetofOptions: {
          from: "*";
          to: "rolling_plan_slice_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      goal_suggestion_fields_are_valid: {
        Args: { p_suggestion: Json; p_today: string };
        Returns: boolean;
      };
      is_iana_timezone_name: { Args: { p_value: string }; Returns: boolean };
      is_training_measurement_mode: {
        Args: { p_mode: string };
        Returns: boolean;
      };
      is_valid_training_measurement: {
        Args: { p_mode: string; p_value: Json };
        Returns: boolean;
      };
      keep_sports: { Args: { p_names: string[] }; Returns: undefined };
      materialize_rolling_plan_series: {
        Args: { p_expected_plan_revision: number; p_idempotency_key: string };
        Returns: Database["public"]["CompositeTypes"]["rolling_plan_materialization_receipt"];
        SetofOptions: {
          from: "*";
          to: "rolling_plan_materialization_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      plan_content_is_valid: {
        Args: { p_content: Json; p_end_date: string; p_start_date: string };
        Returns: boolean;
      };
      record_goal_suggestion: {
        Args: {
          p_completion_token: string;
          p_source: string;
          p_suggestion: Json;
        };
        Returns: string;
      };
      record_plan_memory_candidates: {
        Args: {
          p_candidates: Json;
          p_completion_token: string;
          p_expected_memory_revision: number;
        };
        Returns: Database["public"]["CompositeTypes"]["plan_memory_candidate_receipt"];
        SetofOptions: {
          from: "*";
          to: "plan_memory_candidate_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      record_roadmap_memory_candidates: {
        Args: {
          p_candidates: Json;
          p_completion_token: string;
          p_expected_memory_revision: number;
        };
        Returns: Database["public"]["CompositeTypes"]["roadmap_memory_candidate_receipt"];
        SetofOptions: {
          from: "*";
          to: "roadmap_memory_candidate_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rename_sport: {
        Args: { p_merge?: boolean; p_name: string; p_sport_id: string };
        Returns: string;
      };
      reserve_ai_spend: {
        Args: {
          p_currency: string;
          p_operation: string;
          p_rate_card_version: string;
          p_reserved_micro_usd: number;
        };
        Returns: Database["public"]["CompositeTypes"]["ai_spend_reservation_receipt"];
        SetofOptions: {
          from: "*";
          to: "ai_spend_reservation_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      roadmap_content_is_valid: {
        Args: { p_content: Json; p_end_date: string; p_start_date: string };
        Returns: boolean;
      };
      roadmap_normalize_owner_text: {
        Args: { p_value: string };
        Returns: string;
      };
      roadmap_owner_text_hash: { Args: { p_value: string }; Returns: string };
      roadmap_technical_codes_are_accepted: {
        Args: {
          p_has_spend_reservation: boolean;
          p_model_code: string;
          p_provider_code: string;
          p_rate_card_version: string;
        };
        Returns: boolean;
      };
      rolling_plan_activity_input_is_valid: {
        Args: { p_value: Json };
        Returns: boolean;
      };
      rolling_plan_cancellation_reason_is_valid: {
        Args: { p_value: Json };
        Returns: boolean;
      };
      rolling_plan_occurrence_id: {
        Args: { p_occurrence_date: string; p_series_id: string };
        Returns: string;
      };
      rolling_plan_replace_series_activities: {
        Args: {
          p_activities: Json;
          p_now: string;
          p_series_id: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      rolling_plan_series_activity_input_is_valid: {
        Args: { p_value: Json };
        Returns: boolean;
      };
      rolling_plan_series_dates: {
        Args: {
          p_end_date: string;
          p_frequency: string;
          p_from: string;
          p_interval_count: number;
          p_start_date: string;
          p_to: string;
          p_weekdays: number[];
        };
        Returns: string[];
      };
      rolling_plan_series_input_is_valid: {
        Args: { p_value: Json };
        Returns: boolean;
      };
      rolling_plan_series_state: {
        Args: { p_series_id: string; p_user_id: string };
        Returns: Json;
      };
      rolling_plan_session_input_is_valid: {
        Args: { p_value: Json; p_with_placement: boolean };
        Returns: boolean;
      };
      rolling_plan_session_state: {
        Args: { p_session_id: string; p_user_id: string };
        Returns: Json;
      };
      rolling_plan_sweep_series_occurrences: {
        Args: {
          p_change_set_id: string;
          p_first_ordinal: number;
          p_from_date: string;
          p_now: string;
          p_plan_id: string;
          p_series_id: string;
          p_today: string;
          p_user_id: string;
        };
        Returns: Json;
      };
      rolling_plan_weekday_set: { Args: { p_value: Json }; Returns: number[] };
      rolling_plan_weekday_set_is_valid: {
        Args: { p_value: number[] };
        Returns: boolean;
      };
      saved_session_activity_input_is_valid: {
        Args: { p_value: Json };
        Returns: boolean;
      };
      session_activities_content_is_valid: {
        Args: { p_content: Json; p_user_id: string };
        Returns: boolean;
      };
      set_roadmap_milestone_reached: {
        Args: {
          p_milestone_index: number;
          p_phase_index: number;
          p_reached: boolean;
          p_version_id: string;
        };
        Returns: undefined;
      };
      set_roadmap_reviewed: {
        Args: { p_phase_index: number; p_version_id: string };
        Returns: undefined;
      };
      set_session_cancellation_reason: {
        Args: { p_reason: string; p_session_id: string };
        Returns: undefined;
      };
      set_sports: { Args: { p_names: string[] }; Returns: undefined };
      settle_ai_spend: {
        Args: { p_charged_micro_usd: number; p_settlement_token: string };
        Returns: Database["public"]["CompositeTypes"]["ai_spend_settlement_receipt"];
        SetofOptions: {
          from: "*";
          to: "ai_spend_settlement_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      tidy_sport_name: { Args: { p_raw: string }; Returns: string };
      write_roadmap: {
        Args: { p_content: Json; p_expected_head_revision: number };
        Returns: Database["public"]["CompositeTypes"]["roadmap_acceptance_receipt"];
        SetofOptions: {
          from: "*";
          to: "roadmap_acceptance_receipt";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      ai_spend_reservation_receipt: {
        reservation_id: string | null;
        settlement_token: string | null;
        spend_day: string | null;
        reserved_micro_usd: number | null;
        expires_at: string | null;
      };
      ai_spend_settlement_receipt: {
        reservation_id: string | null;
        charged_micro_usd: number | null;
      };
      completion_receipt: {
        completion_id: string | null;
        revision: number | null;
        result: string | null;
      };
      goal_change_receipt: {
        goal_id: string | null;
        collection_revision: number | null;
        result: string | null;
      };
      goal_suggestion_receipt: {
        suggestion_id: string | null;
        status: string | null;
        goal_id: string | null;
        goal_collection_revision: number | null;
      };
      memory_change_receipt: {
        item_id: string | null;
        collection_revision: number | null;
        revision_number: number | null;
        result: string | null;
      };
      plan_generation_receipt: {
        generation_id: string | null;
        completion_token: string | null;
        state: string | null;
        proposal_id: string | null;
      };
      plan_generation_result: {
        state: string | null;
        proposal_id: string | null;
      };
      plan_memory_candidate_receipt: {
        collection_revision: number | null;
        item_ids: string[] | null;
      };
      plan_review_receipt: {
        proposal_id: string | null;
        decision: string | null;
        applied_count: number | null;
        change_set_id: string | null;
        plan_revision: number | null;
        state: string | null;
      };
      roadmap_acceptance_receipt: {
        proposal_id: string | null;
        version_id: string | null;
        head_revision: number | null;
        result: string | null;
      };
      roadmap_generation_receipt: {
        generation_id: string | null;
        completion_token: string | null;
        state: string | null;
        regeneration_number: number | null;
        proposal_id: string | null;
      };
      roadmap_generation_result: {
        state: string | null;
        proposal_id: string | null;
      };
      roadmap_memory_candidate_receipt: {
        collection_revision: number | null;
        item_ids: string[] | null;
      };
      roadmap_proposal_change_receipt: {
        proposal_id: string | null;
        result: string | null;
      };
      rolling_plan_change_receipt: {
        plan_id: string | null;
        plan_revision: number | null;
        change_set_id: string | null;
        result: string | null;
        series_effects: Json | null;
      };
      rolling_plan_materialization_receipt: {
        plan_id: string | null;
        plan_revision: number | null;
        change_set_id: string | null;
        result: string | null;
        created_count: number | null;
        skipped: Json | null;
      };
      rolling_plan_slice_receipt: {
        plan_id: string | null;
        plan_revision: number | null;
        sessions: Json | null;
        recovery_dates: Json | null;
      };
      saved_session_receipt: {
        saved_session_id: string | null;
        revision: number | null;
        result: string | null;
      };
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
