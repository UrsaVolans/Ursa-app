// Agents section inside Settings (#177, study 176 B, #593):
// Connected agents appear above the setup guide once ≥1 agent is linked; tapping a row opens
// a permissions detail sheet with two-step Disconnect confirmation.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { listConnectionsFn, revokeConnectionFn } from "~/data/connection-fns";
import { MODE_TEXT } from "~/lib/agent-access";
import { fmtTime } from "~/lib/format";

const QUERY = ["agent-connections"] as const;

type ConnectionItem = NonNullable<
  Awaited<ReturnType<typeof listConnectionsFn>>["connections"]
>[number];

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Address copied");
  } catch {
    toast("Could not copy — select and copy manually");
  }
}

export function AgentsSection() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: QUERY,
    queryFn: () => listConnectionsFn(),
    // Refetch on open in case an agent connected from another tab.
    staleTime: 0,
  });
  const [selected, setSelected] = useState<ConnectionItem | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [revoking, setRevoking] = useState(false);

  async function revoke(conn: ConnectionItem) {
    if (revoking) return;
    setRevoking(true);
    try {
      await revokeConnectionFn({ data: { id: conn.id } });
      await qc.invalidateQueries({ queryKey: QUERY });
      setSelected(null);
      setConfirming(false);
      toast("Agent disconnected");
    } catch (err) {
      console.error(err);
      toast("Could not disconnect agent");
    } finally {
      setRevoking(false);
    }
  }

  const address = data?.address;
  const connections = data?.connections ?? [];

  const connectedBlock = connections.length ? (
    <div data-slot="datacard" className="mb-sp-5">
      <p className="m-0 text-small font-medium text-ink2">Connected agents</p>
      {connections.map((c) => (
        <button
          key={c.id}
          type="button"
          data-slot="agent-row"
          className="flex w-full items-center gap-sp-4 text-left"
          aria-label={`Agent: ${c.name}`}
          onClick={() => {
            setConfirming(false);
            setSelected(c);
          }}
        >
          <span className="min-w-0 flex-1">
            {c.name}
            <small>
              {c.mode ? MODE_TEXT[c.mode].title : "No access"} ·{" "}
              {c.lastUsedAt
                ? `last used ${fmtTime(c.lastUsedAt.toISOString())}`
                : "never connected"}
            </small>
          </span>
          <Icon
            name="chevronDown"
            size={16}
            stroke={2}
            className="-rotate-90 flex-none text-ink3"
          />
        </button>
      ))}
    </div>
  ) : null;

  const guideBlock = (
    <div data-slot="datacard">
      <p className="m-0 text-small font-medium text-ink2">Connect an agent</p>
      {address ? (
        <>
          <p data-slot="datainfo">
            1. Paste this address into your agent · 2. Sign in to Ursa · 3. Choose read-only or read
            and write.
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
    </div>
  );

  const modeInfo = selected?.mode ? MODE_TEXT[selected.mode] : null;

  return (
    <>
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Agents</p>
      {connections.length > 0 ? (
        <>
          {connectedBlock}
          {guideBlock}
        </>
      ) : (
        guideBlock
      )}

      <Sheet
        open={selected !== null}
        onOpenChange={(o) => {
          if (!o && !revoking) {
            setSelected(null);
            setConfirming(false);
          }
        }}
        title={selected?.name ?? "Agent"}
      >
        {selected ? (
          <div data-slot="agent-detail" className="flex flex-col gap-sp-6">
            <div className="rounded-card bg-card p-sp-6">
              <p className="m-0 text-ui font-medium text-ink">
                {modeInfo ? modeInfo.title : "No access"}
              </p>
              <p className="m-0 mt-sp-2 text-small leading-[1.5] text-ink2">
                {modeInfo ? modeInfo.description : "This agent has no active permissions in Ursa."}
              </p>
              <p className="m-0 mt-sp-3 text-small text-ink3">
                {selected.lastUsedAt
                  ? `Last used ${fmtTime(selected.lastUsedAt.toISOString())}`
                  : "Never connected"}
              </p>
            </div>
            <p className="m-0 text-small leading-[1.5] text-ink3">
              Agents can never permanently erase data or view your photos. To change access level,
              disconnect and link again.
            </p>
            {confirming ? (
              <div className="flex flex-col gap-sp-4">
                <Button variant="danger" disabled={revoking} onClick={() => void revoke(selected)}>
                  {revoking ? "Disconnecting…" : "Disconnect"}
                </Button>
                <Button variant="ghost" disabled={revoking} onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button variant="danger" onClick={() => setConfirming(true)}>
                Disconnect agent
              </Button>
            )}
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
