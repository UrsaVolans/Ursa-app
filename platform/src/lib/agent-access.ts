// Connected agent permissions (#177): read-only or read-and-write. Selected by the owner
// on the consent page. Stored in tokens and the database as OAuth scopes.

export const SCOPES = { read: "ursa:read", write: "ursa:write" } as const;

/** Scopes requested by an agent on connect: both access scopes plus offline_access to avoid hourly re-login. */
export const REQUESTED_SCOPES = [SCOPES.read, SCOPES.write, "offline_access"] as const;

export const MODES = ["read", "write"] as const;
export type AccessMode = (typeof MODES)[number];

export const MODE_TEXT: Record<AccessMode, { title: string; description: string }> = {
  read: {
    title: "Только читать",
    description: "Видит дела, привычки, проекты и сферы. Менять ничего не может.",
  },
  write: {
    title: "Читать и менять",
    description:
      "Ещё добавляет дела, отмечает сделанное, переносит и убирает в архив. Стереть не может.",
  },
};

/** Access mode granted by these scopes; without read permission, none. */
export function modeOf(scopes: readonly string[]): AccessMode | undefined {
  if (!scopes.includes(SCOPES.read)) return undefined;
  return scopes.includes(SCOPES.write) ? "write" : "read";
}

/** Requested scopes to grant for a given access mode. */
export function scopesFor(mode: AccessMode, requested: readonly string[]): string[] {
  return requested.filter((scope) => mode === "write" || scope !== SCOPES.write);
}

/** Modes that can be offered for this request: the agent may not have asked for write access. */
export function offeredModes(requested: readonly string[]): AccessMode[] {
  return MODES.filter((mode) => modeOf(scopesFor(mode, requested)) === mode);
}

/** Parameters Better Auth uses to sign requests when redirecting to login or consent. */
const SIGNATURE_PARAMS = ["sig", "exp", "ba_iat", "ba_pl", "ba_param"];

/**
 * Unsigned agent authorization query — re-submitted to the server once the owner signs in
 * (the signature expires after 10 minutes, while entering the password can take longer).
 */
export function unsignedAuthorizeQuery(search: string): string {
  const params = new URLSearchParams(search);
  for (const name of SIGNATURE_PARAMS) params.delete(name);
  // The user just completed prompt=login; keeping it would loop.
  const prompt = params
    .get("prompt")
    ?.split(" ")
    .filter((value) => value && value !== "login");
  if (prompt?.length) params.set("prompt", prompt.join(" "));
  else params.delete("prompt");
  return params.toString();
}
