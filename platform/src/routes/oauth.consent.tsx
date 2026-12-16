import { createFileRoute } from "@tanstack/react-router";
import { Button } from "~/components/ui/button";
import { consentClientFn } from "~/data/connection-fns";
import { MODE_TEXT, offeredModes } from "~/lib/agent-access";
import { answerConsent } from "~/server/oauth";

// Agent OAuth consent screen (#177): owner picks scope or denies access.
// Plain HTML form without JavaScript, matching the login page.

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
  head: () => ({ meta: [{ title: "Connect agent · Ursa App" }] }),
  server: {
    handlers: {
      POST: ({ request }) => answerConsent(request),
    },
  },
  component: ConsentPage,
});

function ConsentPage() {
  const request = Route.useLoaderData();
  return (
    <main
      data-slot="auth-screen"
      className="grid min-h-screen place-items-center p-sp-9 font-login text-input text-ink"
    >
      <div
        data-slot="auth-card"
        className="w-full max-w-login-width rounded-card px-sp-9 py-login-pad"
      >
        {request ? (
          <form method="post" action="/oauth/consent">
            <h1 className="mt-0 mb-sp-6 text-login-title font-bold tracking-[-0.015em]">
              {request.client} wants to connect to Ursa
            </h1>
            {request.returnsTo ? (
              <p className="mt-0 mb-sp-8 text-small text-ink2">
                After you respond, you will return to {request.returnsTo}
              </p>
            ) : null}
            <input type="hidden" name="oauth_query" value={request.query} />
            {request.modes.map((mode) => (
              <label
                key={mode}
                className="mb-sp-6 flex gap-sp-6 rounded-sm border border-login-line p-sp-7 has-checked:border-accent"
              >
                <input
                  type="radio"
                  name="mode"
                  value={mode}
                  defaultChecked={mode === "read"}
                  className="accent-accent"
                />
                <span>
                  <span className="block font-semibold">{MODE_TEXT[mode].title}</span>
                  <span className="block text-small text-ink2">{MODE_TEXT[mode].description}</span>
                </span>
              </label>
            ))}
            {request.modes.length ? (
              <Button type="submit" name="decision" value="allow" className="w-full">
                Connect
              </Button>
            ) : (
              <p className="text-body text-login-error">
                The agent did not request access to data.
              </p>
            )}
            <Button
              type="submit"
              name="decision"
              value="deny"
              variant="ghost"
              className="mt-sp-6 w-full"
            >
              Cancel
            </Button>
          </form>
        ) : (
          <>
            <p className="mt-0 text-body">
              Request expired. Start connecting again in the agent app.
            </p>
            <a href="/" className="text-body font-semibold text-accent">
              Open Ursa
            </a>
          </>
        )}
      </div>
    </main>
  );
}
