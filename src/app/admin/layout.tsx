import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/config/site";
import LogoutButton from "@/features/admin/LogoutButton";
import { getAdmin } from "@/server/auth/session";
import AdminNavigation from "@/features/admin/AdminNavigation";
import { CarFront } from "lucide-react";
import { adminThemeStyle } from "@/features/admin/theme";

export const metadata: Metadata = { title: { default: "Admin", template: `%s — ${SITE_NAME} admin` }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await getAdmin();
  return (
    <div style={adminThemeStyle} className="min-h-screen bg-ink text-cream [&_*:focus-visible]:outline-2 [&_*:focus-visible]:outline-offset-2 [&_*:focus-visible]:outline-[#386d9e]">
      <header className="sticky top-0 z-40 border-b border-black/8 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5 sm:px-7 lg:flex-nowrap lg:px-10">
          <Link href="/admin" className="flex min-w-fit items-center gap-3 text-cream hover:text-cream">
            <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-[#141517] text-white"><CarFront size={20} strokeWidth={1.8} /></span>
            <span><span className="block text-[14px] font-semibold tracking-[-0.02em]">{SITE_NAME}</span><span className="mt-0.5 block text-[10px] font-medium tracking-[0.14em] text-muted uppercase">Operations</span></span>
          </Link>
          {admin && <AdminNavigation />}
          {admin && (
            <div className="flex min-w-0 items-center gap-3 border-l border-black/10 pl-4 text-xs text-sand">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#ececee] text-[11px] font-semibold text-[#353b44]">{admin.name.slice(0, 1).toUpperCase()}</span>
              <span className="max-w-28 truncate font-medium">{admin.name}</span>
              <LogoutButton />
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto min-h-[calc(100vh-68px)] max-w-[1440px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-10 [&_h1]:font-sans [&_h1]:font-semibold [&_h1]:tracking-[-0.045em] [&_section]:border-black/8">{children}</main>
    </div>
  );
}
