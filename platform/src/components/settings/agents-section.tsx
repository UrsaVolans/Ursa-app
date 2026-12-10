// Раздел «Агенты» в настройках (#177): ключи, с которыми агенты читают Урсу через /mcp.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input } from "~/components/ui/field";
import { toast } from "~/components/ui/toast";
import { createAgentKeyFn, listAgentKeysFn, revokeAgentKeyFn } from "~/data/agent-key-fns";
import { fmtTime } from "~/lib/format";

const QUERY = ["agent-keys"] as const;

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast("Не получилось скопировать — выдели и скопируй вручную");
  }
}

/** Живёт внутри шторки: закрыли шторку — показанный ключ пропал вместе с ней. */
export function AgentsSection({ closeSheet }: { closeSheet: () => void }) {
  const qc = useQueryClient();
  const keys = useQuery({ queryKey: QUERY, queryFn: () => listAgentKeysFn() });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<{ name: string; key: string; address: string } | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      const res = await createAgentKeyFn({ data: { name: clean } });
      if (!res.ok) {
        toast("Ключей уже слишком много — отзови ненужные");
        return;
      }
      setFresh({ name: clean, key: res.key, address: `${window.location.origin}/mcp` });
      setName("");
      await qc.invalidateQueries({ queryKey: QUERY });
    } catch (err) {
      console.error(err);
      toast("Не получилось создать ключ");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string, agent: string) {
    closeSheet();
    const ok = await confirm({
      title: "Отозвать ключ?",
      text: `«${agent}» больше не сможет читать Урсу. Вернуть этот ключ нельзя, только создать новый.`,
      yes: "Отозвать",
      danger: true,
    });
    if (!ok) return;
    try {
      await revokeAgentKeyFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: QUERY });
      toast("Ключ отозван");
    } catch (err) {
      console.error(err);
      toast("Не получилось отозвать ключ");
    }
  }

  return (
    <>
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Агенты</p>
      <div data-slot="datacard">
        <p data-slot="datainfo">
          Агент с ключом читает твои дела, привычки и проекты. Менять и удалять не может.
        </p>
        {keys.data?.map((k) => (
          <div key={k.id} data-slot="agent-row">
            <span>
              {k.name}
              <small>
                {k.lastUsedAt ? `заходил ${fmtTime(k.lastUsedAt.toISOString())}` : "ещё не заходил"}
              </small>
            </span>
            <button
              type="button"
              aria-label={`Отозвать ключ: ${k.name}`}
              onClick={() => void revoke(k.id, k.name)}
            >
              Отозвать
            </button>
          </div>
        ))}
        {fresh ? (
          <>
            <p data-slot="datainfo">
              Ключ для «{fresh.name}» показывается один раз. Вставь его в настройки агента, а в чаты
              не присылай.
            </p>
            <code data-slot="agent-code" data-testid="agent-address">
              {fresh.address}
            </code>
            <Button variant="ghost" onClick={() => void copy(fresh.address, "Адрес скопирован")}>
              Скопировать адрес
            </Button>
            <code data-slot="agent-code" data-testid="agent-key">
              {fresh.key}
            </code>
            <Button onClick={() => void copy(fresh.key, "Ключ скопирован")}>
              Скопировать ключ
            </Button>
            <p data-slot="datainfo">Если агент спросит имя заголовка: x-api-key</p>
            <Button variant="ghost" onClick={() => setFresh(null)}>
              Готово
            </Button>
          </>
        ) : (
          <form data-slot="datacard" onSubmit={(e) => void create(e)}>
            <Input
              aria-label="Имя агента"
              placeholder="Имя агента, например Claude"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mb-0"
            />
            <Button type="submit" variant="ghost" disabled={!name.trim() || busy}>
              Создать ключ
            </Button>
          </form>
        )}
      </div>
    </>
  );
}
