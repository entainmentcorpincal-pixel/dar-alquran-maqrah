import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Membership = {
  school_id: string;
  role: "admin" | "supervisor" | "teacher" | "parent";
  full_name: string;
  school: { id: string; name: string; riwaya: string; city: string; country: string; ramadan_mode: boolean };
};

export function useMembership() {
  return useQuery({
    queryKey: ["membership"],
    queryFn: async () => {
      await supabase.rpc("claim_invites");
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data, error } = await supabase
        .from("school_members")
        .select("school_id, role, full_name, school:schools(id, name, riwaya, city, country, ramadan_mode)")
        .eq("user_id", u.user.id)
        .order("created_at")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as Membership) ?? null;
    },
  });
}

export const isStaff = (r?: string) => r === "admin" || r === "supervisor" || r === "teacher";
export const isManager = (r?: string) => r === "admin" || r === "supervisor";

export function useSurahs() {
  return useQuery({
    queryKey: ["surahs"],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from("surahs").select("*").order("id");
      if (error) throw error;
      return data;
    },
  });
}
