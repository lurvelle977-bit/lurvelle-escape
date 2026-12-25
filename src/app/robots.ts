import type { MetadataRoute } from "next";
import { absoluteUrl, IS_STAGING } from "@/config/site";

// Every crawler, AI tools included, may read the public site.
// Admin and customer booking pages are not listed: they carry a noindex tag, which crawlers must be able to read.
export default function robots(): MetadataRoute.Robots {
  if (IS_STAGING) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: absoluteUrl("/sitemap.xml") };
}
