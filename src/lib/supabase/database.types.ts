export type StaffRole = "recruiter" | "admin" | "super_admin";
export type WorkMode = "onsite" | "hybrid" | "remote";
export type JobType = "full_time" | "part_time" | "contract" | "internship";
export type JobStatus = "draft" | "published" | "closed" | "archived";
export type SalaryPeriod = "year" | "month" | "hour";
export type NotificationType =
  "application_submitted" | "status_changed" | "application_removed";
export type ApplicationStatus =
  | "new"
  | "reviewed"
  | "shortlisted"
  | "interview"
  | "offered"
  | "hired"
  | "rejected";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      domains: {
        Row: {
          id: string;
          name: string;
          slug: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      staff: {
        Row: {
          id: string;
          user_id: string;
          role: StaffRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          role: StaffRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          role?: StaffRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          phone: string | null;
          email: string;
          domain_id: string | null;
          expected_salary: number | null;
          salary_currency: string;
          salary_period: SalaryPeriod;
          experience_years: number;
          qualification: string | null;
          resume_path: string | null;
          resume_updated_at: string | null;
          consent_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          phone?: string | null;
          email: string;
          domain_id?: string | null;
          expected_salary?: number | null;
          salary_currency?: string;
          salary_period?: SalaryPeriod;
          experience_years?: number;
          qualification?: string | null;
          resume_path?: string | null;
          resume_updated_at?: string | null;
          consent_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          phone?: string | null;
          email?: string;
          domain_id?: string | null;
          expected_salary?: number | null;
          salary_currency?: string;
          salary_period?: SalaryPeriod;
          experience_years?: number;
          qualification?: string | null;
          resume_path?: string | null;
          resume_updated_at?: string | null;
          consent_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_domain_id_fkey";
            columns: ["domain_id"];
            isOneToOne: false;
            referencedRelation: "domains";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs: {
        Row: {
          id: string;
          title: string;
          slug: string;
          domain_id: string;
          location: string;
          work_mode: WorkMode;
          job_type: JobType;
          experience_min: number;
          experience_max: number | null;
          salary_min: number | null;
          salary_max: number | null;
          salary_currency: string;
          salary_period: SalaryPeriod;
          show_salary: boolean;
          openings: number;
          jd_html: string;
          requirements: string;
          closing_date: string | null;
          status: JobStatus;
          created_by: string | null;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          slug: string;
          domain_id: string;
          location: string;
          work_mode: WorkMode;
          job_type: JobType;
          experience_min?: number;
          experience_max?: number | null;
          salary_min?: number | null;
          salary_max?: number | null;
          salary_currency?: string;
          salary_period?: SalaryPeriod;
          show_salary?: boolean;
          openings?: number;
          jd_html: string;
          requirements?: string;
          closing_date?: string | null;
          status?: JobStatus;
          created_by?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          slug?: string;
          domain_id?: string;
          location?: string;
          work_mode?: WorkMode;
          job_type?: JobType;
          experience_min?: number;
          experience_max?: number | null;
          salary_min?: number | null;
          salary_max?: number | null;
          salary_currency?: string;
          salary_period?: SalaryPeriod;
          show_salary?: boolean;
          openings?: number;
          jd_html?: string;
          requirements?: string;
          closing_date?: string | null;
          status?: JobStatus;
          created_by?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_domain_id_fkey";
            columns: ["domain_id"];
            isOneToOne: false;
            referencedRelation: "domains";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "staff";
            referencedColumns: ["id"];
          },
        ];
      };
      applications: {
        Row: {
          id: string;
          job_id: string;
          user_id: string | null;
          full_name: string;
          phone: string;
          email: string;
          domain_id: string;
          expected_salary: number | null;
          salary_currency: string;
          salary_period: SalaryPeriod;
          experience_years: number;
          qualification: string;
          resume_path: string;
          additional_remarks: string | null;
          status: ApplicationStatus;
          consent_at: string;
          deleted_at: string | null;
          deleted_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          job_id: string;
          user_id?: string | null;
          full_name: string;
          phone: string;
          email: string;
          domain_id: string;
          expected_salary?: number | null;
          salary_currency?: string;
          salary_period?: SalaryPeriod;
          experience_years: number;
          qualification: string;
          resume_path: string;
          additional_remarks?: string | null;
          status?: ApplicationStatus;
          consent_at: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          job_id?: string;
          user_id?: string | null;
          full_name?: string;
          phone?: string;
          email?: string;
          domain_id?: string;
          expected_salary?: number | null;
          salary_currency?: string;
          salary_period?: SalaryPeriod;
          experience_years?: number;
          qualification?: string;
          resume_path?: string;
          additional_remarks?: string | null;
          status?: ApplicationStatus;
          consent_at?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_domain_id_fkey";
            columns: ["domain_id"];
            isOneToOne: false;
            referencedRelation: "domains";
            referencedColumns: ["id"];
          },
        ];
      };
      application_notes: {
        Row: {
          id: string;
          application_id: string;
          staff_id: string;
          note: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          application_id: string;
          staff_id: string;
          note: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          application_id?: string;
          staff_id?: string;
          note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "application_notes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_notes_staff_id_fkey";
            columns: ["staff_id"];
            isOneToOne: false;
            referencedRelation: "staff";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_log: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          entity: string;
          entity_id: string | null;
          metadata: Json;
          ip: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          entity: string;
          entity_id?: string | null;
          metadata?: Json;
          ip?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          application_id: string | null;
          type: NotificationType;
          title: string;
          message: string;
          href: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          application_id?: string | null;
          type: NotificationType;
          title: string;
          message: string;
          href?: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          is_read?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          p256dh?: string;
          auth?: string;
          user_agent?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      crm_applicants: {
        Row: Omit<
          Database["public"]["Tables"]["applications"]["Row"],
          "user_id" | "resume_path" | "deleted_by" | "updated_at"
        > & {
          job_title: string;
          domain_name: string;
          job_sort: string;
          domain_sort: string;
          name_sort: string;
          stage_sort: number;
          search_text: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      crm_dashboard: { Args: { days: number }; Returns: Json };
      crm_pipeline: { Args: { term: string }; Returns: Json };
      is_staff: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      staff_role: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      get_application_counts_by_job: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{ job_id: string; total_count: number }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
