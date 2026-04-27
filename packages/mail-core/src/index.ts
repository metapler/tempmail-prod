import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";

export type NormalizedAddress = {
  localPart: string;
  domain: string;
  address: string;
};

const ALLOWED_LOCAL_PART_REGEX = /^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/;

const RESERVED_LOCAL_PARTS = new Set([
  "admin", "administrator", "root", "postmaster", "abuse",
  "hostmaster", "webmaster", "support", "security",
  "noreply", "no-reply", "mail", "mx", "smtp", "imap",
  "pop", "api", "www",
]);

export function normalizeAddress(input: string): NormalizedAddress {
  const trimmed = input.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex === -1 || atIndex !== trimmed.indexOf("@")) {
    throw new Error("Invalid email address: must contain exactly one @");
  }

  const localPart = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);

  if (!localPart || !domain) {
    throw new Error("Invalid email address: missing local part or domain");
  }

  if (domain.includes(" ") || domain.startsWith("-") || domain.endsWith("-")) {
    throw new Error("Invalid domain");
  }

  return {
    localPart,
    domain,
    address: `${localPart}@${domain}`,
  };
}

export function isAllowedLocalPart(localPart: string): boolean {
  if (!localPart) return false;
  if (localPart.length < 1 || localPart.length > 64) return false;
  if (localPart.includes("..")) return false;
  if (localPart.startsWith(".") || localPart.endsWith(".")) return false;
  return ALLOWED_LOCAL_PART_REGEX.test(localPart);
}

export function isReservedLocalPart(localPart: string): boolean {
  return RESERVED_LOCAL_PARTS.has(localPart.toLowerCase());
}

export function generateRandomLocalPart(length = 10): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function normalizeDomain(input: string): string {
  return input.trim().toLowerCase();
}

export function buildInboxUrl(publicWebUrl: string, address: string): string {
  const base = publicWebUrl.replace(/\/$/, "");
  return `${base}/inbox/${encodeURIComponent(address)}`;
}

const window = new JSDOM("").window;
const DOMPurify = createDOMPurify(window as any);

export function sanitizeEmailHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
      "ul", "ol", "li", "strong", "b", "em", "i", "u", "s", "strike",
      "a", "img", "table", "thead", "tbody", "tr", "td", "th",
      "div", "span", "blockquote", "pre", "code", "sup", "sub",
    ],
    ALLOWED_ATTR: [
      "href", "title", "alt", "src", "width", "height",
      "colspan", "rowspan", "align", "style",
    ],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "input", "textarea"],
  });
}

