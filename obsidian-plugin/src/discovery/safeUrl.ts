import { classifyEndpoint } from "../providers/endpointPolicy";

/** Return an absolute web URL, or omit values that must never cross into imports or DOM anchors. */
export function safeWebUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch (e) {
    console.debug("Claude Companion: safe URL parse failed", e);
    return undefined;
  }
}

function isNonPublicIpv6(hostname: string): boolean {
  if (!hostname.includes(":")) return false;
  const firstHextet = hostname.split(":", 1)[0] ?? "";
  if (!/^[0-9a-f]{1,4}$/i.test(firstHextet)) return false;
  const value = Number.parseInt(firstHextet, 16);
  // ULA (fc00::/7) and link-local (fe80::/10)
  return (value & 0xfe00) === 0xfc00 || (value & 0xffc0) === 0xfe80;
}

/** Return an absolute public http(s) URL, rejecting userinfo, loopback, wildcard, LAN, .local/.internal, and IPv6 ULA/link-local hosts. */
export function safePublicWebUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const raw = value.trim();
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    const authorityStart = raw.indexOf("://");
    if (authorityStart < 0) return undefined;
    const afterScheme = raw.slice(authorityStart + 3);
    const authorityEndMatch = afterScheme.search(/[/?#]/);
    const authority = authorityEndMatch < 0 ? afterScheme : afterScheme.slice(0, authorityEndMatch);
    // URL normalizes empty userinfo away, so inspect raw authority as well.
    if (authority.includes("@") || url.username !== "" || url.password !== "") return undefined;
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    if (!hostname) return undefined;
    // Classify only scheme + host so legitimate query strings and fragments pass.
    const classification = classifyEndpoint(`${url.protocol}//${url.host}`);
    if (classification !== "remote") return undefined;
    if (hostname.endsWith(".local") || hostname.endsWith(".internal")) return undefined;
    if (isNonPublicIpv6(hostname)) return undefined;
    return url.toString();
  } catch (e) {
    console.debug("Claude Companion: safe public URL parse failed", e);
    return undefined;
  }
}
