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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ad_bookings: {
        Row: {
          campaign_id: string
          created_at: string
          end_date: string
          id: string
          page: string
          price_amount_mad: number | null
          price_currency: string
          slot: string
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          end_date: string
          id?: string
          page: string
          price_amount_mad?: number | null
          price_currency?: string
          slot?: string
          start_date: string
          status?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          end_date?: string
          id?: string
          page?: string
          price_amount_mad?: number | null
          price_currency?: string
          slot?: string
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_bookings_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_campaigns: {
        Row: {
          advertiser_id: string
          banner_desktop_url: string | null
          banner_mobile_url: string | null
          created_at: string
          currency: string | null
          description: string | null
          duration_days: number
          end_date: string
          fixed_total: number | null
          id: string
          package_id: string | null
          payment_method: string | null
          payment_proof_url: string | null
          payment_status: string
          price_amount_mad: number | null
          price_currency: string
          slot: string
          start_date: string
          status: string
          target_url: string
          title: string
          total_clicks: number
          total_impressions: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advertiser_id?: string
          banner_desktop_url?: string | null
          banner_mobile_url?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          duration_days?: number
          end_date: string
          fixed_total?: number | null
          id?: string
          package_id?: string | null
          payment_method?: string | null
          payment_proof_url?: string | null
          payment_status?: string
          price_amount_mad?: number | null
          price_currency?: string
          slot?: string
          start_date: string
          status?: string
          target_url: string
          title: string
          total_clicks?: number
          total_impressions?: number
          updated_at?: string
        }
        Update: {
          advertiser_id?: string
          banner_desktop_url?: string | null
          banner_mobile_url?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          duration_days?: number
          end_date?: string
          fixed_total?: number | null
          id?: string
          package_id?: string | null
          payment_method?: string | null
          payment_proof_url?: string | null
          payment_status?: string
          price_amount_mad?: number | null
          price_currency?: string
          slot?: string
          start_date?: string
          status?: string
          target_url?: string
          title?: string
          total_clicks?: number
          total_impressions?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_campaigns_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "ad_pricing_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_events: {
        Row: {
          booking_id: string | null
          campaign_id: string
          created_at: string
          event_type: string
          id: string
          ip_address: string | null
          page: string
          slot: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          campaign_id: string
          created_at?: string
          event_type: string
          id?: string
          ip_address?: string | null
          page: string
          slot: string
          user_agent?: string | null
        }
        Update: {
          booking_id?: string | null
          campaign_id?: string
          created_at?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          page?: string
          slot?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "ad_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_payment_submissions: {
        Row: {
          admin_note: string | null
          advertiser_id: string
          amount_mad: number
          campaign_id: string
          created_at: string
          id: string
          payment_method: string
          payment_reference: string | null
          proof_path: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          advertiser_id: string
          amount_mad: number
          campaign_id: string
          created_at?: string
          id?: string
          payment_method: string
          payment_reference?: string | null
          proof_path: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          admin_note?: string | null
          advertiser_id?: string
          amount_mad?: number
          campaign_id?: string
          created_at?: string
          id?: string
          payment_method?: string
          payment_reference?: string | null
          proof_path?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_payment_submissions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_pricing_packages: {
        Row: {
          code: string
          created_at: string
          description_ar: string | null
          description_fr: string | null
          duration_days: number
          id: string
          is_active: boolean
          name_ar: string
          name_fr: string
          price_mad: number
          slot: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          duration_days: number
          id?: string
          is_active?: boolean
          name_ar: string
          name_fr: string
          price_mad: number
          slot: string
        }
        Update: {
          code?: string
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          duration_days?: number
          id?: string
          is_active?: boolean
          name_ar?: string
          name_fr?: string
          price_mad?: number
          slot?: string
        }
        Relationships: []
      }
      ads: {
        Row: {
          advertiser_id: string | null
          clicks: number
          created_at: string
          end_date: string
          id: string
          image_url: string
          impressions: number
          is_active: boolean
          link_url: string
          placement: string
          start_date: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advertiser_id?: string | null
          clicks?: number
          created_at?: string
          end_date: string
          id?: string
          image_url: string
          impressions?: number
          is_active?: boolean
          link_url: string
          placement?: string
          start_date: string
          title: string
          updated_at?: string
        }
        Update: {
          advertiser_id?: string | null
          clicks?: number
          created_at?: string
          end_date?: string
          id?: string
          image_url?: string
          impressions?: number
          is_active?: boolean
          link_url?: string
          placement?: string
          start_date?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      adsense_units: {
        Row: {
          client_id: string
          created_at: string
          id: string
          is_active: boolean
          page: string
          slot: string
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          page: string
          slot?: string
          unit_id: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          page?: string
          slot?: string
          unit_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      banner_slots: {
        Row: {
          created_at: string
          desktop_sizes: string[]
          id: string
          is_active: boolean
          mobile_sizes: string[]
          page: string
          sales_enabled: boolean
          slot: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          desktop_sizes?: string[]
          id?: string
          is_active?: boolean
          mobile_sizes?: string[]
          page: string
          sales_enabled?: boolean
          slot?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          desktop_sizes?: string[]
          id?: string
          is_active?: boolean
          mobile_sizes?: string[]
          page?: string
          sales_enabled?: boolean
          slot?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      catalog_import_candidates: {
        Row: {
          approved_for_publication_at: string | null
          candidate_data: NonNullable<Json>
          candidate_type: string
          consent_required: boolean
          consent_status: string
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          id: string
          media_manifest: NonNullable<Json>
          prospect_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          source_name: string | null
          source_rights_notes: string | null
          source_rights_status: string
          source_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_for_publication_at?: string | null
          candidate_data?: NonNullable<Json>
          candidate_type: string
          consent_required?: boolean
          consent_status?: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          id?: string
          media_manifest?: NonNullable<Json>
          prospect_id?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_name?: string | null
          source_rights_notes?: string | null
          source_rights_status?: string
          source_url: string
          updated_at?: string
        }
        Update: {
          approved_for_publication_at?: string | null
          candidate_data?: NonNullable<Json>
          candidate_type?: string
          consent_required?: boolean
          consent_status?: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          id?: string
          media_manifest?: NonNullable<Json>
          prospect_id?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_name?: string | null
          source_rights_notes?: string | null
          source_rights_status?: string
          source_url?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_import_candidates_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "merchant_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name_ar: string
          name_fr: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name_ar: string
          name_fr: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name_ar?: string
          name_fr?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          lat: number | null
          lng: number | null
          name_ar: string
          name_fr: string
          region_ar: string | null
          region_fr: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          lat?: number | null
          lng?: number | null
          name_ar: string
          name_fr: string
          region_ar?: string | null
          region_fr?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          lat?: number | null
          lng?: number | null
          name_ar?: string
          name_fr?: string
          region_ar?: string | null
          region_fr?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      commercial_ad_payment_instructions: {
        Row: {
          bank_name: string
          beneficiary_name: string
          iban: string | null
          id: boolean
          instructions_ar: string | null
          instructions_fr: string | null
          is_enabled: boolean
          rib: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_name?: string
          beneficiary_name?: string
          iban?: string | null
          id?: boolean
          instructions_ar?: string | null
          instructions_fr?: string | null
          is_enabled?: boolean
          rib?: string
          updated_at?: string
        }
        Update: {
          bank_name?: string
          beneficiary_name?: string
          iban?: string | null
          id?: boolean
          instructions_ar?: string | null
          instructions_fr?: string | null
          is_enabled?: boolean
          rib?: string
          updated_at?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      influencers: {
        Row: {
          bio: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          engagement_rate: number | null
          followers_count: number | null
          id: string
          is_active: boolean
          is_verified: boolean
          location: string | null
          name: string
          niche: string | null
          platform: string | null
          profile_url: string | null
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          engagement_rate?: number | null
          followers_count?: number | null
          id?: string
          is_active?: boolean
          is_verified?: boolean
          location?: string | null
          name: string
          niche?: string | null
          platform?: string | null
          profile_url?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          bio?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          engagement_rate?: number | null
          followers_count?: number | null
          id?: string
          is_active?: boolean
          is_verified?: boolean
          location?: string | null
          name?: string
          niche?: string | null
          platform?: string | null
          profile_url?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      item_images: {
        Row: {
          alt_text_ar: string | null
          alt_text_fr: string | null
          created_at: string
          id: string
          image_url: string
          item_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url: string
          item_id: string
          sort_order?: number
        }
        Update: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url?: string
          item_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "item_images_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      item_parts: {
        Row: {
          created_at: string
          id: string
          item_id: string
          part: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          part: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          part?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_parts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          brand: string | null
          city_id: string | null
          computer_details: Json | null
          condition: string
          created_at: string
          currency: string
          description_ar: string | null
          description_fr: string | null
          details: NonNullable<Json>
          expired_at: string | null
          expires_at: string | null
          gaming_details: NonNullable<Json>
          id: string
          is_demo: boolean
          item_type: string
          low_stock_threshold: number
          meta_description: string | null
          meta_title: string | null
          model: string | null
          model_key: string
          neighborhood_custom: string | null
          neighborhood_id: string | null
          phone: string | null
          phone_clicks: number
          phone_details: NonNullable<Json>
          price: number | null
          price_text: string | null
          published_at: string | null
          renewal_count: number
          sku: string | null
          slug: string
          status: string
          stock_quantity: number | null
          store_id: string
          title_ar: string
          title_fr: string
          updated_at: string
          view_count: number
          whatsapp: string | null
          whatsapp_clicks: number
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          city_id?: string | null
          computer_details?: Json | null
          condition: string
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_fr?: string | null
          details?: NonNullable<Json>
          expired_at?: string | null
          expires_at?: string | null
          gaming_details?: NonNullable<Json>
          id?: string
          is_demo?: boolean
          item_type: string
          low_stock_threshold?: number
          meta_description?: string | null
          meta_title?: string | null
          model?: string | null
          model_key?: string
          neighborhood_custom?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          phone_details?: NonNullable<Json>
          price?: number | null
          price_text?: string | null
          published_at?: string | null
          renewal_count?: number
          sku?: string | null
          slug: string
          status?: string
          stock_quantity?: number | null
          store_id: string
          title_ar: string
          title_fr: string
          updated_at?: string
          view_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
        }
        Update: {
          brand?: string | null
          city_id?: string | null
          computer_details?: Json | null
          condition?: string
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_fr?: string | null
          details?: NonNullable<Json>
          expired_at?: string | null
          expires_at?: string | null
          gaming_details?: NonNullable<Json>
          id?: string
          is_demo?: boolean
          item_type?: string
          low_stock_threshold?: number
          meta_description?: string | null
          meta_title?: string | null
          model?: string | null
          model_key?: string
          neighborhood_custom?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          phone_details?: NonNullable<Json>
          price?: number | null
          price_text?: string | null
          published_at?: string | null
          renewal_count?: number
          sku?: string | null
          slug?: string
          status?: string
          stock_quantity?: number | null
          store_id?: string
          title_ar?: string
          title_fr?: string
          updated_at?: string
          view_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
        }
        Relationships: [
          {
            foreignKeyName: "items_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_seller_avatars"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          cover_note: string | null
          created_at: string
          id: string
          job_id: string
          status: string
          technician_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_note?: string | null
          created_at?: string
          id?: string
          job_id: string
          status?: string
          technician_id?: string
          updated_at?: string
        }
        Update: {
          cover_note?: string | null
          created_at?: string
          id?: string
          job_id?: string
          status?: string
          technician_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "job_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      job_listings: {
        Row: {
          city: string | null
          created_at: string
          creator_id: string
          description: string | null
          id: string
          location: string | null
          payment_amount: number | null
          payment_type: string | null
          required_skills: string[]
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          creator_id?: string
          description?: string | null
          id?: string
          location?: string | null
          payment_amount?: number | null
          payment_type?: string | null
          required_skills?: string[]
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          creator_id?: string
          description?: string | null
          id?: string
          location?: string | null
          payment_amount?: number | null
          payment_type?: string | null
          required_skills?: string[]
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      listing_images: {
        Row: {
          alt_text_ar: string | null
          alt_text_fr: string | null
          created_at: string
          id: string
          image_url: string
          listing_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url: string
          listing_id: string
          sort_order?: number
        }
        Update: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url?: string
          listing_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "listing_images_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          brand: string | null
          category_id: string | null
          city_id: string | null
          condition: string | null
          created_at: string
          currency: string
          description_ar: string | null
          description_fr: string | null
          id: string
          is_demo: boolean
          is_featured: boolean
          meta_description: string | null
          meta_title: string | null
          model: string | null
          neighborhood_id: string | null
          phone: string | null
          phone_clicks: number
          phone_details: Json | null
          price: number | null
          slug: string
          status: string
          title_ar: string
          title_fr: string
          updated_at: string
          user_id: string
          view_count: number
          whatsapp: string | null
          whatsapp_clicks: number
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          category_id?: string | null
          city_id?: string | null
          condition?: string | null
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_fr?: string | null
          id?: string
          is_demo?: boolean
          is_featured?: boolean
          meta_description?: string | null
          meta_title?: string | null
          model?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          phone_details?: Json | null
          price?: number | null
          slug: string
          status?: string
          title_ar: string
          title_fr: string
          updated_at?: string
          user_id?: string
          view_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
        }
        Update: {
          brand?: string | null
          category_id?: string | null
          city_id?: string | null
          condition?: string | null
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_fr?: string | null
          id?: string
          is_demo?: boolean
          is_featured?: boolean
          meta_description?: string | null
          meta_title?: string | null
          model?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          phone_details?: Json | null
          price?: number | null
          slug?: string
          status?: string
          title_ar?: string
          title_fr?: string
          updated_at?: string
          user_id?: string
          view_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
        ]
      }
      media_review_submissions: {
        Row: {
          created_at: string
          entity_id: string | null
          id: string
          media_type: string
          mime_type: string
          published_url: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          id?: string
          media_type: string
          mime_type: string
          published_url?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          id?: string
          media_type?: string
          mime_type?: string
          published_url?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      merchant_prospects: {
        Row: {
          account_status: string
          business_name: string
          business_type: string
          city: string | null
          consent_recorded_at: string | null
          consent_status: string
          consent_text: string | null
          consent_text_version: string | null
          contact_channel: string
          created_at: string
          created_by: string | null
          id: string
          invited_at: string | null
          invited_user_id: string | null
          linked_store_id: string | null
          notes: string | null
          outreach_status: string
          owner_email: string | null
          preview_expires_at: string | null
          preview_shared_at: string | null
          preview_status: string
          preview_token_hash: string | null
          public_contact: string | null
          source_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          business_name: string
          business_type: string
          city?: string | null
          consent_recorded_at?: string | null
          consent_status?: string
          consent_text?: string | null
          consent_text_version?: string | null
          contact_channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          invited_at?: string | null
          invited_user_id?: string | null
          linked_store_id?: string | null
          notes?: string | null
          outreach_status?: string
          owner_email?: string | null
          preview_expires_at?: string | null
          preview_shared_at?: string | null
          preview_status?: string
          preview_token_hash?: string | null
          public_contact?: string | null
          source_url?: string | null
          updated_at?: string
        }
        Update: {
          account_status?: string
          business_name?: string
          business_type?: string
          city?: string | null
          consent_recorded_at?: string | null
          consent_status?: string
          consent_text?: string | null
          consent_text_version?: string | null
          contact_channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          invited_at?: string | null
          invited_user_id?: string | null
          linked_store_id?: string | null
          notes?: string | null
          outreach_status?: string
          owner_email?: string | null
          preview_expires_at?: string | null
          preview_shared_at?: string | null
          preview_status?: string
          preview_token_hash?: string | null
          public_contact?: string | null
          source_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_prospects_linked_store_id_fkey"
            columns: ["linked_store_id"]
            isOneToOne: false
            referencedRelation: "public_seller_avatars"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "merchant_prospects_linked_store_id_fkey"
            columns: ["linked_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          is_read: boolean
          receiver_id: string
          related_to_id: string | null
          related_to_type: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          receiver_id: string
          related_to_id?: string | null
          related_to_type?: string | null
          sender_id?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          receiver_id?: string
          related_to_id?: string | null
          related_to_type?: string | null
          sender_id?: string
        }
        Relationships: []
      }
      neighborhoods: {
        Row: {
          city_id: string
          created_at: string
          created_by: string | null
          id: string
          is_verified: boolean
          name: string
          name_ar: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_verified?: boolean
          name: string
          name_ar?: string | null
          slug: string
        }
        Update: {
          city_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_verified?: boolean
          name?: string
          name_ar?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "neighborhoods_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          channel: string
          created_at: string
          id: string
          is_read: boolean
          message: string
          related_id: string | null
          scheduled_for: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          related_id?: string | null
          scheduled_for?: string | null
          title: string
          type?: string
          user_id?: string
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          related_id?: string | null
          scheduled_for?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      part_requests: {
        Row: {
          brand: string | null
          city_id: string | null
          created_at: string
          id: string
          model: string
          model_key: string
          notes: string | null
          part: string
          phone: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          city_id?: string | null
          created_at?: string
          id?: string
          model: string
          model_key?: string
          notes?: string | null
          part: string
          phone: string
          status?: string
          user_id?: string
        }
        Update: {
          brand?: string | null
          city_id?: string | null
          created_at?: string
          id?: string
          model?: string
          model_key?: string
          notes?: string | null
          part?: string
          phone?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "part_requests_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          city: string | null
          city_id: string | null
          created_at: string
          description: string | null
          display_name: string | null
          email: string | null
          full_name: string | null
          id: string
          is_active: boolean
          is_admin: boolean
          is_verified: boolean
          neighborhood_id: string | null
          phone: string | null
          role: string
          shop_name: string | null
          store_id: string | null
          subscription_type: string | null
          updated_at: string
          user_type: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          city?: string | null
          city_id?: string | null
          created_at?: string
          description?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_active?: boolean
          is_admin?: boolean
          is_verified?: boolean
          neighborhood_id?: string | null
          phone?: string | null
          role?: string
          shop_name?: string | null
          store_id?: string | null
          subscription_type?: string | null
          updated_at?: string
          user_type?: string | null
          whatsapp?: string | null
        }
        Update: {
          avatar_url?: string | null
          city?: string | null
          city_id?: string | null
          created_at?: string
          description?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_active?: boolean
          is_admin?: boolean
          is_verified?: boolean
          neighborhood_id?: string | null
          phone?: string | null
          role?: string
          shop_name?: string | null
          store_id?: string | null
          subscription_type?: string | null
          updated_at?: string
          user_type?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_services: {
        Row: {
          city_id: string | null
          created_at: string
          description_ar: string | null
          description_fr: string | null
          device_types: string[]
          estimated_duration: string | null
          id: string
          is_demo: boolean
          neighborhood_custom: string | null
          neighborhood_id: string | null
          phone: string | null
          phone_clicks: number
          price: number | null
          price_on_request: boolean
          service_name_ar: string
          service_name_fr: string
          slug: string
          status: string
          store_id: string
          updated_at: string
          view_count: number
          whatsapp: string | null
          whatsapp_clicks: number
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          device_types?: string[]
          estimated_duration?: string | null
          id?: string
          is_demo?: boolean
          neighborhood_custom?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          price?: number | null
          price_on_request?: boolean
          service_name_ar: string
          service_name_fr: string
          slug: string
          status?: string
          store_id: string
          updated_at?: string
          view_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
        }
        Update: {
          city_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          device_types?: string[]
          estimated_duration?: string | null
          id?: string
          is_demo?: boolean
          neighborhood_custom?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          price?: number | null
          price_on_request?: boolean
          service_name_ar?: string
          service_name_fr?: string
          slug?: string
          status?: string
          store_id?: string
          updated_at?: string
          view_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
        }
        Relationships: [
          {
            foreignKeyName: "repair_services_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_services_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_services_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_seller_avatars"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "repair_services_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_shops: {
        Row: {
          address_ar: string | null
          address_fr: string | null
          city_id: string | null
          created_at: string
          description_ar: string | null
          description_fr: string | null
          directory_last_checked_at: string | null
          directory_notice: string | null
          directory_source_url: string | null
          directory_verification_status: string
          id: string
          is_demo: boolean
          lat: number | null
          lng: number | null
          meta_description: string | null
          meta_title: string | null
          name_ar: string
          name_fr: string
          neighborhood_id: string | null
          phone: string | null
          phone_clicks: number
          slug: string
          specialties: string[]
          status: string
          updated_at: string
          user_id: string | null
          view_count: number
          website: string | null
          whatsapp: string | null
          whatsapp_clicks: number
          working_hours: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          address_ar?: string | null
          address_fr?: string | null
          city_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          directory_last_checked_at?: string | null
          directory_notice?: string | null
          directory_source_url?: string | null
          directory_verification_status?: string
          id?: string
          is_demo?: boolean
          lat?: number | null
          lng?: number | null
          meta_description?: string | null
          meta_title?: string | null
          name_ar: string
          name_fr: string
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          slug: string
          specialties?: string[]
          status?: string
          updated_at?: string
          user_id?: string | null
          view_count?: number
          website?: string | null
          whatsapp?: string | null
          whatsapp_clicks?: number
          working_hours?: NonNullable<Json>
        }
        Update: {
          address_ar?: string | null
          address_fr?: string | null
          city_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          directory_last_checked_at?: string | null
          directory_notice?: string | null
          directory_source_url?: string | null
          directory_verification_status?: string
          id?: string
          is_demo?: boolean
          lat?: number | null
          lng?: number | null
          meta_description?: string | null
          meta_title?: string | null
          name_ar?: string
          name_fr?: string
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          slug?: string
          specialties?: string[]
          status?: string
          updated_at?: string
          user_id?: string | null
          view_count?: number
          website?: string | null
          whatsapp?: string | null
          whatsapp_clicks?: number
          working_hours?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "repair_shops_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_shops_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          admin_notes: string | null
          created_at: string
          description: string | null
          id: string
          reason: string
          reported_id: string
          reported_type: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          description?: string | null
          id?: string
          reason: string
          reported_id: string
          reported_type: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          description?: string | null
          id?: string
          reason?: string
          reported_id?: string
          reported_type?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          is_visible: boolean
          rating: number
          target_id: string
          target_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          is_visible?: boolean
          rating: number
          target_id: string
          target_type: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          is_visible?: boolean
          rating?: number
          target_id?: string
          target_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shop_images: {
        Row: {
          alt_text_ar: string | null
          alt_text_fr: string | null
          created_at: string
          id: string
          image_url: string
          is_cover: boolean
          shop_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url: string
          is_cover?: boolean
          shop_id: string
          sort_order?: number
        }
        Update: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url?: string
          is_cover?: boolean
          shop_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_images_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "repair_shops"
            referencedColumns: ["id"]
          },
        ]
      }
      store_branches: {
        Row: {
          address_ar: string | null
          address_fr: string | null
          city_id: string | null
          created_at: string
          id: string
          is_active: boolean
          name_ar: string
          name_fr: string
          phone: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_ar?: string | null
          address_fr?: string | null
          city_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar: string
          name_fr: string
          phone?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          address_ar?: string | null
          address_fr?: string | null
          city_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar?: string
          name_fr?: string
          phone?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_branches_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_branches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_seller_avatars"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_branches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_images: {
        Row: {
          alt_text_ar: string | null
          alt_text_fr: string | null
          created_at: string
          id: string
          image_url: string
          is_cover: boolean
          sort_order: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url: string
          is_cover?: boolean
          sort_order?: number
          store_id: string
        }
        Update: {
          alt_text_ar?: string | null
          alt_text_fr?: string | null
          created_at?: string
          id?: string
          image_url?: string
          is_cover?: boolean
          sort_order?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_images_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_seller_avatars"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_images_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          rating: number
          reviewer_name: string
          reviewer_phone: string | null
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          reviewer_name: string
          reviewer_phone?: string | null
          status?: string
          store_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          reviewer_name?: string
          reviewer_phone?: string | null
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_reviews_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_seller_avatars"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_reviews_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          address_ar: string | null
          address_fr: string | null
          city_id: string | null
          created_at: string
          description_ar: string | null
          description_fr: string | null
          directory_last_checked_at: string | null
          directory_notice: string | null
          directory_source_url: string | null
          directory_verification_status: string
          email: string | null
          emergency_service: boolean
          id: string
          is_demo: boolean
          lat: number | null
          lng: number | null
          meta_description: string | null
          meta_title: string | null
          name_ar: string
          name_fr: string
          neighborhood_custom: string | null
          neighborhood_id: string | null
          phone: string | null
          phone_clicks: number
          rating_avg: number
          rating_count: number
          slug: string
          status: string
          store_type: string
          updated_at: string
          user_id: string | null
          view_count: number
          website: string | null
          whatsapp: string | null
          whatsapp_clicks: number
          working_days: string[]
          working_hours: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          address_ar?: string | null
          address_fr?: string | null
          city_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          directory_last_checked_at?: string | null
          directory_notice?: string | null
          directory_source_url?: string | null
          directory_verification_status?: string
          email?: string | null
          emergency_service?: boolean
          id?: string
          is_demo?: boolean
          lat?: number | null
          lng?: number | null
          meta_description?: string | null
          meta_title?: string | null
          name_ar: string
          name_fr: string
          neighborhood_custom?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          rating_avg?: number
          rating_count?: number
          slug: string
          status?: string
          store_type?: string
          updated_at?: string
          user_id?: string | null
          view_count?: number
          website?: string | null
          whatsapp?: string | null
          whatsapp_clicks?: number
          working_days?: string[]
          working_hours?: NonNullable<Json>
        }
        Update: {
          address_ar?: string | null
          address_fr?: string | null
          city_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_fr?: string | null
          directory_last_checked_at?: string | null
          directory_notice?: string | null
          directory_source_url?: string | null
          directory_verification_status?: string
          email?: string | null
          emergency_service?: boolean
          id?: string
          is_demo?: boolean
          lat?: number | null
          lng?: number | null
          meta_description?: string | null
          meta_title?: string | null
          name_ar?: string
          name_fr?: string
          neighborhood_custom?: string | null
          neighborhood_id?: string | null
          phone?: string | null
          phone_clicks?: number
          rating_avg?: number
          rating_count?: number
          slug?: string
          status?: string
          store_type?: string
          updated_at?: string
          user_id?: string | null
          view_count?: number
          website?: string | null
          whatsapp?: string | null
          whatsapp_clicks?: number
          working_days?: string[]
          working_hours?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "stores_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          advanced_analytics_enabled: boolean
          analytics_enabled: boolean
          created_at: string
          eligible_user_types: string[]
          features_ar: string[]
          features_fr: string[]
          id: string
          inventory_enabled: boolean
          is_active: boolean
          max_active_items: number
          max_branches: number
          monthly_price_mad: number
          name_ar: string
          name_fr: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advanced_analytics_enabled?: boolean
          analytics_enabled?: boolean
          created_at?: string
          eligible_user_types?: string[]
          features_ar?: string[]
          features_fr?: string[]
          id: string
          inventory_enabled?: boolean
          is_active?: boolean
          max_active_items?: number
          max_branches?: number
          monthly_price_mad: number
          name_ar: string
          name_fr: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          advanced_analytics_enabled?: boolean
          analytics_enabled?: boolean
          created_at?: string
          eligible_user_types?: string[]
          features_ar?: string[]
          features_fr?: string[]
          id?: string
          inventory_enabled?: boolean
          is_active?: boolean
          max_active_items?: number
          max_branches?: number
          monthly_price_mad?: number
          name_ar?: string
          name_fr?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscription_requests: {
        Row: {
          admin_note: string | null
          final_reviewed_at: string | null
          id: string
          payment_confirmed: boolean
          payment_proof_path: string | null
          payment_reference: string | null
          payment_submitted_at: string | null
          plan_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          final_reviewed_at?: string | null
          id?: string
          payment_confirmed?: boolean
          payment_proof_path?: string | null
          payment_reference?: string | null
          payment_submitted_at?: string | null
          plan_id: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
          user_type: string
        }
        Update: {
          admin_note?: string | null
          final_reviewed_at?: string | null
          id?: string
          payment_confirmed?: boolean
          payment_proof_path?: string | null
          payment_reference?: string | null
          payment_submitted_at?: string | null
          plan_id?: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
          user_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_requests_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          end_date: string | null
          expires_at: string | null
          id: string
          payment_method: string | null
          plan_id: string
          plan_type: string
          start_date: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date?: string | null
          expires_at?: string | null
          id?: string
          payment_method?: string | null
          plan_id?: string
          plan_type?: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          end_date?: string | null
          expires_at?: string | null
          id?: string
          payment_method?: string | null
          plan_id?: string
          plan_type?: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_feedback: {
        Row: {
          category: string
          created_at: string
          email: string | null
          id: string
          message: string
          page_url: string | null
          screenshot_url: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          email?: string | null
          id?: string
          message: string
          page_url?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          page_url?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      public_seller_avatars: {
        Row: {
          avatar_url: string | null
          store_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_list_user_storage_objects: {
        Args: { p_user_id: string }
        Returns: {
          bucket_id: string
          name: string
        }[]
      }
      admin_review_commercial_ad_campaign: {
        Args: { p_action: string; p_admin_note?: string; p_campaign_id: string }
        Returns: undefined
      }
      bump_counter: {
        Args: { p_id: string; p_table: string; p_type: string }
        Returns: undefined
      }
      delete_user_account: { Args: { p_user_id: string }; Returns: undefined }
      expire_stale_items: { Args: Record<PropertyKey, never>; Returns: number }
      finalize_subscription_request: {
        Args: {
          p_admin_note?: string
          p_decision: string
          p_request_id: string
        }
        Returns: undefined
      }
      get_homepage_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      get_store_item_counts: { Args: { p_store_ids: string[] }; Returns: Json }
      increment_ad_click: { Args: { p_ad_id: string }; Returns: undefined }
      increment_ad_impression: { Args: { p_ad_id: string }; Returns: undefined }
      increment_counter: {
        Args: { p_column_name: string; p_row_id: string; p_table_name: string }
        Returns: undefined
      }
      increment_item_counter: {
        Args: { p_counter_type: string; p_item_id: string }
        Returns: undefined
      }
      increment_listing_view: {
        Args: { p_listing_id: string }
        Returns: undefined
      }
      increment_service_counter: {
        Args: { p_counter_type: string; p_service_id: string }
        Returns: undefined
      }
      increment_shop_counter: {
        Args: { p_counter_type: string; p_shop_id: string }
        Returns: undefined
      }
      increment_store_counter: {
        Args: { p_counter_type: string; p_store_id: string }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      normalize_model_key: { Args: { p: string }; Returns: string }
      owns_store: { Args: { target_store_id: string }; Returns: boolean }
      part_label: { Args: { p: string }; Returns: string }
      record_merchant_preview_consent: {
        Args: { p_action: string; p_token_hash: string }
        Returns: Json
      }
      review_subscription_request: {
        Args: {
          p_admin_note?: string
          p_decision: string
          p_request_id: string
        }
        Returns: undefined
      }
      slugify: { Args: { p_text: string }; Returns: string }
      submit_commercial_ad_booking: {
        Args: {
          p_banner_desktop_url: string
          p_banner_mobile_url: string
          p_booking_id: string
          p_campaign_id: string
          p_description: string
          p_end_date: string
          p_fixed_total: number
          p_page: string
          p_payment_proof_path: string
          p_slot: string
          p_start_date: string
          p_target_url: string
          p_title: string
        }
        Returns: string
      }
      submit_commercial_ad_payment_proof: {
        Args: {
          p_campaign_id: string
          p_payment_method: string
          p_payment_proof_path: string
          p_payment_reference: string
        }
        Returns: string
      }
      submit_subscription_payment: {
        Args: {
          p_payment_proof_path: string
          p_payment_reference: string
          p_request_id: string
        }
        Returns: undefined
      }
      unique_slug: {
        Args: { p_base: string; p_table: string }
        Returns: string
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
