import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * service_role キーを使う管理用クライアント。RLS をバイパスするため、
 * 呼び出し側で必ず権限チェックをしてから使うこと(団員招待・通知送信のみ)。
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY が設定されていません");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
