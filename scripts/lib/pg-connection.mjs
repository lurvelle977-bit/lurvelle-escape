// Connection helpers shared by the database scripts.
import { existsSync, readFileSync } from "node:fs";

// A CA certificate given as PEM text (with real or "\n"-escaped line breaks) or as the path to a .crt/.pem file
function readCa(value) {
  const text = value?.trim();
  if (!text) return undefined;
  if (text.includes("BEGIN CERTIFICATE")) return text.replace(/\\n/g, "\n");
  if (existsSync(text)) return readFileSync(text, "utf8");
  throw new Error("The CA certificate is neither PEM text nor the path of an existing file.");
}

// The `ssl` option for node-postgres, from DATABASE_SSL and DATABASE_SSL_CA:
//   (unset) or "false"  no TLS
//   "true"              TLS, verifying the server's certificate (against the CA if one is given, else the system store)
//   "no-verify"         TLS without verifying the certificate: encrypted, but the server is not authenticated
// Supabase's certificate is signed by its own CA, which Node does not know: give DATABASE_SSL_CA (its "prod-ca-2021.crt")
// to verify it, or use "no-verify".
export function sslOption(mode, ca) {
  const value = (mode ?? "").trim().toLowerCase();
  if (value === "no-verify") return { rejectUnauthorized: false };
  if (value === "true") {
    const pem = readCa(ca);
    return pem ? { ca: pem } : true;
  }
  return undefined;
}

// "user@host:5432/database": enough to recognise a database, never the password
export function describeUrl(connectionString) {
  try {
    const url = new URL(connectionString);
    return `${decodeURIComponent(url.username)}@${url.hostname}:${url.port || "5432"}${url.pathname}`;
  } catch {
    return "(not a valid connection string)";
  }
}

// Host, port and database of a connection string, for comparing two of them
export function parseTarget(connectionString) {
  const url = new URL(connectionString);
  return { host: url.hostname.toLowerCase(), port: url.port || "5432", database: url.pathname.replace(/^\//, "") };
}
