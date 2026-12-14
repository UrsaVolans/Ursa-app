// Поддельный GitHub: наружу запросы не уходят, всё проверяется на выдуманных данных.
import { describe, expect, test } from "bun:test";
import { FEEDBACK_LABELS, GITHUB_ISSUES_URL, createFeedbackSender } from "./feedback";

type Payload = { title: string; body: string; labels: string[] };
type Call = { url: string; init: RequestInit; payload: Payload };

function fakeGithub(makeResponse: () => Response) {
  const calls: Call[] = [];
  const fetch = async (input: string, init: RequestInit) => {
    if (input !== GITHUB_ISSUES_URL) throw new Error(`Внешний запрос в тесте запрещён: ${input}`);
    calls.push({ url: input, init, payload: JSON.parse(String(init.body)) as Payload });
    return makeResponse();
  };
  return { calls, fetch };
}

function configured(fetch: (input: string, init: RequestInit) => Promise<Response>) {
  return createFeedbackSender({
    fetch,
    env: () => "fake-test-token",
    now: () => Date.UTC(2026, 11, 8, 12),
    log: () => {},
  });
}

const status = (code: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status: code,
    headers: { "Content-Type": "application/json" },
  });

describe("отзыв в Issues", () => {
  test("идея: заголовок и текст обрезаны, экран и метки как в задаче", async () => {
    const { calls, fetch } = fakeGithub(() => status(201, { number: 42 }));
    const logs: string[] = [];
    let envName = "";
    const send = createFeedbackSender({
      fetch,
      env: (name) => {
        envName = name;
        return "fake-test-token";
      },
      now: () => Date.UTC(2026, 11, 8, 12),
      log: (m) => logs.push(m),
    });

    const result = await send({
      kind: "idea",
      title: "  Новая кнопка  ",
      text: "  Первая строка\nВторая строка  ",
      screen: "  Проекты  ",
    });

    expect(result).toEqual({ ok: true, number: 42 });
    expect(envName).toBe("URSA_GITHUB_TOKEN");
    expect(calls).toHaveLength(1);
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe(
      "Bearer fake-test-token",
    );
    expect(calls[0]!.payload.title).toBe("Новая кнопка");
    expect(calls[0]!.payload.body).toMatch(
      /^Первая строка\nВторая строка\n\nScreen: Проекты, sent from Ursa \d{2}\.\d{2}\.\d{4}$/,
    );
    expect(calls[0]!.payload.labels).toEqual([...FEEDBACK_LABELS]);
    expect(logs).toEqual([]);
    expect(JSON.stringify(result)).not.toContain("fake-test-token");
  });

  test('bug: the text ends with "Type: bug", same labels', async () => {
    const { calls, fetch } = fakeGithub(() => status(201, { number: 43 }));
    const send = configured(fetch);

    const result = await send({ kind: "bug", title: "Выдуманный сбой", text: "", screen: "Сферы" });

    expect(result).toEqual({ ok: true, number: 43 });
    expect(calls[0]!.payload.body).toMatch(
      /^Screen: Сферы, sent from Ursa \d{2}\.\d{2}\.\d{4}\n\nType: bug$/,
    );
    expect(calls[0]!.payload.labels).toEqual([...FEEDBACK_LABELS]);
    expect(calls[0]!.payload.labels).not.toContain("bug");
  });

  test("без экрана — «не указан», пустой текст не мешает", async () => {
    const { calls, fetch } = fakeGithub(() => status(201, { number: 44 }));
    const send = configured(fetch);

    expect((await send({ kind: "idea", title: "Без экрана" })).ok).toBe(true);
    expect(calls[0]!.payload.body).toMatch(/^Screen: not specified, sent from Ursa /);
  });

  test("кривой отзыв до GitHub не доходит", async () => {
    const { calls, fetch } = fakeGithub(() => status(201, { number: 1 }));
    const send = configured(fetch);
    const bad = [
      null,
      [],
      {},
      { kind: "other", title: "Что-то" },
      { kind: "idea", title: "   " },
      { kind: "idea", title: "д".repeat(121) },
      { kind: "idea", title: "Нормально", text: "т".repeat(4001) },
      { kind: "idea", title: 12 },
    ];
    for (const input of bad) {
      expect(await send(input)).toEqual({ ok: false, code: "invalid_feedback" });
    }
    expect(calls).toHaveLength(0);
  });

  test("без URSA_GITHUB_TOKEN — not_configured и ни одного запроса", async () => {
    const { calls, fetch } = fakeGithub(() => status(201, { number: 1 }));
    const send = createFeedbackSender({
      fetch,
      env: () => undefined,
      now: () => Date.UTC(2026, 11, 8, 12),
      log: () => {},
    });

    expect(await send({ kind: "idea", title: "Выдуманная идея" })).toEqual({
      ok: false,
      code: "not_configured",
    });
    expect(calls).toHaveLength(0);
  });

  test("лимит 20 отправок в час, через час снова можно", async () => {
    const { calls, fetch } = fakeGithub(() => status(201, { number: 1 }));
    let now = Date.UTC(2026, 11, 8, 12);
    const send = createFeedbackSender({
      fetch,
      env: () => "fake-test-token",
      now: () => now,
      log: () => {},
    });

    for (let i = 0; i < 20; i += 1) {
      expect((await send({ kind: "idea", title: `Проверка ${i}` })).ok).toBe(true);
    }
    expect(await send({ kind: "idea", title: "Двадцать первая" })).toEqual({
      ok: false,
      code: "rate_limited",
    });
    expect(calls).toHaveLength(20);

    now += 3_600_001;
    expect((await send({ kind: "idea", title: "После часа" })).ok).toBe(true);
    expect(calls).toHaveLength(21);
  });

  test("ошибка GitHub: код, статус и сообщение — без токена в ответе и логе", async () => {
    const message = "Resource not accessible by integration";
    const { fetch } = fakeGithub(() => status(403, { message }));
    const logs: string[] = [];
    const send = createFeedbackSender({
      fetch,
      env: () => "fake-test-token",
      now: () => Date.UTC(2026, 11, 8, 12),
      log: (m) => logs.push(m),
    });

    const result = await send({ kind: "idea", title: "Выдуманная идея" });

    expect(result).toEqual({ ok: false, code: "github_error", status: 403, message });
    expect(logs).toEqual([`feedback: GitHub ответил 403 ${message}`]);
    expect(JSON.stringify(result)).not.toContain("fake-test-token");
    expect(logs.join("\n")).not.toContain("fake-test-token");
  });

  test("GitHub недоступен: github_unavailable, в логе только имя ошибки", async () => {
    const logs: string[] = [];
    const send = createFeedbackSender({
      fetch: async () => {
        throw new TypeError("network down");
      },
      env: () => "fake-test-token",
      now: () => Date.UTC(2026, 11, 8, 12),
      log: (m) => logs.push(m),
    });

    expect(await send({ kind: "idea", title: "Выдуманная идея" })).toEqual({
      ok: false,
      code: "github_unavailable",
    });
    expect(logs).toEqual(["feedback: GitHub недоступен: TypeError"]);
    expect(logs.join("\n")).not.toContain("fake-test-token");
  });
});
