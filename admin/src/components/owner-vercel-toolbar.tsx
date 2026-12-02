"use client";
import { useEffect, useState } from "react";
import { VercelToolbar } from "@vercel/toolbar/next";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function OwnerVercelToolbar() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
        if (active && data?.is_owner === true) setAllowed(true);
      } catch {
        if (active) setAllowed(false);
      }
    }
    void check();
    return () => { active = false; };
  }, []);
  return allowed ? <VercelToolbar /> : null;
}