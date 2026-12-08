import type { Metadata } from "next";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import BookingFilters from "@/features/admin/BookingFilters";
import BookingRowActions from "@/features/admin/BookingRowActions";
import { VEHICLE_CATEGORIES } from "@/lib/vehicleCategories";
import { formatDateTime, StatusBadge } from "@/features/admin/ui";
import { requireAdminPage } from "@/server/auth/page";
import { listBookings } from "@/server/services/booking.service";
import { listBookingsSchema } from "@/server/validation/booking";

export const metadata: Metadata = { title: "Bookings" };

// Admin booking list: search by reference / name / email, filter by status and type, paginated
export default async function AdminBookingsPage({ searchParams }: PageProps<"/admin">) {
  await requireAdminPage();
  const raw = await searchParams;
  const parsed = listBookingsSchema.safeParse(Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value])));
  const filters = parsed.success ? parsed.data : listBookingsSchema.parse({});
  const [{ items, total, page, pageSize }, pending, unassigned, upcoming] = await Promise.all([
    listBookings(filters),
    listBookings({ status: "PENDING", page: 1, pageSize: 1 }),
    listBookings({ assignment: "unassigned", type: "VEHICLE_RIDE", page: 1, pageSize: 1 }),
    listBookings({ dates: "upcoming", page: 1, pageSize: 1 }),
  ]);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const link = (nextPage: number) => {
    const params = new URLSearchParams();
    for (const key of ["q", "status", "type", "category", "assignment", "dates", "from", "to"] as const) {
      if (filters[key]) params.set(key, filters[key]);
    }
    params.set("page", String(nextPage));
    return `/admin?${params}`;
  };

  // e.g. the last row of the last page was just deleted: go to the new last page, keeping the filters
  if (page > pages) redirect(link(pages));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5 rounded-2xl border border-[#386d9e]/10 bg-linear-to-br from-[#edf4fa] via-[#e5eff8] to-[#dce9f4] px-5 py-6 text-[#141517] shadow-[0_8px_28px_rgba(20,21,23,0.06)] sm:px-8 sm:py-8">
        <div>
          <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-[#707179] uppercase">Operations / Overview</p>
          <span className="mb-4 grid size-10 place-items-center rounded-xl bg-[#f0f0f1] text-[#353b44]"><CalendarDays aria-hidden="true" size={19} /></span>
          <h1 className="text-3xl leading-none sm:text-[40px]">Bookings</h1>
          <p className="mt-3 max-w-xl text-[13px] leading-6 text-[#707179] sm:text-sm">Review incoming trip requests, track their progress, and manage vehicle assignments.</p>
        </div>
        <div className="flex min-w-[180px] items-center gap-3 rounded-xl border border-white/80 bg-white/85 px-4 py-3 shadow-sm backdrop-blur-sm">
          <span className="grid size-9 place-items-center rounded-lg bg-[#ececee] text-sm font-semibold tabular-nums text-[#353b44]">{total}</span>
          <span className="text-xs font-medium text-[#4d5058]">Matching bookings</span>
        </div>
      </div>

      <section aria-label="Booking attention overview" className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Pending review", count: pending.total, href: "/admin?status=PENDING", hint: "Requests to review" },
          { label: "Unassigned rides", count: unassigned.total, href: "/admin?assignment=unassigned&type=VEHICLE_RIDE", hint: "Vehicle rides needing a vehicle" },
          { label: "Upcoming travel", count: upcoming.total, href: "/admin?dates=upcoming", hint: "Travel dates ahead" },
        ].map((stat) => (
          <Link key={stat.label} href={stat.href} className="group rounded-xl border border-black/8 bg-white px-4 py-4 shadow-[0_3px_14px_rgba(20,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-[#386d9e]/30 hover:shadow-md sm:px-5">
            <span className="flex items-center justify-between gap-3"><span className="text-[12px] font-medium text-[#707179]">{stat.label}</span><span className="text-[24px] font-semibold leading-none tabular-nums tracking-tight text-[#141517]">{stat.count}</span></span>
            <span className="mt-2 block text-[11px] text-[#85868b] group-hover:text-[#386d9e]">{stat.hint} <span aria-hidden="true">→</span></span>
          </Link>
        ))}
      </section>

      <section aria-label="Booking results" className="mt-5 min-w-0 rounded-2xl border border-black/8 bg-white shadow-[0_8px_28px_rgba(20,21,23,0.04)]">
        <BookingFilters />
        <div className="hidden overflow-x-auto xl:block" role="region" aria-label="Bookings table" tabIndex={0}>
          <table className="w-full min-w-[1040px] text-left text-[13px] [&_td]:px-3 [&_th]:px-3">
            <thead className="border-y border-cream/10 bg-ink/60 text-[11px] text-sand"><tr>
              <th className="p-4 font-semibold">Reference</th><th className="p-4 font-semibold">Customer</th><th className="p-4 font-semibold">Trip</th><th className="p-4 font-semibold">Travel Date</th><th className="p-4 font-semibold">Vehicle Category</th><th className="p-4 font-semibold">Assigned Vehicle</th><th className="p-4 font-semibold">Status</th><th className="p-4 font-semibold">Requested</th><th className="p-4 font-semibold">Actions</th>
            </tr></thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={9} className="py-12 text-center text-muted">No bookings match the selected filters.</td></tr>}
              {items.map((booking) => <tr key={booking.id} className="border-b border-cream/8 last:border-0 hover:bg-cream/4">
                <td className="p-4"><Link href={`/admin/bookings/${booking.reference}`} className="font-semibold text-gold">{booking.reference}</Link></td>
                <td className="p-4 text-cream">{booking.customer.name}<div className="text-[12px] text-muted">{booking.customer.email}</div></td>
                <td className="p-4 text-cream">{booking.destinationName ?? booking.customDestination}<div className="text-[12px] text-muted">{booking.bookingType === "TOUR_PACKAGE" ? "Tour package" : "Vehicle / ride"} · {booking.passengers} pax</div></td>
                <td className="p-4 text-cream">{booking.travelDate}</td>
                <td className="p-4 text-cream">{booking.bookingType === "TOUR_PACKAGE" ? <span className="text-muted">Not Applicable</span> : booking.vehicleCategory ? VEHICLE_CATEGORIES[booking.vehicleCategory] : <span className="text-muted">Not Specified</span>}</td>
                <td className="p-4 text-cream">{booking.vehicleName ? <>{booking.vehicleName}<div className="text-[12px] text-muted">{booking.vehiclePlate}</div></> : <span className="text-[12.5px] text-muted">Not Assigned</span>}</td>
                <td className="p-4"><StatusBadge status={booking.status} /></td><td className="p-4 text-muted">{formatDateTime(booking.createdAt)}</td><td className="p-4"><BookingRowActions reference={booking.reference} customerName={booking.customer.name} /></td>
              </tr>)}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 border-t border-black/8 p-3 xl:hidden sm:p-4">
          {items.length === 0 && <p className="py-8 text-center text-sm text-muted">No bookings match these filters. Try removing a filter or changing your search.</p>}
          {items.map((booking) => <article key={booking.id} className="rounded-xl border border-black/8 bg-white p-4 shadow-[0_2px_10px_rgba(20,21,23,0.03)]">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><Link href={`/admin/bookings/${booking.reference}`} className="text-[13px] font-semibold tracking-wide text-gold">{booking.reference}</Link><h2 className="mt-1 truncate text-[15px] font-semibold text-cream">{booking.customer.name}</h2><p className="mt-0.5 break-all text-[12px] text-muted">{booking.customer.email}</p></div><StatusBadge status={booking.status} /></div>
            <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-black/8 pt-3 text-[12px]">
              <div className="min-w-0"><span className="block text-[10px] font-semibold tracking-wide text-muted uppercase">Destination</span><span className="mt-1 block truncate text-cream">{booking.destinationName ?? booking.customDestination}</span></div>
              <div><span className="block text-[10px] font-semibold tracking-wide text-muted uppercase">Travel date</span><span className="mt-1 block text-cream">{booking.travelDate}</span></div>
              <div><span className="block text-[10px] font-semibold tracking-wide text-muted uppercase">Vehicle</span><span className="mt-1 block truncate text-cream">{booking.vehicleName ?? "Not assigned"}</span></div>
              <div><span className="block text-[10px] font-semibold tracking-wide text-muted uppercase">Trip</span><span className="mt-1 block text-cream">{booking.bookingType === "TOUR_PACKAGE" ? "Tour package" : "Vehicle / ride"} · {booking.passengers} pax</span></div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-black/8 pt-3"><span className="text-[11px] text-muted">Requested {formatDateTime(booking.createdAt)}</span><BookingRowActions reference={booking.reference} customerName={booking.customer.name} /></div>
          </article>)}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-cream/10 bg-ink/40 px-5 py-3 text-xs text-sand">
          <span>Page {page} of {pages}</span>
          {(page > 1 || page < pages) && <nav aria-label="Bookings pages" className="flex gap-2">
            {page > 1 && <Link href={link(page - 1)} className="inline-flex items-center gap-1 rounded-lg border border-cream/15 px-3 py-2 text-cream hover:bg-cream/8 hover:text-cream"><ChevronLeft aria-hidden="true" size={14} /> Previous</Link>}
            {page < pages && <Link href={link(page + 1)} className="inline-flex items-center gap-1 rounded-lg border border-cream/15 px-3 py-2 text-cream hover:bg-cream/8 hover:text-cream">Next <ChevronRight aria-hidden="true" size={14} /></Link>}
          </nav>}
        </div>
      </section>
    </>
  );
}
