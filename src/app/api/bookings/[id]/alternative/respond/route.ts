import { NextRequest } from "next/server";
import { clientIp, rateLimit } from "@/server/http/rateLimit";
import { handle, ok, readJson } from "@/server/http/respond";
import { respondToAlternative } from "@/server/services/alternative.service";
import { respondAlternativeSchema } from "@/server/validation/booking";

// Customer: accept or decline the pending alternative using the private booking-link token
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/bookings/[id]/alternative/respond">) => {
  rateLimit(`alternative:${clientIp(request)}`, 20, 10 * 60 * 1000);
  const { id } = await ctx.params;
  const { token, alternativeId, decision } = respondAlternativeSchema.parse(await readJson(request));
  const booking = await respondToAlternative(id, token, alternativeId, decision);
  return ok({ reference: booking.reference, status: booking.status });
});
