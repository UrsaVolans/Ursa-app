// Agents section inside Settings (#177): MCP endpoint URL and connected agent list.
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
    toast("Address copied");
  } catch {
    toast("Could not copy — select and copy manually");
  }
}

export function AgentsSection({ closeSheet }: { closeSheet: () => void }) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: QUERY,
    queryFn: () => listConnectionsFn(),
    // Refetch on open in case an agent connected from another tab.
    staleTime: 0,
  });

  async function revoke(id: string, agent: string) {
    closeSheet();
    const ok = await confirm({
      title: "Disconnect agent?",
      text: `“${agent}” will lose access to Ursa immediately. Reconnect only by linking again.`,
      yes: "Disconnect",
      no: "Cancel",
      danger: true,
    });
    if (!ok) return;
    try {
      await revokeConnectionFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: QUERY });
      toast("Agent disconnected");
    } catch (err) {
      console.error(err);
      toast("Could not disconnect agent");
    }
  }

  const address = data?.address;

  return (
    <>
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Agents</p>
      <div data-slot="datacard">
        {address ? (
          <>
            <p data-slot="datainfo">
              Give an agent this address. It will open Ursa, and you choose read-only or read and
              write.
            </p>
            <code data-slot="agent-code" data-testid="agent-address">
              {address}
            </code>
            <Button variant="ghost" onClick={() => void copy(address)}>
              Copy address
            </Button>
          </>
        ) : data ? (
          <p data-slot="datainfo">Agent sign-in is not configured on the server yet.</p>
        ) : null}
        {data?.connections.map((c) => (
          <div key={c.id} data-slot="agent-row">
            <span>
              {c.name}
              <small>
                {c.mode ? MODE_TEXT[c.mode].title : "No access"} ·{" "}
                {c.lastUsedAt
                  ? `last used ${fmtTime(c.lastUsedAt.toISOString())}`
                  : "never connected"}
              </small>
            </span>
            <button
              type="button"
              aria-label={`Disconnect: ${c.name}`}
              onClick={() => void revoke(c.id, c.name)}
            >
              Disconnect
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
