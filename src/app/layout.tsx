import type { Metadata } from "next";
import localFont from "next/font/local";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/config/site";
import "./globals.css";

// Fonts are self-hosted (latin subset, variable weight) so builds don't depend on Google Fonts
// Heading font
const playfair = localFont({
  variable: "--font-playfair",
  src: [
    { path: "./fonts/playfair-display.woff2", weight: "400 600", style: "normal" },
    { path: "./fonts/playfair-display-italic.woff2", weight: "400 600", style: "italic" },
  ],
  adjustFontFallback: "Times New Roman",
});

// Body font
const inter = localFont({
  variable: "--font-inter",
  src: "./fonts/inter.woff2",
  weight: "400 700",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Private chauffeur & tours in Lisbon`,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_TAGLINE,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_GB",
    images: [{ url: "/images/hero-bg.jpg", alt: "Lisbon at golden hour" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${playfair.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
