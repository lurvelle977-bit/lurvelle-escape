"use client";

import { CalendarDays, CarFront, Layers } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const sections = [
  { href: "/admin", label: "Bookings", icon: CalendarDays },
  { href: "/admin/resources", label: "Vehicles & drivers", icon: CarFront },
  { href: "/admin/content", label: "Content", icon: Layers },
];

export default function AdminNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="order-last flex w-full flex-wrap gap-1 rounded-xl bg-[#f3f3f4] p-1 sm:w-fit lg:order-none lg:ml-auto lg:mr-auto">
      {sections.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href === "/admin" ? "/admin/bookings/" : `${href}/`);

        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? (pathname === href ? "page" : "location") : undefined}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium text-[#707179] transition-colors hover:bg-white hover:text-[#141517] aria-current:bg-white aria-current:text-[#141517] aria-current:shadow-sm sm:px-4"
          >
            <Icon aria-hidden="true" size={15} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
