// Agent OAuth consent screen (#177, #661): owner picks access level or cancels.
// Plain HTML form so it works with or without JavaScript; buttons lock while submitting.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { consentClientFn } from "~/data/connection-fns";
import { MODE_TEXT, offeredModes } from "~/lib/agent-access";
import { answerConsent } from "~/server/oauth";

/** Agent request query arrives packed in a single parameter to preserve formatting (oauth.ts). */
function unpack(q: string): string {
  try {
    return atob(q.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return "";
  }
}

function hostOf(url: string | null): string {
  try {
    return new URL(url ?? "").host;
  } catch {
    return "";
  }
}

export const Route = createFileRoute("/oauth/consent")({
  validateSearch: (search: Record<string, unknown>): { q?: string } => ({
    q: typeof search.q === "string" ? search.q : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const query = unpack(deps.q ?? "");
    const params = new URLSearchParams(query);
    const clientId = params.get("client_id");
    if (!clientId) return null;
    return {
      query,
      client: await consentClientFn({ data: { clientId } }),
      returnsTo: hostOf(params.get("redirect_uri")),
      modes: offeredModes((params.get("scope") ?? "").split(" ")),
    };
  },
  head: () => ({ meta: [{ title: "Connect agent · Ursa" }] }),
  server: {
    handlers: {
      POST: ({ request }) => answerConsent(request),
    },
  },
  component: ConsentPage,
});

function ConsentPage() {
  const request = Route.useLoaderData();
  const [submitting, setSubmitting] = useState(false);

  return (
    <main data-slot="auth-screen">
      <div data-slot="auth-bg" data-auth-kind="consent" aria-hidden="true">
        <i data-slot="auth-shore" />
      </div>
      <div data-slot="consent-wrap">
        <div data-slot="consent-mark-row" aria-hidden="true">
          <div data-slot="auth-mark">
            <i data-slot="auth-mark-bear" />
            <i data-slot="auth-mark-stars" />
          </div>
        </div>
        <section data-slot="auth-sheet">
          {request ? (
            <form
              method="post"
              action="/oauth/consent"
              onSubmit={(e) => {
                if (submitting) {
                  e.preventDefault();
                  return;
                }
                // In a task of its own: a microtask runs before the form is serialized, and a
                // disabled button drops "decision", which reads as a refusal.
                setTimeout(() => setSubmitting(true));
              }}
            >
              <h1>{request.client} wants to connect to Ursa</h1>
              {request.returnsTo ? (
                <p data-slot="consent-sub">
                  After you answer, you will return to {request.returnsTo}.
                </p>
              ) : null}
              <input type="hidden" name="oauth_query" value={request.query} />
              <div data-slot="consent-choices">
                {request.modes.map((mode) => (
                  <label key={mode} data-slot="consent-choice">
                    <input
                      type="radio"
                      name="mode"
                      value={mode}
                      defaultChecked={mode === "read"}
                      className="sr-only"
                    />
                    <span data-slot="consent-ring" aria-hidden="true" />
                    <span>
                      <span data-slot="consent-choice-title">{MODE_TEXT[mode].title}</span>
                      <span data-slot="consent-choice-desc">{MODE_TEXT[mode].description}</span>
                    </span>
                  </label>
                ))}
              </div>
              {request.modes.length ? (
                <>
                  <p data-slot="consent-note">
                    Agents can never erase data or see photos. You can disconnect them at any time
                    in Settings.
                  </p>
                  <div data-slot="consent-actions">
                    <Button type="submit" name="decision" value="allow" disabled={submitting}>
                      Connect
                    </Button>
                    <Button
                      type="submit"
                      name="decision"
                      value="deny"
                      variant="ghost"
                      disabled={submitting}
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p data-slot="consent-note">The agent did not request access to data.</p>
                  <div data-slot="consent-actions">
                    <Button
                      type="submit"
                      name="decision"
                      value="deny"
                      variant="ghost"
                      disabled={submitting}
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              )}
            </form>
          ) : (
            <>
              <h1>This request has expired</h1>
              <p data-slot="consent-sub">Start connecting again in the agent app.</p>
              <div data-slot="consent-actions">
                <Button variant="ghost" asChild>
                  <a href="/">Open Ursa</a>
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
