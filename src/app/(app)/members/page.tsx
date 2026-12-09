import Link from "next/link";
import type { Metadata } from "next";
import { Empty, PageHeader, RoleBadge } from "@/components/ui";
import { isAdmin, requireRole } from "@/lib/auth";
import { MEMBER_STATUS_LABELS } from "@/lib/labels";
import { fetchParts } from "@/lib/queries";
import type { MemberContact, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "団員一覧" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const { all } = await searchParams;
  const { supabase, profile } = await requireRole("admin", "part_leader");
  const admin = isAdmin(profile);

  let q = supabase.from("profiles").select("id, name, name_kana, part_id, role, status, joined_on").order("name_kana");
  if (!all) q = q.eq("status", "active");
  const [parts, { data }, contactsRes] = await Promise.all([
    fetchParts(supabase),
    q,
    admin ? supabase.from("member_contacts").select("profile_id, email, phone") : Promise.resolve({ data: [] }),
  ]);
  const members = (data ?? []) as Profile[];
  const contacts = new Map(((contactsRes.data ?? []) as MemberContact[]).map((c) => [c.profile_id, c]));

  const groups = [...parts.map((p) => ({ id: p.id as string | null, name: p.name })), { id: null, name: "パート未設定" }]
    .map((g) => ({ ...g, members: members.filter((m) => m.part_id === g.id) }))
    .filter((g) => g.members.length > 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title={`団員一覧(${members.length}人)`}
        action={admin && <Link href="/members/invite" className="btn-primary">＋ 招待</Link>}
      />
      <div className="text-right text-sm">
        {all ? (
          <Link href="/members" className="link">在籍中のみ表示</Link>
        ) : (
          <Link href="/members?all=1" className="link">休団・退団者も表示</Link>
        )}
      </div>
      {groups.length === 0 && <Empty>団員がいません</Empty>}
      {groups.map((g) => (
        <section key={g.name} className="card">
          <h2 className="section-title">{g.name}({g.members.length}人)</h2>
          <ul className="divide-y divide-stone-100">
            {g.members.map((m) => {
              const c = contacts.get(m.id);
              const row = (
                <div className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">{m.name || "(名前未設定)"}</span>
                      <RoleBadge role={m.role} />
                      {m.status !== "active" && (
                        <span className="badge bg-stone-200 text-stone-600">{MEMBER_STATUS_LABELS[m.status]}</span>
                      )}
                    </p>
                    <p className="text-xs text-stone-500">{m.name_kana}</p>
                    {admin && c && (c.email || c.phone) && (
                      <p className="truncate text-xs text-stone-500">{[c.email, c.phone].filter(Boolean).join(" / ")}</p>
                    )}
                  </div>
                  {admin && <span className="text-stone-400">›</span>}
                </div>
              );
              return (
                <li key={m.id}>
                  {admin ? <Link href={`/members/${m.id}`} className="block hover:bg-stone-50">{row}</Link> : row}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
