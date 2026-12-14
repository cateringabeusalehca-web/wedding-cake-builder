import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type AuthorizationDetails = {
  client?: { name?: string };
  redirect_uri?: string;
  scope?: string;
  scopes?: string[];
  redirect_url?: string;
  redirect_to?: string;
};
type OAuthResult = { data: AuthorizationDetails | null; error: { message: string } | null };
type OAuthNamespace = {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult>;
  approveAuthorization: (id: string) => Promise<OAuthResult>;
  denyAuthorization: (id: string) => Promise<OAuthResult>;
};
function oauth(): OAuthNamespace {
  const provider = (supabase.auth as unknown as { oauth?: OAuthNamespace }).oauth;
  if (!provider) throw new Error("Account connections are temporarily unavailable. Please try again later.");
  return provider;
}
const failureMessage = (error: unknown) => error instanceof Error ? error.message : "The connection could not be completed. Please try again.";

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<AuthorizationDetails | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setDetails(null);
    setError(null);
    setBusy(false);
    (async () => {
      try {
        if (!authorizationId) throw new Error("This connection link is incomplete. Start the connection again from your assistant.");
        const { data: sess, error: sessionError } = await supabase.auth.getSession();
        if (!active) return;
        if (sessionError) throw new Error(sessionError.message);
        if (!sess.session) {
          const next = window.location.pathname + window.location.search + window.location.hash;
          window.location.assign("/auth?next=" + encodeURIComponent(next));
          return;
        }
        setEmail(sess.session.user.email ?? "Signed-in account");
        const { data, error: detailsError } = await oauth().getAuthorizationDetails(authorizationId);
        if (!active) return;
        if (detailsError) throw new Error(detailsError.message);
        const immediate = data?.redirect_url ?? data?.redirect_to;
        if (immediate && !data?.client) { window.location.assign(immediate); return; }
        if (!data?.client) throw new Error("This connection request is invalid or expired. Start again from your assistant.");
        setDetails(data);
      } catch (failure) {
        if (active) setError(failureMessage(failure));
      }
    })();
    return () => { active = false; };
  }, [authorizationId]);

  async function decide(approve: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error: decideError } = approve
        ? await oauth().approveAuthorization(authorizationId)
        : await oauth().denyAuthorization(authorizationId);
      if (decideError) throw new Error(decideError.message);
      const target = data?.redirect_url ?? data?.redirect_to;
      if (!target) throw new Error("The connection did not return a destination. Please try again.");
      window.location.assign(target);
    } catch (failure) {
      setError(failureMessage(failure));
      setBusy(false);
    }
  }
  const clientName = details?.client?.name ?? "your assistant";
  const scopes = details?.scopes ?? details?.scope?.split(" ").filter(Boolean) ?? [];
  const scopeLabels: Record<string, string> = { openid: "Identify your account", email: "Share your email address", profile: "Share your basic profile" };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-md border border-border bg-card p-8 shadow-sm">
        {!details && error ? (
          <>
            <h1 className="heading-display text-2xl mb-3">Connection unavailable</h1>
            <p role="alert" className="text-sm text-muted-foreground">{error}</p>
          </>
        ) : !details ? (
          <p role="status" className="text-sm text-muted-foreground">Loading connection request…</p>
        ) : (
          <>
            <h1 className="heading-display text-2xl sm:text-3xl mb-3">Connect {clientName} to Wedding Cake Builder</h1>
            <p className="text-sm text-muted-foreground mb-4">Signed in as {email}</p>
            {details.redirect_uri && <p className="text-sm text-muted-foreground mb-4 break-all">Return to: {details.redirect_uri}</p>}
            <p className="text-sm mb-4">This lets {clientName} use this app as you: view cake requests, read design details, and update request statuses.</p>
            {!!scopes.length && <ul className="text-sm mb-4 space-y-2">{scopes.map(scope => <li key={scope}>{scopeLabels[scope] ?? `Additional permission requested: ${scope}`}</li>)}</ul>}
            <p className="text-sm text-muted-foreground mb-6">Your existing account permissions still apply. Only administrators can access cake requests.</p>
            {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
            <div className="flex flex-col gap-3">
              <Button className="btn-gold w-full" disabled={busy} onClick={() => decide(true)}>{busy ? "Connecting…" : "Approve connection"}</Button>
              <Button variant="outline" className="w-full" disabled={busy} onClick={() => decide(false)}>Cancel connection</Button>
              <Button variant="ghost" disabled={busy} onClick={async () => {
                const { error: signOutError } = await supabase.auth.signOut();
                if (signOutError) { setError(signOutError.message); return; }
                const next = window.location.pathname + window.location.search + window.location.hash;
                window.location.assign("/auth?next=" + encodeURIComponent(next));
              }}>Use another account</Button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
