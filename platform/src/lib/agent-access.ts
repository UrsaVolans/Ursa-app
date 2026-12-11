// Что можно подключённому агенту (#177): только читать или читать и менять. Выбирает владелец
// на странице согласия, как в Tonaris. В токене и в базе это OAuth-права (scopes).

export const SCOPES = { read: "ursa:read", write: "ursa:write" } as const;

/** Что агент просит при подключении: оба права и offline_access, чтобы не входить заново каждый час. */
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

/** Какой режим дают эти права; без права читать — никакого. */
export function modeOf(scopes: readonly string[]): AccessMode | undefined {
  if (!scopes.includes(SCOPES.read)) return undefined;
  return scopes.includes(SCOPES.write) ? "write" : "read";
}

/** Какие из запрошенных прав выдать для режима. */
export function scopesFor(mode: AccessMode, requested: readonly string[]): string[] {
  return requested.filter((scope) => mode === "write" || scope !== SCOPES.write);
}

/** Режимы, которые вообще можно выдать этому запросу: агент мог не попросить право менять. */
export function offeredModes(requested: readonly string[]): AccessMode[] {
  return MODES.filter((mode) => modeOf(scopesFor(mode, requested)) === mode);
}

/** Параметры, которыми Better Auth подписывает запрос, отправляя человека на вход или согласие. */
const SIGNATURE_PARAMS = ["sig", "exp", "ba_iat", "ba_pl", "ba_param"];

/**
 * Запрос агента без подписи — чтобы отдать его серверу заново, когда владелец уже вошёл
 * (подпись живёт 10 минут, а ввод пароля может занять дольше).
 */
export function unsignedAuthorizeQuery(search: string): string {
  const params = new URLSearchParams(search);
  for (const name of SIGNATURE_PARAMS) params.delete(name);
  // Вход только что и был тем самым prompt=login; повторить — значит зациклиться.
  const prompt = params
    .get("prompt")
    ?.split(" ")
    .filter((value) => value && value !== "login");
  if (prompt?.length) params.set("prompt", prompt.join(" "));
  else params.delete("prompt");
  return params.toString();
}
