// The "Idea or bug" feedback becomes an issue in the repository UrsaVolans/Ursa-app (#202).
// It mirrors the /api/feedback block of server/server.js: the same checks, a limit of 20 per hour and the same codes.
// The GitHub token is read only from URSA_GITHUB_TOKEN and never reaches logs or responses.
import { z } from "zod";

export const GITHUB_ISSUES_URL = "https://api.github.com/repos/UrsaVolans/Ursa-app/issues";
export const FEEDBACK_LABELS = ["priority: medium"] as const;
export const MAX_PER_HOUR = 20;
export const MAX_TITLE = 120;
export const MAX_TEXT = 4000;

const feedbackInput = z.object({
  kind: z.enum(["bug", "idea"]),
  title: z.string().trim().min(1).max(MAX_TITLE),
  text: z.string().trim().max(MAX_TEXT).optional(),
  screen: z.string().trim().optional(),
});

export type FeedbackKind = z.infer<typeof feedbackInput>["kind"];

export type FeedbackResult =
  | { ok: true; number: number | null }
  | {
      ok: false;
      code:
        | "invalid_feedback"
        | "not_configured"
        | "rate_limited"
        | "github_unavailable"
        | "github_error";
      status?: number;
      message?: string;
    };

export type FeedbackDeps = {
  /** Подменяется в тесте: наружу запросы не уходят. */
  fetch: (input: string, init: RequestInit) => Promise<Response>;
  /** Имя переменной — как в прототипе: URSA_GITHUB_TOKEN. */
  env: (name: string) => string | undefined;
  now: () => number;
  /** В лог — только статус и короткое сообщение GitHub, без заголовка отзыва и токена. */
  log: (message: string) => void;
};

const defaultDeps: FeedbackDeps = {
  fetch: (input, init) => fetch(input, init),
  env: (name) => process.env[name],
  now: () => Date.now(),
  log: (message) => console.error(message),
};

/** Дата внизу задачи — как в прототипе: 08.12.2026. */
function sentDate(ms: number): string {
  return new Date(ms).toLocaleDateString("ru-RU");
}

/**
 * Отправитель с собственной памятью лимита. В приложении — один общий (ниже),
 * в тесте — свой, чтобы проверки не мешали друг другу.
 */
export function createFeedbackSender(deps: FeedbackDeps = defaultDeps) {
  const sentAt: number[] = [];

  return async function sendFeedback(input: unknown): Promise<FeedbackResult> {
    const parsed = feedbackInput.safeParse(input);
    if (!parsed.success) return { ok: false, code: "invalid_feedback" };
    const { kind, title, text = "", screen = "" } = parsed.data;

    const token = String(deps.env("URSA_GITHUB_TOKEN") || "").trim();
    if (!token) return { ok: false, code: "not_configured" };

    const now = deps.now();
    const hourAgo = now - 3_600_000;
    while (sentAt.length && sentAt[0]! < hourAgo) sentAt.shift();
    if (sentAt.length >= MAX_PER_HOUR) return { ok: false, code: "rate_limited" };
    // Как в прототипе: попытка считается, даже если GitHub потом ответит ошибкой.
    sentAt.push(now);

    const footer = `Screen: ${screen || "not specified"}, sent from Ursa ${sentDate(now)}`;
    const body = [
      text,
      footer,
      // There is no separate bug label: the type is a line at the end.
      kind === "bug" ? "Type: bug" : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    let response: Response;
    try {
      response = await deps.fetch(GITHUB_ISSUES_URL, {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "Ursa-App",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({ title, body, labels: [...FEEDBACK_LABELS] }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (e) {
      deps.log(`feedback: GitHub недоступен: ${e instanceof Error ? e.name : "unknown"}`);
      return { ok: false, code: "github_unavailable" };
    }

    if (!response.ok) {
      let message = "";
      try {
        const data = (await response.json()) as { message?: unknown };
        if (typeof data.message === "string") message = data.message.slice(0, 160);
      } catch {
        /* тело ответа не JSON — остаётся только статус */
      }
      deps.log(`feedback: GitHub ответил ${response.status}${message ? ` ${message}` : ""}`);
      return { ok: false, code: "github_error", status: response.status, message };
    }

    let number: number | null = null;
    try {
      const data = (await response.json()) as { number?: unknown };
      if (typeof data.number === "number" && Number.isFinite(data.number)) number = data.number;
    } catch {
      /* номер не обязателен: задача уже создана */
    }
    return { ok: true, number };
  };
}

/** Общий отправитель приложения: лимит 20 в час на процесс, как в прототипе. */
export const sendFeedback = createFeedbackSender();
