import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * 招待メール・パスワード再設定メールのリンク先。
 *  - token_hash + type 形式(推奨。メールテンプレートで設定)
 *  - code 形式(PKCE の既定リンク)
 * のどちらにも対応する。
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  if (!ok) return NextResponse.redirect(`${origin}/login?error=link`);

  // 招待された人はパスワード設定 → 初回案内へ
  if (type === "invite") {
    return NextResponse.redirect(`${origin}/update-password?next=/welcome`);
  }
  return NextResponse.redirect(`${origin}${next}`);
}
