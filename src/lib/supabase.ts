import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const cloudConfigured = Boolean(url && key);
let client: SupabaseClient | null = null;
export function getSupabase() {
  if (!url || !key) throw new Error("Supabase 연결 정보를 설정해주세요.");
  if (key.startsWith("sb_secret_"))
    throw new Error("브라우저에는 공개 키만 사용할 수 있습니다.");
  if (key.split(".").length === 3) {
    try {
      const payload = JSON.parse(
        atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      );
      if (payload.role === "service_role") throw new Error("private-key");
    } catch {
      throw new Error("공개 Publishable key 또는 anon key를 사용해주세요.");
    }
  }
  if (!client)
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  return client;
}
