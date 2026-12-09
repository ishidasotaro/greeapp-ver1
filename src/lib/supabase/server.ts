import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** サーバーコンポーネント / サーバーアクション用。ログイン中ユーザーの権限で動き、RLS が効く。 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // サーバーコンポーネントからは書き込めない。middleware がセッションを更新する。
          }
        },
      },
    },
  );
}
