import type { MetadataRoute } from "next";
import { absoluteUrl, BOOKING_HREF } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/destinations", BOOKING_HREF].map((path) => ({ url: absoluteUrl(path) }));
}
