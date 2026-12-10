// Раздел «Агенты» в настройках (#177): адрес для подключения и список тех, кто подключён.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { toast } from "~/components/ui/toast";
import { listConnectionsFn, revokeConnectionFn } from "~/data/connection-fns";
import { MODE_TEXT } from "~/lib/agent-access";
import { fmtTime } from "~/lib/format";

const QUERY = ["agent-connections"] as const;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Адрес скопирован");
  } catch {
    toast("Не получилось скопировать — выдели и скопируй вручную");
  }
}

export function AgentsSection({ closeSheet }: { closeSheet: () => void }) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: QUERY,
    queryFn: () => listConnectionsFn(),
    // Подключают агента в другой вкладке — открыли настройки, список свежий.
    staleTime: 0,
  });

  async function revoke(id: string, agent: string) {
    closeSheet();
    const ok = await confirm({
      title: "Отключить агента?",
      text: `«${agent}» сразу потеряет доступ к Урсе. Вернуть можно, только подключив заново.`,
      yes: "Отключить",
      danger: true,
    });
    if (!ok) return;
    try {
      await revokeConnectionFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: QUERY });
      toast("Агент отключён");
    } catch (err) {
      console.error(err);
      toast("Не получилось отключить агента");
    }
  }

  const address = data?.address;

  return (
    <>
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Агенты</p>
      <div data-slot="datacard">
        {address ? (
          <>
            <p data-slot="datainfo">
              Дай агенту этот адрес. Он откроет страницу Урсы, и там ты выберешь: только читать или
              читать и менять.
            </p>
            <code data-slot="agent-code" data-testid="agent-address">
              {address}
            </code>
            <Button variant="ghost" onClick={() => void copy(address)}>
              Скопировать адрес
            </Button>
          </>
        ) : data ? (
          <p data-slot="datainfo">Вход для агентов ещё не настроен на сервере.</p>
        ) : null}
        {data?.connections.map((c) => (
          <div key={c.id} data-slot="agent-row">
            <span>
              {c.name}
              <small>
                {c.mode ? MODE_TEXT[c.mode].title : "Без доступа"} ·{" "}
                {c.lastUsedAt ? `заходил ${fmtTime(c.lastUsedAt.toISOString())}` : "ещё не заходил"}
              </small>
            </span>
            <button
              type="button"
              aria-label={`Отключить: ${c.name}`}
              onClick={() => void revoke(c.id, c.name)}
            >
              Отключить
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
