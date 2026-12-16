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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      action_log: {
        Row: {
          action_type: string
          actor: string
          contact_email: string | null
          contact_name: string | null
          created_at: string
          deal_id: string | null
          draft_id: string | null
          id: string
          metadata: NonNullable<Json>
          occurred_at: string
          subject: string | null
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor?: string
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          deal_id?: string | null
          draft_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          subject?: string | null
          summary?: string | null
        }
        Update: {
          action_type?: string
          actor?: string
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          deal_id?: string | null
          draft_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          subject?: string | null
          summary?: string | null
        }
        Relationships: []
      }
      admin_login_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          email: string
          expires_at: string
          id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          used_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          used_at?: string | null
        }
        Relationships: []
      }
      apollo_batch_log: {
        Row: {
          apollo_fetched: number | null
          bad_domain_rejected: number | null
          batch_id: string | null
          bracket_rejected: number | null
          category: string | null
          created_at: string | null
          free_email_flagged: number | null
          http_status: number | null
          id: string
          inserted: number | null
          mx_rejected: number | null
          page_pulled: number | null
          posted: number | null
          role_based_dropped: number | null
          run_date: string | null
          skipped_invalid_category: number | null
          skipped_missing_email: number | null
          syntax_rejected: number | null
          updated: number | null
        }
        ComputedFields: never
        Insert: {
          apollo_fetched?: number | null
          bad_domain_rejected?: number | null
          batch_id?: string | null
          bracket_rejected?: number | null
          category?: string | null
          created_at?: string | null
          free_email_flagged?: number | null
          http_status?: number | null
          id?: string
          inserted?: number | null
          mx_rejected?: number | null
          page_pulled?: number | null
          posted?: number | null
          role_based_dropped?: number | null
          run_date?: string | null
          skipped_invalid_category?: number | null
          skipped_missing_email?: number | null
          syntax_rejected?: number | null
          updated?: number | null
        }
        Update: {
          apollo_fetched?: number | null
          bad_domain_rejected?: number | null
          batch_id?: string | null
          bracket_rejected?: number | null
          category?: string | null
          created_at?: string | null
          free_email_flagged?: number | null
          http_status?: number | null
          id?: string
          inserted?: number | null
          mx_rejected?: number | null
          page_pulled?: number | null
          posted?: number | null
          role_based_dropped?: number | null
          run_date?: string | null
          skipped_invalid_category?: number | null
          skipped_missing_email?: number | null
          syntax_rejected?: number | null
          updated?: number | null
        }
        Relationships: []
      }
      apollo_search_cursor: {
        Row: {
          next_page: number
          updated_at: string
          vertical: string
        }
        ComputedFields: never
        Insert: {
          next_page?: number
          updated_at?: string
          vertical: string
        }
        Update: {
          next_page?: number
          updated_at?: string
          vertical?: string
        }
        Relationships: []
      }
      auto_unsubscribe_log: {
        Row: {
          email: string
          id: string
          matched_pattern: string
          notified_at: string | null
          processed_at: string
          reply_from_email: string | null
          source_message_id: string | null
          source_thread_id: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          matched_pattern: string
          notified_at?: string | null
          processed_at?: string
          reply_from_email?: string | null
          source_message_id?: string | null
          source_thread_id?: string | null
        }
        Update: {
          email?: string
          id?: string
          matched_pattern?: string
          notified_at?: string | null
          processed_at?: string
          reply_from_email?: string | null
          source_message_id?: string | null
          source_thread_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auto_unsubscribe_log_source_thread_id_fkey"
            columns: ["source_thread_id"]
            isOneToOne: false
            referencedRelation: "deal_email_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      automated_gmail_sends: {
        Row: {
          created_at: string
          gmail_message_id: string
          id: string
          inquiry_id: string | null
          kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gmail_message_id: string
          id?: string
          inquiry_id?: string | null
          kind: string
        }
        Update: {
          created_at?: string
          gmail_message_id?: string
          id?: string
          inquiry_id?: string | null
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "automated_gmail_sends_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "contact_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      bounce_daily_log: {
        Row: {
          bounces_30d: number | null
          complaints: number | null
          created_at: string | null
          direction: string | null
          hard: number | null
          rate_pct: number | null
          run_date: string
          soft: number | null
          total_bounces: number | null
          total_sends: number | null
          worst_category: string | null
          worst_category_rate: number | null
        }
        ComputedFields: never
        Insert: {
          bounces_30d?: number | null
          complaints?: number | null
          created_at?: string | null
          direction?: string | null
          hard?: number | null
          rate_pct?: number | null
          run_date: string
          soft?: number | null
          total_bounces?: number | null
          total_sends?: number | null
          worst_category?: string | null
          worst_category_rate?: number | null
        }
        Update: {
          bounces_30d?: number | null
          complaints?: number | null
          created_at?: string | null
          direction?: string | null
          hard?: number | null
          rate_pct?: number | null
          run_date?: string
          soft?: number | null
          total_bounces?: number | null
          total_sends?: number | null
          worst_category?: string | null
          worst_category_rate?: number | null
        }
        Relationships: []
      }
      castle_invite_log: {
        Row: {
          accepted: number
          created_at: string
          declined: number
          id: string
          log_date: string
          replies_received: number
          sent: number
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted?: number
          created_at?: string
          declined?: number
          id?: string
          log_date?: string
          replies_received?: number
          sent?: number
          tier: string
          updated_at?: string
        }
        Update: {
          accepted?: number
          created_at?: string
          declined?: number
          id?: string
          log_date?: string
          replies_received?: number
          sent?: number
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      cold_email_campaigns: {
        Row: {
          apollo_id: string | null
          campaign_category: string
          campaign_track: string
          castle_invite_status: string | null
          castle_invited_at: string | null
          castle_night_date: string | null
          castle_tier: string | null
          city: string | null
          company: string | null
          created_at: string
          current_step: number
          domain: string | null
          email: string
          email_status: string | null
          engagement_clicks: number | null
          engagement_opens: number | null
          first_name: string | null
          hot_tag: boolean | null
          id: string
          last_email_sent_at: string | null
          last_name: string | null
          linkedin_url: string | null
          name: string | null
          notes: string | null
          nurture_last_sent_at: string | null
          nurture_started_at: string | null
          nurture_status: string
          nurture_step: number
          phone: string | null
          started_at: string | null
          state: string | null
          status: string
          title: string | null
          tournament_course: string | null
          tournament_date: string | null
          tournament_name: string | null
          unsubscribed_at: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          apollo_id?: string | null
          campaign_category: string
          campaign_track?: string
          castle_invite_status?: string | null
          castle_invited_at?: string | null
          castle_night_date?: string | null
          castle_tier?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          current_step?: number
          domain?: string | null
          email: string
          email_status?: string | null
          engagement_clicks?: number | null
          engagement_opens?: number | null
          first_name?: string | null
          hot_tag?: boolean | null
          id?: string
          last_email_sent_at?: string | null
          last_name?: string | null
          linkedin_url?: string | null
          name?: string | null
          notes?: string | null
          nurture_last_sent_at?: string | null
          nurture_started_at?: string | null
          nurture_status?: string
          nurture_step?: number
          phone?: string | null
          started_at?: string | null
          state?: string | null
          status?: string
          title?: string | null
          tournament_course?: string | null
          tournament_date?: string | null
          tournament_name?: string | null
          unsubscribed_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          apollo_id?: string | null
          campaign_category?: string
          campaign_track?: string
          castle_invite_status?: string | null
          castle_invited_at?: string | null
          castle_night_date?: string | null
          castle_tier?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          current_step?: number
          domain?: string | null
          email?: string
          email_status?: string | null
          engagement_clicks?: number | null
          engagement_opens?: number | null
          first_name?: string | null
          hot_tag?: boolean | null
          id?: string
          last_email_sent_at?: string | null
          last_name?: string | null
          linkedin_url?: string | null
          name?: string | null
          notes?: string | null
          nurture_last_sent_at?: string | null
          nurture_started_at?: string | null
          nurture_status?: string
          nurture_step?: number
          phone?: string | null
          started_at?: string | null
          state?: string | null
          status?: string
          title?: string | null
          tournament_course?: string | null
          tournament_date?: string | null
          tournament_name?: string | null
          unsubscribed_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      consultation_leads: {
        Row: {
          created_at: string
          description: string | null
          email: string
          event_date: string | null
          event_type: string | null
          id: string
          name: string
          phone: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          email: string
          event_date?: string | null
          event_type?: string | null
          id?: string
          name: string
          phone?: string | null
          source?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          email?: string
          event_date?: string | null
          event_type?: string | null
          id?: string
          name?: string
          phone?: string | null
          source?: string
        }
        Relationships: []
      }
      contact_cleanup_log: {
        Row: {
          cleaned_at: string
          contact_id: string | null
          id: string
          original_email: string
          reason: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          cleaned_at?: string
          contact_id?: string | null
          id?: string
          original_email: string
          reason: string
          source_table?: string
        }
        Update: {
          cleaned_at?: string
          contact_id?: string | null
          id?: string
          original_email?: string
          reason?: string
          source_table?: string
        }
        Relationships: []
      }
      contact_inquiries: {
        Row: {
          budget: string | null
          called_at: string | null
          client_type: string | null
          created_at: string
          date: string | null
          email: string
          event_type: string | null
          followup_started_at: string | null
          followup_step: number
          gmail_thread_id: string | null
          guest_count: string | null
          id: string
          instant_reply_ai_line: string | null
          instant_reply_message_id: string | null
          instant_reply_sent_at: string | null
          location: string | null
          message: string | null
          name: string
          nurture_started_at: string | null
          nurture_step: number
          phone: string | null
          recommendation: string | null
          reengaged_at: string | null
          sequence_stopped_at: string | null
          sequence_stopped_reason: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          budget?: string | null
          called_at?: string | null
          client_type?: string | null
          created_at?: string
          date?: string | null
          email: string
          event_type?: string | null
          followup_started_at?: string | null
          followup_step?: number
          gmail_thread_id?: string | null
          guest_count?: string | null
          id?: string
          instant_reply_ai_line?: string | null
          instant_reply_message_id?: string | null
          instant_reply_sent_at?: string | null
          location?: string | null
          message?: string | null
          name: string
          nurture_started_at?: string | null
          nurture_step?: number
          phone?: string | null
          recommendation?: string | null
          reengaged_at?: string | null
          sequence_stopped_at?: string | null
          sequence_stopped_reason?: string | null
          source?: string
        }
        Update: {
          budget?: string | null
          called_at?: string | null
          client_type?: string | null
          created_at?: string
          date?: string | null
          email?: string
          event_type?: string | null
          followup_started_at?: string | null
          followup_step?: number
          gmail_thread_id?: string | null
          guest_count?: string | null
          id?: string
          instant_reply_ai_line?: string | null
          instant_reply_message_id?: string | null
          instant_reply_sent_at?: string | null
          location?: string | null
          message?: string | null
          name?: string
          nurture_started_at?: string | null
          nurture_step?: number
          phone?: string | null
          recommendation?: string | null
          reengaged_at?: string | null
          sequence_stopped_at?: string | null
          sequence_stopped_reason?: string | null
          source?: string
        }
        Relationships: []
      }
      deal_activity: {
        Row: {
          body: string | null
          created_at: string
          deal_id: string
          id: string
          metadata: Json | null
          occurred_at: string
          title: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          deal_id: string
          id?: string
          metadata?: Json | null
          occurred_at?: string
          title?: string | null
          type: string
        }
        Update: {
          body?: string | null
          created_at?: string
          deal_id?: string
          id?: string
          metadata?: Json | null
          occurred_at?: string
          title?: string | null
          type?: string
        }
        Relationships: []
      }
      deal_email_messages: {
        Row: {
          body_raw: string | null
          body_text: string | null
          created_at: string
          deal_id: string
          direction: string
          from_email: string | null
          gmail_message_id: string
          id: string
          sent_at: string
          snippet: string | null
          subject: string | null
          thread_id: string
          to_email: string | null
        }
        ComputedFields: never
        Insert: {
          body_raw?: string | null
          body_text?: string | null
          created_at?: string
          deal_id: string
          direction: string
          from_email?: string | null
          gmail_message_id: string
          id?: string
          sent_at: string
          snippet?: string | null
          subject?: string | null
          thread_id: string
          to_email?: string | null
        }
        Update: {
          body_raw?: string | null
          body_text?: string | null
          created_at?: string
          deal_id?: string
          direction?: string
          from_email?: string | null
          gmail_message_id?: string
          id?: string
          sent_at?: string
          snippet?: string | null
          subject?: string | null
          thread_id?: string
          to_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deal_email_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "deal_email_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_email_threads: {
        Row: {
          created_at: string
          deal_id: string
          gmail_thread_id: string
          id: string
          last_inbound_at: string | null
          last_message_at: string | null
          last_outbound_at: string | null
          message_count: number
          snippet: string | null
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_id: string
          gmail_thread_id: string
          id?: string
          last_inbound_at?: string | null
          last_message_at?: string | null
          last_outbound_at?: string | null
          message_count?: number
          snippet?: string | null
          subject?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deal_id?: string
          gmail_thread_id?: string
          id?: string
          last_inbound_at?: string | null
          last_message_at?: string | null
          last_outbound_at?: string | null
          message_count?: number
          snippet?: string | null
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      deal_value_backup_20261001: {
        Row: {
          backed_up_at: string | null
          contact_email: string | null
          contact_name: string | null
          deal_value: number | null
          id: string | null
          stage: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          deal_value?: number | null
          id?: string | null
          stage?: string | null
        }
        Update: {
          backed_up_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          deal_value?: number | null
          id?: string | null
          stage?: string | null
        }
        Relationships: []
      }
      deals: {
        Row: {
          arrival_time: string | null
          booking_override_at: string | null
          booking_override_reason: string | null
          calendar_event_id: string | null
          company: string | null
          consultation_event_id: string | null
          contact_email: string
          contact_name: string | null
          created_at: string
          deal_value: number | null
          event_date: string | null
          event_time: string | null
          event_type: string | null
          gmail_thread_id: string | null
          guest_count: string | null
          hot_reason: string | null
          hot_signal: boolean
          id: string
          last_calendar_sync_at: string | null
          last_gmail_sync_at: string | null
          last_inbound_at: string | null
          last_outreach_date: string | null
          location: string | null
          lost_reason: string | null
          needs_confirmation: boolean
          next_follow_up: string | null
          notes: string | null
          on_site_contact_name: string | null
          on_site_contact_phone: string | null
          outreach_notes: string | null
          outreach_status: string | null
          parking_access: string | null
          phone: string | null
          post_show_last_sent_at: string | null
          post_show_started_at: string | null
          post_show_step: number
          priority_score: number | null
          reply_dismissed_at: string | null
          reply_dismissed_by: string | null
          reply_dismissed_reason: string | null
          review_completed_at: string | null
          source: string | null
          source_id: string | null
          stage: string
          updated_at: string
          venue_address: string | null
        }
        ComputedFields: never
        Insert: {
          arrival_time?: string | null
          booking_override_at?: string | null
          booking_override_reason?: string | null
          calendar_event_id?: string | null
          company?: string | null
          consultation_event_id?: string | null
          contact_email: string
          contact_name?: string | null
          created_at?: string
          deal_value?: number | null
          event_date?: string | null
          event_time?: string | null
          event_type?: string | null
          gmail_thread_id?: string | null
          guest_count?: string | null
          hot_reason?: string | null
          hot_signal?: boolean
          id?: string
          last_calendar_sync_at?: string | null
          last_gmail_sync_at?: string | null
          last_inbound_at?: string | null
          last_outreach_date?: string | null
          location?: string | null
          lost_reason?: string | null
          needs_confirmation?: boolean
          next_follow_up?: string | null
          notes?: string | null
          on_site_contact_name?: string | null
          on_site_contact_phone?: string | null
          outreach_notes?: string | null
          outreach_status?: string | null
          parking_access?: string | null
          phone?: string | null
          post_show_last_sent_at?: string | null
          post_show_started_at?: string | null
          post_show_step?: number
          priority_score?: number | null
          reply_dismissed_at?: string | null
          reply_dismissed_by?: string | null
          reply_dismissed_reason?: string | null
          review_completed_at?: string | null
          source?: string | null
          source_id?: string | null
          stage?: string
          updated_at?: string
          venue_address?: string | null
        }
        Update: {
          arrival_time?: string | null
          booking_override_at?: string | null
          booking_override_reason?: string | null
          calendar_event_id?: string | null
          company?: string | null
          consultation_event_id?: string | null
          contact_email?: string
          contact_name?: string | null
          created_at?: string
          deal_value?: number | null
          event_date?: string | null
          event_time?: string | null
          event_type?: string | null
          gmail_thread_id?: string | null
          guest_count?: string | null
          hot_reason?: string | null
          hot_signal?: boolean
          id?: string
          last_calendar_sync_at?: string | null
          last_gmail_sync_at?: string | null
          last_inbound_at?: string | null
          last_outreach_date?: string | null
          location?: string | null
          lost_reason?: string | null
          needs_confirmation?: boolean
          next_follow_up?: string | null
          notes?: string | null
          on_site_contact_name?: string | null
          on_site_contact_phone?: string | null
          outreach_notes?: string | null
          outreach_status?: string | null
          parking_access?: string | null
          phone?: string | null
          post_show_last_sent_at?: string | null
          post_show_started_at?: string | null
          post_show_step?: number
          priority_score?: number | null
          reply_dismissed_at?: string | null
          reply_dismissed_by?: string | null
          reply_dismissed_reason?: string | null
          review_completed_at?: string | null
          source?: string | null
          source_id?: string | null
          stage?: string
          updated_at?: string
          venue_address?: string | null
        }
        Relationships: []
      }
      discovery_quiz_leads: {
        Row: {
          biggest_concern: string | null
          client_type: string | null
          created_at: string
          email: string | null
          event_type: string | null
          experience_priority: string | null
          guest_count: string | null
          id: string
          name: string | null
          quiz_answers: NonNullable<Json>
          recommendation: string
        }
        ComputedFields: never
        Insert: {
          biggest_concern?: string | null
          client_type?: string | null
          created_at?: string
          email?: string | null
          event_type?: string | null
          experience_priority?: string | null
          guest_count?: string | null
          id?: string
          name?: string | null
          quiz_answers?: NonNullable<Json>
          recommendation: string
        }
        Update: {
          biggest_concern?: string | null
          client_type?: string | null
          created_at?: string
          email?: string | null
          event_type?: string | null
          experience_priority?: string | null
          guest_count?: string | null
          id?: string
          name?: string | null
          quiz_answers?: NonNullable<Json>
          recommendation?: string
        }
        Relationships: []
      }
      drive_gallery_picks: {
        Row: {
          created_at: string
          file_id: string
          file_name: string | null
          folder_id: string
          id: string
          mime_type: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_id: string
          file_name?: string | null
          folder_id: string
          id?: string
          mime_type?: string | null
          sort_order?: number
        }
        Update: {
          created_at?: string
          file_id?: string
          file_name?: string | null
          folder_id?: string
          id?: string
          mime_type?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      drive_photo_folders: {
        Row: {
          created_at: string
          folder_id: string
          id: string
          is_gallery: boolean
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          folder_id: string
          id?: string
          is_gallery?: boolean
          label: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          folder_id?: string
          id?: string
          is_gallery?: boolean
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      edge_function_requests: {
        Row: {
          auth_result: string
          created_at: string | null
          duration_ms: number | null
          function_name: string
          id: string
          ip_hash: string | null
          path: string | null
          query_summary: string | null
          status_code: number
        }
        ComputedFields: never
        Insert: {
          auth_result: string
          created_at?: string | null
          duration_ms?: number | null
          function_name: string
          id?: string
          ip_hash?: string | null
          path?: string | null
          query_summary?: string | null
          status_code: number
        }
        Update: {
          auth_result?: string
          created_at?: string | null
          duration_ms?: number | null
          function_name?: string
          id?: string
          ip_hash?: string | null
          path?: string | null
          query_summary?: string | null
          status_code?: number
        }
        Relationships: []
      }
      email_bounces: {
        Row: {
          bounce_type: string
          contact_id: string | null
          created_at: string
          email: string
          id: string
          raw_payload: Json | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          bounce_type: string
          contact_id?: string | null
          created_at?: string
          email: string
          id?: string
          raw_payload?: Json | null
          reason?: string | null
        }
        Update: {
          bounce_type?: string
          contact_id?: string | null
          created_at?: string
          email?: string
          id?: string
          raw_payload?: Json | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_bounces_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "newsletter_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      email_drafts: {
        Row: {
          ai_meta: Json | null
          angle: string | null
          body: string
          company: string | null
          contact_email: string
          contact_name: string | null
          created_at: string
          deal_id: string | null
          dismissed_at: string | null
          generation_id: string | null
          gmail_thread_id: string | null
          id: string
          in_reply_to: string | null
          sent_at: string | null
          sent_message_id: string | null
          source: string | null
          status: string
          subject: string
          updated_at: string
          user_hint: string | null
          variant_index: number
          vertical: string | null
        }
        ComputedFields: never
        Insert: {
          ai_meta?: Json | null
          angle?: string | null
          body: string
          company?: string | null
          contact_email: string
          contact_name?: string | null
          created_at?: string
          deal_id?: string | null
          dismissed_at?: string | null
          generation_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          in_reply_to?: string | null
          sent_at?: string | null
          sent_message_id?: string | null
          source?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_hint?: string | null
          variant_index?: number
          vertical?: string | null
        }
        Update: {
          ai_meta?: Json | null
          angle?: string | null
          body?: string
          company?: string | null
          contact_email?: string
          contact_name?: string | null
          created_at?: string
          deal_id?: string | null
          dismissed_at?: string | null
          generation_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          in_reply_to?: string | null
          sent_at?: string | null
          sent_message_id?: string | null
          source?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_hint?: string | null
          variant_index?: number
          vertical?: string | null
        }
        Relationships: []
      }
      email_log: {
        Row: {
          approximate_time: boolean
          backfilled: boolean
          block_reason: string | null
          created_at: string
          deal_id: string | null
          dedupe_key: string | null
          delivery_status: string | null
          email_type: string
          id: string
          label: string | null
          metadata: NonNullable<Json>
          provider: string
          provider_message_id: string | null
          recipient: string
          sent_at: string
          source: string
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          approximate_time?: boolean
          backfilled?: boolean
          block_reason?: string | null
          created_at?: string
          deal_id?: string | null
          dedupe_key?: string | null
          delivery_status?: string | null
          email_type?: string
          id?: string
          label?: string | null
          metadata?: NonNullable<Json>
          provider?: string
          provider_message_id?: string | null
          recipient: string
          sent_at?: string
          source?: string
          status?: string
          subject?: string | null
        }
        Update: {
          approximate_time?: boolean
          backfilled?: boolean
          block_reason?: string | null
          created_at?: string
          deal_id?: string | null
          dedupe_key?: string | null
          delivery_status?: string | null
          email_type?: string
          id?: string
          label?: string | null
          metadata?: NonNullable<Json>
          provider?: string
          provider_message_id?: string | null
          recipient?: string
          sent_at?: string
          source?: string
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      email_suppression_list: {
        Row: {
          email: string
          id: string
          notes: string | null
          reason: string
          source_campaign_category: string | null
          suppressed_at: string
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          notes?: string | null
          reason: string
          source_campaign_category?: string | null
          suppressed_at?: string
        }
        Update: {
          email?: string
          id?: string
          notes?: string | null
          reason?: string
          source_campaign_category?: string | null
          suppressed_at?: string
        }
        Relationships: []
      }
      email_unsubscribes: {
        Row: {
          email: string
          id: string
          ip_hash: string | null
          source: string
          unsubscribed_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          ip_hash?: string | null
          source?: string
          unsubscribed_at?: string
          user_agent?: string | null
        }
        Update: {
          email?: string
          id?: string
          ip_hash?: string | null
          source?: string
          unsubscribed_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      event_invoices: {
        Row: {
          agreement_id: string | null
          amount_paid_cents: number
          anticipation_sent: number
          balance_reminders_sent: number
          client_email: string | null
          client_emails_paused: boolean
          client_name: string | null
          created_at: string
          deal_id: string | null
          deposit_paid_at: string | null
          deposit_percent: number
          dispute_amount_cents: number
          dispute_id: string | null
          dispute_status: string | null
          disputed_at: string | null
          environment: string
          event_date: string | null
          event_type: string | null
          external_note: string | null
          id: string
          initial_reminders_sent: number
          last_anticipation_at: string | null
          last_balance_reminder_at: string | null
          last_payment_failed_at: string | null
          last_reminder_at: string | null
          paid_in_full_at: string | null
          pay_token: string
          payment_method: string | null
          pending_alert_sent_at: string | null
          pending_session_id: string | null
          pending_since: string | null
          refunded_at: string | null
          refunded_cents: number
          sent_at: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          tier_name: string | null
          total_cents: number
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_id?: string | null
          amount_paid_cents?: number
          anticipation_sent?: number
          balance_reminders_sent?: number
          client_email?: string | null
          client_emails_paused?: boolean
          client_name?: string | null
          created_at?: string
          deal_id?: string | null
          deposit_paid_at?: string | null
          deposit_percent?: number
          dispute_amount_cents?: number
          dispute_id?: string | null
          dispute_status?: string | null
          disputed_at?: string | null
          environment?: string
          event_date?: string | null
          event_type?: string | null
          external_note?: string | null
          id?: string
          initial_reminders_sent?: number
          last_anticipation_at?: string | null
          last_balance_reminder_at?: string | null
          last_payment_failed_at?: string | null
          last_reminder_at?: string | null
          paid_in_full_at?: string | null
          pay_token: string
          payment_method?: string | null
          pending_alert_sent_at?: string | null
          pending_session_id?: string | null
          pending_since?: string | null
          refunded_at?: string | null
          refunded_cents?: number
          sent_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tier_name?: string | null
          total_cents: number
          updated_at?: string
          venue?: string | null
        }
        Update: {
          agreement_id?: string | null
          amount_paid_cents?: number
          anticipation_sent?: number
          balance_reminders_sent?: number
          client_email?: string | null
          client_emails_paused?: boolean
          client_name?: string | null
          created_at?: string
          deal_id?: string | null
          deposit_paid_at?: string | null
          deposit_percent?: number
          dispute_amount_cents?: number
          dispute_id?: string | null
          dispute_status?: string | null
          disputed_at?: string | null
          environment?: string
          event_date?: string | null
          event_type?: string | null
          external_note?: string | null
          id?: string
          initial_reminders_sent?: number
          last_anticipation_at?: string | null
          last_balance_reminder_at?: string | null
          last_payment_failed_at?: string | null
          last_reminder_at?: string | null
          paid_in_full_at?: string | null
          pay_token?: string
          payment_method?: string | null
          pending_alert_sent_at?: string | null
          pending_session_id?: string | null
          pending_since?: string | null
          refunded_at?: string | null
          refunded_cents?: number
          sent_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tier_name?: string | null
          total_cents?: number
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_invoices_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "signed_agreements"
            referencedColumns: ["id"]
          },
        ]
      }
      find_the_lady_credits: {
        Row: {
          approx_event_date: string | null
          code: string
          created_at: string
          credit_cents: number
          deal_id: string | null
          drawing_entry: boolean
          drawing_quarter: string | null
          email: string
          event_timing: string | null
          event_type: string | null
          expires_on: string
          first_name: string
          found_queen: boolean
          id: string
          inquiry_id: string | null
          inquiry_linked_at: string | null
          marketing_opt_in: boolean
          min_package_cents: number
          moved_to_pipeline_at: string | null
          redeemed_at: string | null
          source: string | null
          status: string
          welcome_email_sent_at: string | null
          welcome_email_status: string | null
        }
        ComputedFields: never
        Insert: {
          approx_event_date?: string | null
          code: string
          created_at?: string
          credit_cents?: number
          deal_id?: string | null
          drawing_entry?: boolean
          drawing_quarter?: string | null
          email: string
          event_timing?: string | null
          event_type?: string | null
          expires_on: string
          first_name: string
          found_queen?: boolean
          id?: string
          inquiry_id?: string | null
          inquiry_linked_at?: string | null
          marketing_opt_in?: boolean
          min_package_cents?: number
          moved_to_pipeline_at?: string | null
          redeemed_at?: string | null
          source?: string | null
          status?: string
          welcome_email_sent_at?: string | null
          welcome_email_status?: string | null
        }
        Update: {
          approx_event_date?: string | null
          code?: string
          created_at?: string
          credit_cents?: number
          deal_id?: string | null
          drawing_entry?: boolean
          drawing_quarter?: string | null
          email?: string
          event_timing?: string | null
          event_type?: string | null
          expires_on?: string
          first_name?: string
          found_queen?: boolean
          id?: string
          inquiry_id?: string | null
          inquiry_linked_at?: string | null
          marketing_opt_in?: boolean
          min_package_cents?: number
          moved_to_pipeline_at?: string | null
          redeemed_at?: string | null
          source?: string | null
          status?: string
          welcome_email_sent_at?: string | null
          welcome_email_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "find_the_lady_credits_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      find_the_queen_alt_entries: {
        Row: {
          created_at: string
          email: string
          first_name: string
          id: string
          note: string | null
          quarter: string
          received_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_name: string
          id?: string
          note?: string | null
          quarter: string
          received_on: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          note?: string | null
          quarter?: string
          received_on?: string
        }
        Relationships: []
      }
      find_the_queen_drawings: {
        Row: {
          entry_count: number
          id: string
          picked_at: string
          picked_by: string | null
          quarter: string
          winner_alt_entry_id: string | null
          winner_credit_id: string | null
          winner_email: string
          winner_kind: string
          winner_name: string
        }
        ComputedFields: never
        Insert: {
          entry_count: number
          id?: string
          picked_at?: string
          picked_by?: string | null
          quarter: string
          winner_alt_entry_id?: string | null
          winner_credit_id?: string | null
          winner_email: string
          winner_kind: string
          winner_name: string
        }
        Update: {
          entry_count?: number
          id?: string
          picked_at?: string
          picked_by?: string | null
          quarter?: string
          winner_alt_entry_id?: string | null
          winner_credit_id?: string | null
          winner_email?: string
          winner_kind?: string
          winner_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "find_the_queen_drawings_winner_alt_entry_id_fkey"
            columns: ["winner_alt_entry_id"]
            isOneToOne: false
            referencedRelation: "find_the_queen_alt_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "find_the_queen_drawings_winner_credit_id_fkey"
            columns: ["winner_credit_id"]
            isOneToOne: false
            referencedRelation: "find_the_lady_credits"
            referencedColumns: ["id"]
          },
        ]
      }
      find_the_queen_events: {
        Row: {
          created_at: string
          event: string
          id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: never
        }
        Update: {
          created_at?: string
          event?: string
          id?: never
        }
        Relationships: []
      }
      gallery_order: {
        Row: {
          ref: string
          sort_order: number
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ref: string
          sort_order?: number
          source: string
          updated_at?: string
        }
        Update: {
          ref?: string
          sort_order?: number
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      gallery_uploads: {
        Row: {
          created_at: string
          file_name: string | null
          id: string
          mime_type: string | null
          size_bytes: number | null
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name?: string | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          sort_order?: number
          storage_path: string
        }
        Update: {
          created_at?: string
          file_name?: string | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          sort_order?: number
          storage_path?: string
        }
        Relationships: []
      }
      inquiry_sequence_backup_20260926: {
        Row: {
          backed_up_at: string | null
          email: string | null
          followup_step: number | null
          id: string | null
          name: string | null
          nurture_step: number | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          email?: string | null
          followup_step?: number | null
          id?: string | null
          name?: string | null
          nurture_step?: number | null
        }
        Update: {
          backed_up_at?: string | null
          email?: string | null
          followup_step?: number | null
          id?: string | null
          name?: string | null
          nurture_step?: number | null
        }
        Relationships: []
      }
      lead_magnet_signups: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string | null
          source_page: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name?: string | null
          source_page?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          source_page?: string | null
        }
        Relationships: []
      }
      manual_outreach_log: {
        Row: {
          castle_preview_booked: boolean | null
          category: string
          concept_call_booked: boolean | null
          created_at: string | null
          email: string
          event_booked: boolean | null
          id: string
          notes: string | null
          replied: boolean | null
          revenue_dollars: number | null
          sent_date: string
        }
        ComputedFields: never
        Insert: {
          castle_preview_booked?: boolean | null
          category: string
          concept_call_booked?: boolean | null
          created_at?: string | null
          email: string
          event_booked?: boolean | null
          id?: string
          notes?: string | null
          replied?: boolean | null
          revenue_dollars?: number | null
          sent_date?: string
        }
        Update: {
          castle_preview_booked?: boolean | null
          category?: string
          concept_call_booked?: boolean | null
          created_at?: string | null
          email?: string
          event_booked?: boolean | null
          id?: string
          notes?: string | null
          replied?: boolean | null
          revenue_dollars?: number | null
          sent_date?: string
        }
        Relationships: []
      }
      newsletter_campaigns: {
        Row: {
          body_html: string
          body_preview: string | null
          campaign_type: string
          created_at: string
          drip_step: number | null
          id: string
          sent_count: number | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body_html: string
          body_preview?: string | null
          campaign_type?: string
          created_at?: string
          drip_step?: number | null
          id?: string
          sent_count?: number | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          body_html?: string
          body_preview?: string | null
          campaign_type?: string
          created_at?: string
          drip_step?: number | null
          id?: string
          sent_count?: number | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_clicks: {
        Row: {
          clicked_at: string
          contact_id: string
          contact_source: string
          drip_step: number
          id: string
          link_slug: string
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          contact_id: string
          contact_source?: string
          drip_step: number
          id?: string
          link_slug: string
        }
        Update: {
          clicked_at?: string
          contact_id?: string
          contact_source?: string
          drip_step?: number
          id?: string
          link_slug?: string
        }
        Relationships: []
      }
      newsletter_contacts: {
        Row: {
          city: string | null
          company: string | null
          created_at: string
          drip_campaign: string
          drip_started_at: string | null
          drip_step: number
          email: string
          engagement_status: string
          id: string
          last_emailed_at: string | null
          name: string | null
          optimal_send_hour: number | null
          phone: string | null
          reply_detected: boolean
          source: string | null
          subscribed: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          company?: string | null
          created_at?: string
          drip_campaign?: string
          drip_started_at?: string | null
          drip_step?: number
          email: string
          engagement_status?: string
          id?: string
          last_emailed_at?: string | null
          name?: string | null
          optimal_send_hour?: number | null
          phone?: string | null
          reply_detected?: boolean
          source?: string | null
          subscribed?: boolean
          updated_at?: string
        }
        Update: {
          city?: string | null
          company?: string | null
          created_at?: string
          drip_campaign?: string
          drip_started_at?: string | null
          drip_step?: number
          email?: string
          engagement_status?: string
          id?: string
          last_emailed_at?: string | null
          name?: string | null
          optimal_send_hour?: number | null
          phone?: string | null
          reply_detected?: boolean
          source?: string | null
          subscribed?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_opens: {
        Row: {
          ab_variant: string | null
          campaign_id: string | null
          contact_id: string
          contact_source: string
          drip_step: number
          id: string
          opened_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          ab_variant?: string | null
          campaign_id?: string | null
          contact_id: string
          contact_source?: string
          drip_step?: number
          id?: string
          opened_at?: string
          user_agent?: string | null
        }
        Update: {
          ab_variant?: string | null
          campaign_id?: string | null
          contact_id?: string
          contact_source?: string
          drip_step?: number
          id?: string
          opened_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_opens_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "newsletter_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_send_log: {
        Row: {
          ab_variant: string | null
          campaign_id: string
          contact_id: string
          id: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          ab_variant?: string | null
          campaign_id: string
          contact_id: string
          id?: string
          sent_at?: string
          status?: string
        }
        Update: {
          ab_variant?: string | null
          campaign_id?: string
          contact_id?: string
          id?: string
          sent_at?: string
          status?: string
        }
        Relationships: []
      }
      outreach_log: {
        Row: {
          action_type: string
          contact_email: string
          contact_name: string | null
          created_at: string
          id: string
          notes: string | null
          outcome: string | null
        }
        ComputedFields: never
        Insert: {
          action_type?: string
          contact_email: string
          contact_name?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          outcome?: string | null
        }
        Update: {
          action_type?: string
          contact_email?: string
          contact_name?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          outcome?: string | null
        }
        Relationships: []
      }
      personal_replies: {
        Row: {
          body: string | null
          created_at: string
          deal_id: string
          gmail_message_id: string | null
          gmail_thread_id: string | null
          id: string
          inquiry_id: string | null
          reply_type: string
          request_id: string
          sent_at: string | null
          status: string
          subject: string | null
          to_email: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          deal_id: string
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          inquiry_id?: string | null
          reply_type: string
          request_id: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          to_email: string
        }
        Update: {
          body?: string | null
          created_at?: string
          deal_id?: string
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          inquiry_id?: string | null
          reply_type?: string
          request_id?: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          to_email?: string
        }
        Relationships: []
      }
      proposal_views: {
        Row: {
          id: string
          proposal_id: string | null
          referrer: string | null
          user_agent: string | null
          venue_pitch_id: string | null
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          proposal_id?: string | null
          referrer?: string | null
          user_agent?: string | null
          venue_pitch_id?: string | null
          viewed_at?: string
        }
        Update: {
          id?: string
          proposal_id?: string | null
          referrer?: string | null
          user_agent?: string | null
          venue_pitch_id?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposal_views_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      proposals: {
        Row: {
          castle_invitation: boolean
          closing_attribution: string | null
          closing_quote: string | null
          created_at: string
          deal_id: string | null
          event_date: string
          event_type: string
          faqs: NonNullable<Json>
          first_name: string
          followup_paused: boolean
          followup_step: number
          gallery_photos: NonNullable<Json>
          hero_image: string
          hold_mode: string
          hold_until: string | null
          id: string
          intro_paragraph: string
          last_followup_at: string | null
          last_name: string
          letter_intro: string
          omit_photography: boolean
          recipient_email: string | null
          reviews: Json | null
          sent_at: string | null
          show_curtain: boolean | null
          show_table: boolean | null
          slug: string
          special_terms: string | null
          square_invoice_url: string | null
          template_v2: boolean
          tiers: NonNullable<Json>
          timeline: NonNullable<Json>
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          castle_invitation?: boolean
          closing_attribution?: string | null
          closing_quote?: string | null
          created_at?: string
          deal_id?: string | null
          event_date?: string
          event_type?: string
          faqs?: NonNullable<Json>
          first_name?: string
          followup_paused?: boolean
          followup_step?: number
          gallery_photos?: NonNullable<Json>
          hero_image?: string
          hold_mode?: string
          hold_until?: string | null
          id?: string
          intro_paragraph?: string
          last_followup_at?: string | null
          last_name?: string
          letter_intro?: string
          omit_photography?: boolean
          recipient_email?: string | null
          reviews?: Json | null
          sent_at?: string | null
          show_curtain?: boolean | null
          show_table?: boolean | null
          slug: string
          special_terms?: string | null
          square_invoice_url?: string | null
          template_v2?: boolean
          tiers?: NonNullable<Json>
          timeline?: NonNullable<Json>
          updated_at?: string
          venue?: string | null
        }
        Update: {
          castle_invitation?: boolean
          closing_attribution?: string | null
          closing_quote?: string | null
          created_at?: string
          deal_id?: string | null
          event_date?: string
          event_type?: string
          faqs?: NonNullable<Json>
          first_name?: string
          followup_paused?: boolean
          followup_step?: number
          gallery_photos?: NonNullable<Json>
          hero_image?: string
          hold_mode?: string
          hold_until?: string | null
          id?: string
          intro_paragraph?: string
          last_followup_at?: string | null
          last_name?: string
          letter_intro?: string
          omit_photography?: boolean
          recipient_email?: string | null
          reviews?: Json | null
          sent_at?: string | null
          show_curtain?: boolean | null
          show_table?: boolean | null
          slug?: string
          special_terms?: string | null
          square_invoice_url?: string | null
          template_v2?: boolean
          tiers?: NonNullable<Json>
          timeline?: NonNullable<Json>
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proposals_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          referred_email: string | null
          referred_event_details: string | null
          referred_name: string
          referrer_company: string | null
          referrer_email: string
          referrer_name: string
          reward_redeemed: boolean
          status: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          referred_email?: string | null
          referred_event_details?: string | null
          referred_name: string
          referrer_company?: string | null
          referrer_email: string
          referrer_name: string
          reward_redeemed?: boolean
          status?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          referred_email?: string | null
          referred_event_details?: string | null
          referred_name?: string
          referrer_company?: string | null
          referrer_email?: string
          referrer_name?: string
          reward_redeemed?: boolean
          status?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      scheduled_job_manifest: {
        Row: {
          added_at: string
          expected_schedule: string
          jobname: string
          purpose: string | null
          required: boolean
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          expected_schedule: string
          jobname: string
          purpose?: string | null
          required?: boolean
        }
        Update: {
          added_at?: string
          expected_schedule?: string
          jobname?: string
          purpose?: string | null
          required?: boolean
        }
        Relationships: []
      }
      seasonal_campaign_copy: {
        Row: {
          active: boolean
          campaign_key: string
          category: string
          created_at: string
          id: string
          paragraphs: NonNullable<Json>
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          campaign_key: string
          category: string
          created_at?: string
          id?: string
          paragraphs: NonNullable<Json>
          subject: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          campaign_key?: string
          category?: string
          created_at?: string
          id?: string
          paragraphs?: NonNullable<Json>
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      seasonal_campaign_schedule: {
        Row: {
          active: boolean
          campaign_key: string
          created_at: string
          ends_on: string
          min_days_since_any_seasonal_send: number | null
          min_days_since_prior_send: number | null
          requires_prior_campaign_key: string | null
          starts_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          campaign_key: string
          created_at?: string
          ends_on: string
          min_days_since_any_seasonal_send?: number | null
          min_days_since_prior_send?: number | null
          requires_prior_campaign_key?: string | null
          starts_on: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          campaign_key?: string
          created_at?: string
          ends_on?: string
          min_days_since_any_seasonal_send?: number | null
          min_days_since_prior_send?: number | null
          requires_prior_campaign_key?: string | null
          starts_on?: string
          updated_at?: string
        }
        Relationships: []
      }
      seasonal_campaign_sends: {
        Row: {
          campaign_key: string
          contact_id: string
          id: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign_key: string
          contact_id: string
          id?: string
          sent_at?: string
          status?: string
        }
        Update: {
          campaign_key?: string
          contact_id?: string
          id?: string
          sent_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "seasonal_campaign_sends_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "cold_email_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      signed_agreements: {
        Row: {
          agreement_text: string
          arrival_time: string | null
          client_email: string | null
          client_name: string
          created_at: string
          day_of_arrival_time: string | null
          day_of_contact_name: string | null
          day_of_contact_phone: string | null
          day_of_parking_notes: string | null
          deal_id: string | null
          event_date: string | null
          event_start_time: string | null
          event_type: string | null
          id: string
          invoice_sent_at: string | null
          performance_time: string | null
          proposal_id: string | null
          proposal_slug: string | null
          signed_at: string
          signer_ip: string | null
          tier_name: string
          tier_price: string | null
          user_agent: string | null
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_text: string
          arrival_time?: string | null
          client_email?: string | null
          client_name: string
          created_at?: string
          day_of_arrival_time?: string | null
          day_of_contact_name?: string | null
          day_of_contact_phone?: string | null
          day_of_parking_notes?: string | null
          deal_id?: string | null
          event_date?: string | null
          event_start_time?: string | null
          event_type?: string | null
          id?: string
          invoice_sent_at?: string | null
          performance_time?: string | null
          proposal_id?: string | null
          proposal_slug?: string | null
          signed_at?: string
          signer_ip?: string | null
          tier_name: string
          tier_price?: string | null
          user_agent?: string | null
          venue?: string | null
        }
        Update: {
          agreement_text?: string
          arrival_time?: string | null
          client_email?: string | null
          client_name?: string
          created_at?: string
          day_of_arrival_time?: string | null
          day_of_contact_name?: string | null
          day_of_contact_phone?: string | null
          day_of_parking_notes?: string | null
          deal_id?: string | null
          event_date?: string | null
          event_start_time?: string | null
          event_type?: string | null
          id?: string
          invoice_sent_at?: string | null
          performance_time?: string | null
          proposal_id?: string | null
          proposal_slug?: string | null
          signed_at?: string
          signer_ip?: string | null
          tier_name?: string
          tier_price?: string | null
          user_agent?: string | null
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signed_agreements_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signed_agreements_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      stats_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          expires_at: string
          id?: string
          payload: NonNullable<Json>
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          invoice_id: string | null
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          invoice_id?: string | null
          processed_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          invoice_id?: string | null
          processed_at?: string
        }
        Relationships: []
      }
      system_canary_log: {
        Row: {
          error: string | null
          id: string
          message_id: string | null
          ok: boolean
          ran_at: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          id?: string
          message_id?: string | null
          ok: boolean
          ran_at?: string
        }
        Update: {
          error?: string | null
          id?: string
          message_id?: string | null
          ok?: boolean
          ran_at?: string
        }
        Relationships: []
      }
      telegram_inquiry_alerts: {
        Row: {
          created_at: string
          deal_id: string | null
          dedupe_key: string
          inquiry_id: string | null
          sent_at: string | null
          status: string
          telegram_message_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_id?: string | null
          dedupe_key: string
          inquiry_id?: string | null
          sent_at?: string | null
          status?: string
          telegram_message_id?: number | null
        }
        Update: {
          created_at?: string
          deal_id?: string | null
          dedupe_key?: string
          inquiry_id?: string | null
          sent_at?: string | null
          status?: string
          telegram_message_id?: number | null
        }
        Relationships: []
      }
      unpause_audit_log: {
        Row: {
          action: string
          bounce_rate: number | null
          campaign_category: string
          contacts_affected: number | null
          created_at: string
          details: Json | null
          hard_bounce_rate: number | null
          id: string
          send_volume: number | null
          threshold_fired: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          bounce_rate?: number | null
          campaign_category: string
          contacts_affected?: number | null
          created_at?: string
          details?: Json | null
          hard_bounce_rate?: number | null
          id?: string
          send_volume?: number | null
          threshold_fired?: string | null
        }
        Update: {
          action?: string
          bounce_rate?: number | null
          campaign_category?: string
          contacts_affected?: number | null
          created_at?: string
          details?: Json | null
          hard_bounce_rate?: number | null
          id?: string
          send_volume?: number | null
          threshold_fired?: string | null
        }
        Relationships: []
      }
      venue_pitches: {
        Row: {
          case_study_attribution: string | null
          case_study_quote: string | null
          case_study_result: string | null
          closing_private_line: string
          created_at: string
          fee_dollars: number | null
          first_name: string | null
          gm_email: string | null
          gm_name: string
          hero_image: string
          hero_subhead: string
          id: string
          intro_paragraphs: NonNullable<Json>
          night_of_week: string | null
          nights_per_week: number
          pilot_weeks: number
          press_line: string | null
          room_detail: string | null
          scheduling_url: string | null
          sent_at: string | null
          session_hours: number
          slug: string
          submarket: string | null
          testimonials: NonNullable<Json>
          updated_at: string
          venue_name: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          case_study_attribution?: string | null
          case_study_quote?: string | null
          case_study_result?: string | null
          closing_private_line?: string
          created_at?: string
          fee_dollars?: number | null
          first_name?: string | null
          gm_email?: string | null
          gm_name?: string
          hero_image?: string
          hero_subhead?: string
          id?: string
          intro_paragraphs?: NonNullable<Json>
          night_of_week?: string | null
          nights_per_week?: number
          pilot_weeks?: number
          press_line?: string | null
          room_detail?: string | null
          scheduling_url?: string | null
          sent_at?: string | null
          session_hours?: number
          slug: string
          submarket?: string | null
          testimonials?: NonNullable<Json>
          updated_at?: string
          venue_name?: string
          video_url?: string | null
        }
        Update: {
          case_study_attribution?: string | null
          case_study_quote?: string | null
          case_study_result?: string | null
          closing_private_line?: string
          created_at?: string
          fee_dollars?: number | null
          first_name?: string | null
          gm_email?: string | null
          gm_name?: string
          hero_image?: string
          hero_subhead?: string
          id?: string
          intro_paragraphs?: NonNullable<Json>
          night_of_week?: string | null
          nights_per_week?: number
          pilot_weeks?: number
          press_line?: string | null
          room_detail?: string | null
          scheduling_url?: string | null
          sent_at?: string | null
          session_hours?: number
          slug?: string
          submarket?: string | null
          testimonials?: NonNullable<Json>
          updated_at?: string
          venue_name?: string
          video_url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      deals_awaiting_reply: { Args: Record<PropertyKey, never>; Returns: Json }
      get_resident_opens_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      parse_price_cents: { Args: { p: string }; Returns: number }
      resolve_proposal_deal: {
        Args: { p_proposal_id: string; p_slug: string }
        Returns: string
      }
      stop_inquiry_sequence: {
        Args: { p_email: string; p_reason: string }
        Returns: undefined
      }
      system_health: { Args: Record<PropertyKey, never>; Returns: Json }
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
    Enums: {},
  },
} as const
