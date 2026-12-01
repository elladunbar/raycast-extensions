import { getPreferenceValues } from "@raycast/api";
import { randomBytes } from "node:crypto";

const BASE_URL = "https://api.migadu.com/v1";

export interface Alias {
  address: string;
  local_part: string;
  domain_name: string;
  is_internal: boolean;
  destinations: string[];
  expireable: boolean;
  expires_on: string | null;
  remove_upon_expiry: boolean;
}

export class MigaduError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "MigaduError";
  }
}

export function getDomain(): string {
  return getPreferenceValues<Preferences>().domain.trim();
}

export function getDefaultDestinations(): string[] {
  return parseDestinations(getPreferenceValues<Preferences>().defaultDestinations);
}

export function parseDestinations(value: string): string[] {
  return value
    .split(/[,\s]+/)
    .map((d) => d.trim())
    .filter(Boolean);
}

/** Returns an error message if the local part is invalid, otherwise undefined. */
export function validateLocalPart(value: string): string | undefined {
  if (!value.trim()) return "Required";
  if (value.includes("@")) return "Enter only the part before the @";
  if (!/^[a-zA-Z0-9._+-]+$/.test(value.trim())) return "Use letters, numbers, and . _ + - only";
  return undefined;
}

export function randomLocalPart(length = 10): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { email, apiKey } = getPreferenceValues<Preferences>();
  const auth = Buffer.from(`${email.trim()}:${apiKey.trim()}`).toString("base64");

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    throw new MigaduError(errorMessage(response, data), response.status);
  }
  return data as T;
}

function errorMessage(response: Response, data: unknown): string {
  if (response.status === 401) return "Authentication failed — check your account email and API key";
  if (data && typeof data === "object") {
    const { error, message } = data as { error?: unknown; message?: unknown };
    if (typeof message === "string" && message) return message;
    if (typeof error === "string" && error) return error;
  }
  if (typeof data === "string" && data) return data;
  return `Migadu API error (HTTP ${response.status})`;
}

const aliasesPath = (domain: string) => `/domains/${encodeURIComponent(domain)}/aliases`;
const aliasPath = (domain: string, localPart: string) => `${aliasesPath(domain)}/${encodeURIComponent(localPart)}`;

export async function listAliases(domain: string): Promise<Alias[]> {
  const data = await request<{ address_aliases?: Alias[] } | Alias[]>("GET", aliasesPath(domain));
  const aliases = Array.isArray(data) ? data : (data?.address_aliases ?? []);
  return aliases.sort((a, b) => a.local_part.localeCompare(b.local_part));
}

export function createAlias(
  domain: string,
  alias: { localPart: string; destinations: string[]; isInternal?: boolean },
): Promise<Alias> {
  return request<Alias>("POST", aliasesPath(domain), {
    local_part: alias.localPart.trim(),
    destinations: alias.destinations.join(","),
    is_internal: alias.isInternal ?? false,
  });
}

export function updateAlias(
  domain: string,
  localPart: string,
  changes: { destinations: string[]; isInternal?: boolean },
): Promise<Alias> {
  return request<Alias>("PUT", aliasPath(domain, localPart), {
    destinations: changes.destinations.join(","),
    ...(changes.isInternal !== undefined ? { is_internal: changes.isInternal } : {}),
  });
}

export async function deleteAlias(domain: string, localPart: string): Promise<void> {
  await request<unknown>("DELETE", aliasPath(domain, localPart));
}
