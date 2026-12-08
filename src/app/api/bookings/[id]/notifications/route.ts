import { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/session";
import { handle, ok, readJson } from "@/server/http/respond";
import { retryNotification } from "@/server/notifications/notification.service";
import { findBooking } from "@/server/repositories/booking.repository";
import { db } from "@/server/db/pool";
import { notFound } from "@/server/http/errors";
import { retryNotificationSchema } from "@/server/validation/booking";

// Admin: re-send a notification that failed (or was skipped because email / WhatsApp was not configured).
// The stored message is sent unchanged; the booking is not touched.
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/bookings/[id]/notifications">) => {
  await requireAdmin(request);
  const { id } = await ctx.params;
  const { notificationId } = retryNotificationSchema.parse(await readJson(request));
  const booking = await findBooking(db, id);
  if (!booking) throw notFound();
  return ok(await retryNotification(booking.id, notificationId));
});
