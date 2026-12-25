import { absoluteUrl, BOOKING_HREF, SITE_NAME, SITE_TAGLINE } from "@/config/site";
import type { Tour } from "@/content/tours";

// schema.org descriptions of the business and its tours.
// Phone, email and rating are left out on purpose: they are still placeholders in config/site.ts.

const BUSINESS_ID = absoluteUrl("/#business");

export function businessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TravelAgency",
        "@id": BUSINESS_ID,
        name: SITE_NAME,
        description: SITE_TAGLINE,
        url: absoluteUrl("/"),
        logo: absoluteUrl("/images/logo.png"),
        image: absoluteUrl("/images/hero-bg.jpg"),
        address: { "@type": "PostalAddress", addressLocality: "Lisbon", addressCountry: "PT" },
        areaServed: { "@type": "Country", name: "Portugal" },
      },
      { "@type": "WebSite", "@id": absoluteUrl("/#website"), name: SITE_NAME, url: absoluteUrl("/"), inLanguage: "en", publisher: { "@id": BUSINESS_ID } },
    ],
  };
}

export function toursJsonLd(tours: Tour[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Private day tours from Lisbon",
    itemListElement: tours.map((tour, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "TouristTrip",
        name: tour.name,
        description: tour.blurb,
        ...(tour.image && { image: absoluteUrl(tour.image) }),
        provider: { "@type": "TravelAgency", "@id": BUSINESS_ID, name: SITE_NAME, url: absoluteUrl("/") },
        offers: {
          "@type": "Offer",
          url: absoluteUrl(`${BOOKING_HREF}?destination=${encodeURIComponent(tour.id)}`),
          priceSpecification: { "@type": "PriceSpecification", minPrice: tour.cost, priceCurrency: "EUR" },
        },
      },
    })),
  };
}
