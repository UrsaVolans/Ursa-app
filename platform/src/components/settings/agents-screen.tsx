// Agents screen (#177, #661): connected MCP agents, setup guide, and permissions sheet.
// Target: docs/design-reference.md, "Agents".
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import { Button, Round } from "~/components/ui/button";
import { Notice } from "~/components/ui/notice";
import { Sheet } from "~/components/ui/sheet";
import {
  ListSkeleton,
  LoadErrorState,
  SaveErrorStrip,
  useDelayedLoading,
} from "~/components/ui/state";
import { toast } from "~/components/ui/toast";
import { listConnectionsFn, revokeConnectionFn } from "~/data/connection-fns";
import { MODE_TEXT } from "~/lib/agent-access";
import { fmtRecentTime } from "~/lib/format";

const QUERY = ["agent-connections"] as const;
const COPIED_MS = 2000;

type ConnectionItem = NonNullable<
  Awaited<ReturnType<typeof listConnectionsFn>>["connections"]
>[number];

function lastUsedLabel(lastUsedAt: Date | null): string {
  return lastUsedAt ? `Last used ${fmtRecentTime(lastUsedAt)}` : "Not used yet";
}

export function AgentsScreen() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: QUERY,
    queryFn: () => listConnectionsFn(),
    staleTime: 0,
    retry: false,
  });
  const [selected, setSelected] = useState<ConnectionItem | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [revokeFailed, setRevokeFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      toast("Could not copy address");
    }
  }

  async function revoke(conn: ConnectionItem) {
    if (revoking) return;
    setRevoking(true);
    setRevokeFailed(false);
    try {
      await revokeConnectionFn({ data: { id: conn.id } });
      await qc.invalidateQueries({ queryKey: QUERY });
      setSelected(null);
      setConfirming(false);
      toast(`${conn.name} disconnected`);
    } catch (err) {
      console.error(err);
      setRevokeFailed(true);
    } finally {
      setRevoking(false);
    }
  }

  const showSkeleton = useDelayedLoading(query.isPending && !query.data);
  const emptyError = query.isError && !query.data;
  const offlineCached = query.isError && Boolean(query.data);
  const address = query.data?.address ?? null;
  const connections = query.data?.connections ?? [];

  const connectedSection = (
    <>
      <h2 data-slot="set-heading">
        Connected agents<span>{connections.length}</span>
      </h2>
      {connections.length === 0 ? (
        <div data-slot="set-box">
          <div data-slot="set-box-empty">
            No agents connected yet. Copy the MCP address to link one.
          </div>
        </div>
      ) : (
        <div data-slot="set-box" data-list="">
          {connections.map((c) => {
            const write = c.mode === "write";
            const pill = c.mode ? MODE_TEXT[c.mode].title : "No access";
            return (
              <button
                key={c.id}
                type="button"
                data-slot="agent-row"
                aria-label={`Agent: ${c.name}`}
                onClick={() => {
                  setConfirming(false);
                  setRevokeFailed(false);
                  setSelected(c);
                }}
              >
                <span data-slot="agent-row-main">
                  <span data-slot="agent-row-head">
                    <span data-slot="agent-row-name">{c.name}</span>
                    <span data-slot="agent-pill" data-write={write ? "" : undefined}>
                      {pill}
                    </span>
                  </span>
                  <small data-slot="agent-row-sub">{lastUsedLabel(c.lastUsedAt)}</small>
                </span>
                <Icon name="chevronRight" size={16} stroke={1.8} className="flex-none text-ink3" />
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  const guideSection = (
    <>
      <h2 data-slot="set-heading">Connect an agent</h2>
      <div data-slot="set-box">
        {address ? (
          <>
            <p>
              Connect Claude, Codex or ChatGPT to Ursa over MCP. Agents can never erase data or see
              photos.
            </p>
            <div data-slot="agent-url">
              <code data-testid="agent-address">{address}</code>
              <button
                type="button"
                data-slot="agent-copy"
                onClick={() => void copyAddress(address)}
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <ol data-slot="agent-steps">
              <li>
                <i>1</i>
                <span>Paste this address in your agent&rsquo;s MCP settings.</span>
              </li>
              <li>
                <i>2</i>
                <span>Sign in to Ursa when the browser opens.</span>
              </li>
              <li>
                <i>3</i>
                <span>
                  Choose <strong>Read only</strong> or <strong>Read &amp; write</strong>.
                </span>
              </li>
            </ol>
          </>
        ) : (
          <p>Agent sign-in is not configured on the server yet.</p>
        )}
      </div>
    </>
  );

  const selectedModeTitle = selected?.mode ? MODE_TEXT[selected.mode].title : "No access";
  const selectedWrite = selected?.mode === "write";

  return (
    <section aria-label="Agents" data-sec-page="agents">
      <SecondarySky />
      <div data-slot="sec-head">
        <Round asChild aria-label="Back">
          <Link to="/menu" search={{ settings: "1" }}>
            <Icon name="back" size={20} stroke={1.9} />
          </Link>
        </Round>
        <h1>Agents</h1>
      </div>
      <div data-slot="sec-panel">
        <SecondaryScroll>
          {offlineCached ? (
            <Notice
              role="alert"
              icon="cloudOff"
              title="No connection"
              text="Changes will not be saved"
              action={{ label: "Try again", run: () => void query.refetch() }}
            />
          ) : null}
          {emptyError ? (
            <LoadErrorState what="agents" onRetry={() => void query.refetch()} />
          ) : showSkeleton ? (
            <ListSkeleton label="Loading agents" />
          ) : query.data ? (
            connections.length > 0 ? (
              <>
                {connectedSection}
                {guideSection}
              </>
            ) : (
              <>
                {guideSection}
                {connectedSection}
              </>
            )
          ) : null}
        </SecondaryScroll>
      </div>

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !revoking) {
            setSelected(null);
            setConfirming(false);
            setRevokeFailed(false);
          }
        }}
        title={selected?.name ?? "Agent"}
      >
        {selected ? (
          <div data-slot="agent-detail">
            {revokeFailed ? (
              <SaveErrorStrip text="Not disconnected. Tap Confirm disconnect to try again." />
            ) : null}
            <p data-slot="agent-sub">
              {selectedModeTitle} · {lastUsedLabel(selected.lastUsedAt)}
            </p>
            <div data-slot="agent-perms">
              <div>
                <Icon name="check" size={15} stroke={2.2} />
                <span>View tasks, habits, projects and spheres</span>
              </div>
              {selectedWrite ? (
                <>
                  <div>
                    <Icon name="check" size={15} stroke={2.2} />
                    <span>Add, complete, move and archive tasks; mark habits</span>
                  </div>
                  <div data-blocked="">
                    <Icon name="minus" size={15} stroke={2.2} />
                    <span>Cannot erase data permanently or view photos</span>
                  </div>
                </>
              ) : (
                <div data-blocked="">
                  <Icon name="minus" size={15} stroke={2.2} />
                  <span>Cannot change anything or view photos</span>
                </div>
              )}
            </div>
            <p data-slot="agent-note">To change access level, disconnect and connect again.</p>
            <div data-slot="sheet-stack">
              {confirming ? (
                <>
                  <Button
                    variant="danger"
                    disabled={revoking || offlineCached}
                    onClick={() => void revoke(selected)}
                  >
                    {revoking ? "Disconnecting…" : "Confirm disconnect — revoke now"}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={revoking}
                    onClick={() => {
                      setConfirming(false);
                      setRevokeFailed(false);
                    }}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="danger"
                    disabled={offlineCached}
                    onClick={() => setConfirming(true)}
                  >
                    Disconnect agent
                  </Button>
                  <Button variant="ghost" onClick={() => setSelected(null)}>
                    Done
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </Sheet>
    </section>
  );
}
