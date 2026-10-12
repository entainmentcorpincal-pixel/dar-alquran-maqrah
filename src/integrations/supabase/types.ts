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
      applications: {
        Row: {
          birth_date: string | null
          created_at: string
          gender: string
          guardian_email: string | null
          guardian_name: string
          guardian_phone: string
          id: string
          notes: string
          placement_level: string
          prior_memorization: string
          school_id: string
          status: Database["public"]["Enums"]["application_status"]
          student_name: string
        }
        Insert: {
          birth_date?: string | null
          created_at?: string
          gender?: string
          guardian_email?: string | null
          guardian_name?: string
          guardian_phone?: string
          id?: string
          notes?: string
          placement_level?: string
          prior_memorization?: string
          school_id: string
          status?: Database["public"]["Enums"]["application_status"]
          student_name: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          gender?: string
          guardian_email?: string | null
          guardian_name?: string
          guardian_phone?: string
          id?: string
          notes?: string
          placement_level?: string
          prior_memorization?: string
          school_id?: string
          status?: Database["public"]["Enums"]["application_status"]
          student_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          created_at: string
          date: string
          halaqa_id: string | null
          id: string
          recorded_by: string
          school_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
        }
        Insert: {
          created_at?: string
          date?: string
          halaqa_id?: string | null
          id?: string
          recorded_by?: string
          school_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
        }
        Update: {
          created_at?: string
          date?: string
          halaqa_id?: string | null
          id?: string
          recorded_by?: string
          school_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_halaqa_id_fkey"
            columns: ["halaqa_id"]
            isOneToOne: false
            referencedRelation: "halaqas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      certificates: {
        Row: {
          code: string
          description: string
          id: string
          issued_at: string
          issued_by: string
          school_id: string
          student_id: string
          title: string
        }
        Insert: {
          code?: string
          description?: string
          id?: string
          issued_at?: string
          issued_by?: string
          school_id: string
          student_id: string
          title: string
        }
        Update: {
          code?: string
          description?: string
          id?: string
          issued_at?: string
          issued_by?: string
          school_id?: string
          student_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          created_at: string
          exam_date: string
          examiner: string
          id: string
          notes: string
          result: Database["public"]["Enums"]["exam_result"]
          school_id: string
          scope: string
          score: number
          student_id: string
          title: string
        }
        Insert: {
          created_at?: string
          exam_date?: string
          examiner?: string
          id?: string
          notes?: string
          result: Database["public"]["Enums"]["exam_result"]
          school_id: string
          scope?: string
          score: number
          student_id: string
          title: string
        }
        Update: {
          created_at?: string
          exam_date?: string
          examiner?: string
          id?: string
          notes?: string
          result?: Database["public"]["Enums"]["exam_result"]
          school_id?: string
          scope?: string
          score?: number
          student_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      halaqas: {
        Row: {
          created_at: string
          id: string
          name: string
          schedule: string
          school_id: string
          teacher_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          schedule?: string
          school_id: string
          teacher_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          schedule?: string
          school_id?: string
          teacher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "halaqas_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      ijazahs: {
        Row: {
          created_at: string
          granted_at: string
          id: string
          riwaya: string
          sanad: string
          school_id: string
          scope: string
          sheikh_name: string
          student_id: string
        }
        Insert: {
          created_at?: string
          granted_at?: string
          id?: string
          riwaya: string
          sanad?: string
          school_id: string
          scope?: string
          sheikh_name: string
          student_id: string
        }
        Update: {
          created_at?: string
          granted_at?: string
          id?: string
          riwaya?: string
          sanad?: string
          school_id?: string
          scope?: string
          sheikh_name?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ijazahs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ijazahs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          due_date: string
          id: string
          school_id: string
          student_id: string
          title: string
        }
        Insert: {
          amount: number
          created_at?: string
          due_date?: string
          id?: string
          school_id: string
          student_id: string
          title: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string
          id?: string
          school_id?: string
          student_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          receipt_no: number
          received_by: string
          reference: string
          school_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          method?: Database["public"]["Enums"]["payment_method"]
          receipt_no?: number
          received_by?: string
          reference?: string
          school_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          receipt_no?: number
          received_by?: string
          reference?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payslips: {
        Row: {
          base: number
          bonus: number
          created_at: string
          deduction: number
          id: string
          member_id: string
          month: string
          paid: boolean
          school_id: string
          sessions: number
          total: number
        }
        Insert: {
          base?: number
          bonus?: number
          created_at?: string
          deduction?: number
          id?: string
          member_id: string
          month: string
          paid?: boolean
          school_id: string
          sessions?: number
          total?: number
        }
        Update: {
          base?: number
          bonus?: number
          created_at?: string
          deduction?: number
          id?: string
          member_id?: string
          month?: string
          paid?: boolean
          school_id?: string
          sessions?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "payslips_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "school_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payslips_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      recitations: {
        Row: {
          created_at: string
          from_ayah: number
          grade: Database["public"]["Enums"]["recitation_grade"]
          id: string
          kind: Database["public"]["Enums"]["recitation_kind"]
          mistakes: number
          note: string
          recorded_by: string
          school_id: string
          student_id: string
          surah_id: number
          to_ayah: number
        }
        Insert: {
          created_at?: string
          from_ayah: number
          grade: Database["public"]["Enums"]["recitation_grade"]
          id?: string
          kind: Database["public"]["Enums"]["recitation_kind"]
          mistakes?: number
          note?: string
          recorded_by?: string
          school_id: string
          student_id: string
          surah_id: number
          to_ayah: number
        }
        Update: {
          created_at?: string
          from_ayah?: number
          grade?: Database["public"]["Enums"]["recitation_grade"]
          id?: string
          kind?: Database["public"]["Enums"]["recitation_kind"]
          mistakes?: number
          note?: string
          recorded_by?: string
          school_id?: string
          student_id?: string
          surah_id?: number
          to_ayah?: number
        }
        Relationships: [
          {
            foreignKeyName: "recitations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_surah_id_fkey"
            columns: ["surah_id"]
            isOneToOne: false
            referencedRelation: "surahs"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          capacity: number
          created_at: string
          id: string
          name: string
          school_id: string
        }
        Insert: {
          capacity?: number
          created_at?: string
          id?: string
          name: string
          school_id: string
        }
        Update: {
          capacity?: number
          created_at?: string
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_invites: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["member_role"]
          school_id: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string
          id?: string
          role: Database["public"]["Enums"]["member_role"]
          school_id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["member_role"]
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_invites_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_members: {
        Row: {
          created_at: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["member_role"]
          school_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          full_name?: string
          id?: string
          role: Database["public"]["Enums"]["member_role"]
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["member_role"]
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          admissions_open: boolean
          city: string
          country: string
          created_at: string
          created_by: string
          id: string
          name: string
          ramadan_mode: boolean
          riwaya: string
        }
        Insert: {
          admissions_open?: boolean
          city?: string
          country?: string
          created_at?: string
          created_by: string
          id?: string
          name: string
          ramadan_mode?: boolean
          riwaya?: string
        }
        Update: {
          admissions_open?: boolean
          city?: string
          country?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          ramadan_mode?: boolean
          riwaya?: string
        }
        Relationships: []
      }
      staff_contracts: {
        Row: {
          hired_on: string | null
          id: string
          member_id: string
          pay_type: Database["public"]["Enums"]["pay_type"]
          phone: string
          rate: number
          school_id: string
        }
        Insert: {
          hired_on?: string | null
          id?: string
          member_id: string
          pay_type?: Database["public"]["Enums"]["pay_type"]
          phone?: string
          rate?: number
          school_id: string
        }
        Update: {
          hired_on?: string | null
          id?: string
          member_id?: string
          pay_type?: Database["public"]["Enums"]["pay_type"]
          phone?: string
          rate?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_contracts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "school_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_contracts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          birth_date: string | null
          created_at: string
          full_name: string
          gender: string
          guardian_email: string | null
          guardian_name: string
          guardian_phone: string
          guardian_user_id: string | null
          halaqa_id: string | null
          id: string
          notes: string
          school_id: string
        }
        Insert: {
          birth_date?: string | null
          created_at?: string
          full_name: string
          gender?: string
          guardian_email?: string | null
          guardian_name?: string
          guardian_phone?: string
          guardian_user_id?: string | null
          halaqa_id?: string | null
          id?: string
          notes?: string
          school_id: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          full_name?: string
          gender?: string
          guardian_email?: string | null
          guardian_name?: string
          guardian_phone?: string
          guardian_user_id?: string | null
          halaqa_id?: string | null
          id?: string
          notes?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_halaqa_id_fkey"
            columns: ["halaqa_id"]
            isOneToOne: false
            referencedRelation: "halaqas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      substitutions: {
        Row: {
          created_at: string
          date: string
          halaqa_id: string
          id: string
          reason: string
          school_id: string
          substitute_id: string
        }
        Insert: {
          created_at?: string
          date: string
          halaqa_id: string
          id?: string
          reason?: string
          school_id: string
          substitute_id: string
        }
        Update: {
          created_at?: string
          date?: string
          halaqa_id?: string
          id?: string
          reason?: string
          school_id?: string
          substitute_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "substitutions_halaqa_id_fkey"
            columns: ["halaqa_id"]
            isOneToOne: false
            referencedRelation: "halaqas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "substitutions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      surahs: {
        Row: {
          ayah_count: number
          id: number
          name: string
        }
        Insert: {
          ayah_count: number
          id: number
          name: string
        }
        Update: {
          ayah_count?: number
          id?: number
          name?: string
        }
        Relationships: []
      }
      timetable: {
        Row: {
          end_time: string
          halaqa_id: string
          id: string
          room_id: string | null
          school_id: string
          start_time: string
          weekday: number
        }
        Insert: {
          end_time: string
          halaqa_id: string
          id?: string
          room_id?: string | null
          school_id: string
          start_time: string
          weekday: number
        }
        Update: {
          end_time?: string
          halaqa_id?: string
          id?: string
          room_id?: string | null
          school_id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "timetable_halaqa_id_fkey"
            columns: ["halaqa_id"]
            isOneToOne: false
            referencedRelation: "halaqas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_invites: { Args: never; Returns: number }
      create_school: {
        Args: { _full_name: string; _name: string; _riwaya: string }
        Returns: string
      }
      has_school_role: {
        Args: {
          _roles: Database["public"]["Enums"]["member_role"][]
          _school: string
        }
        Returns: boolean
      }
      is_guardian_of: { Args: { _student: string }; Returns: boolean }
      is_manager: { Args: { _school: string }; Returns: boolean }
      is_member: { Args: { _school: string }; Returns: boolean }
      is_own_member: { Args: { _member: string }; Returns: boolean }
      is_staff: { Args: { _school: string }; Returns: boolean }
      public_school_info: {
        Args: { _id: string }
        Returns: {
          admissions_open: boolean
          name: string
        }[]
      }
      submit_application: {
        Args: {
          _birth_date: string
          _gender: string
          _guardian_email: string
          _guardian_name: string
          _guardian_phone: string
          _notes: string
          _prior: string
          _school: string
          _student_name: string
        }
        Returns: boolean
      }
      verify_certificate: {
        Args: { _code: string }
        Returns: {
          description: string
          issued_at: string
          school_name: string
          student_name: string
          title: string
        }[]
      }
    }
    Enums: {
      application_status: "pending" | "accepted" | "waitlist" | "rejected"
      attendance_status: "present" | "absent" | "late" | "excused"
      exam_result: "pass" | "fail"
      member_role: "admin" | "supervisor" | "teacher" | "parent"
      pay_type: "monthly" | "per_session"
      payment_method: "cash" | "transfer"
      recitation_grade:
        | "excellent"
        | "very_good"
        | "good"
        | "acceptable"
        | "repeat"
      recitation_kind: "sabq" | "sabqi" | "manzil"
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
      application_status: ["pending", "accepted", "waitlist", "rejected"],
      attendance_status: ["present", "absent", "late", "excused"],
      exam_result: ["pass", "fail"],
      member_role: ["admin", "supervisor", "teacher", "parent"],
      pay_type: ["monthly", "per_session"],
      payment_method: ["cash", "transfer"],
      recitation_grade: [
        "excellent",
        "very_good",
        "good",
        "acceptable",
        "repeat",
      ],
      recitation_kind: ["sabq", "sabqi", "manzil"],
    },
  },
} as const
