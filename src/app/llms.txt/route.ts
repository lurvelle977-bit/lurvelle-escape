import { absoluteUrl, BOOKING_HREF, SITE_NAME, SITE_TAGLINE } from "@/config/site";
import { getPublicDestinations } from "@/server/services/content.service";

// Destinations are read from Postgres, so render per request instead of at build time
export const dynamic = "force-dynamic";

// Database text on a single line, so it cannot break the list
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

// Plain-text summary of the site for AI tools (https://llmstxt.org)
export async function GET() {
  const { tours } = await getPublicDestinations();
  const body = [
    `# ${SITE_NAME}`,
    `> ${SITE_TAGLINE}`,
    "Based in Lisbon, Portugal. Bookings are requests: we reply with availability and a quotation, and nothing is charged until the customer accepts.",
    "## Pages",
    [
      `- [Home](${absoluteUrl("/")}): experiences, comfort levels, fleet and contact`,
      `- [Destinations](${absoluteUrl("/destinations")}): private day tours from Lisbon on a map`,
      `- [Book](${absoluteUrl(BOOKING_HREF)}): request a private tour or chauffeur ride`,
    ].join("\n"),
    "## Private tours",
    tours
      .map((t) => `- [${oneLine(t.name)}](${absoluteUrl(`${BOOKING_HREF}?destination=${encodeURIComponent(t.id)}`)}): ${oneLine(t.blurb)} ${t.durationHours} hours, from €${t.cost}.`)
      .join("\n"),
  ].join("\n\n");
  return new Response(`${body}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
