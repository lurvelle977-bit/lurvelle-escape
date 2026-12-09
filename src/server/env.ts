// Central, validated access to server-only environment variables.

function read(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export const env = {
  get databaseUrl() {
    const value = read("DATABASE_URL");
    if (!value) throw new Error("DATABASE_URL is not set");
    return value;
  },
  // TLS for the database connection, from DATABASE_SSL and DATABASE_SSL_CA:
  //   unset / "false"  no TLS
  //   "true"           TLS, verifying the server's certificate (against DATABASE_SSL_CA if given)
  //   "no-verify"      TLS without verifying the certificate (what Supabase needs unless its CA is supplied)
  // The same rules as scripts/lib/pg-connection.mjs.
  get databaseSsl(): boolean | { rejectUnauthorized: false } | { ca: string } {
    const mode = read("DATABASE_SSL")?.toLowerCase();
    if (mode === "no-verify") return { rejectUnauthorized: false };
    if (mode !== "true") return false;
    const ca = read("DATABASE_SSL_CA")?.replace(/\\n/g, "\n");
    return ca ? { ca } : true;
  },
  get sessionSecret() {
    const value = read("SESSION_SECRET");
    if (!value || value.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
    return value;
  },
  // Max booking submissions per IP per 10 minutes
  get bookingRateLimit() {
    return Number(read("BOOKING_RATE_LIMIT")) || 10;
  },
  get siteUrl() {
    return (read("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, "");
  },
  cloudinary: {
    get cloudName() {
      return read("CLOUDINARY_CLOUD_NAME");
    },
    get apiKey() {
      return read("CLOUDINARY_API_KEY");
    },
    get apiSecret() {
      return read("CLOUDINARY_API_SECRET");
    },
  },
  email: {
    get apiKey() {
      return read("RESEND_API_KEY");
    },
    get from() {
      return read("EMAIL_FROM");
    },
    get adminRecipients() {
      return (read("ADMIN_NOTIFY_EMAIL") ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
    },
  },
  whatsapp: {
    get token() {
      return read("WHATSAPP_TOKEN");
    },
    get phoneNumberId() {
      return read("WHATSAPP_PHONE_NUMBER_ID");
    },
    get adminNumber() {
      return read("WHATSAPP_ADMIN_NUMBER");
    },
    get language() {
      return read("WHATSAPP_TEMPLATE_LANG") ?? "en";
    },
    template(key: "NEW_BOOKING" | "QUOTATION" | "PAYMENT" | "CONFIRMED") {
      return read(`WHATSAPP_TEMPLATE_${key}`);
    },
  },
};
