import { useCallback } from "react";
import type { OAuthProvider, UseOAuthReturn } from "@quellix/types";
import { useQuellix } from "./context";
import { useAsyncAction } from "./useAsyncAction";

/**
 * Social sign-in.
 *
 *   signInWith("github", "https://app.example.com/oauth/callback")
 *
 * sends the browser to the provider. Quellix redirects back to the callback
 * page with ?code=..., where handleCallback() exchanges it and signs the
 * user in. The callback URL's origin must be listed in the project's
 * allowedCallbackUrls — OAuth is off until at least one is.
 */
export function useOAuth(): UseOAuthReturn {
  const { client, setSignedIn } = useQuellix();
  const { isLoading, error, run } = useAsyncAction();

  const signInWith = useCallback(
    (provider: OAuthProvider, redirectUrl?: string) => {
      const target = redirectUrl ?? window.location.href.split(/[?#]/)[0];
      window.location.assign(client.getOAuthUrl(provider, target));
    },
    [client],
  );

  const handleCallback = useCallback(
    (url?: string) =>
      run(async () => {
        const current = new URL(url ?? window.location.href);
        const providerError = current.searchParams.get("error");
        if (providerError) {
          throw new Error(`Sign-in was not completed (${providerError}).`);
        }
        const code = current.searchParams.get("code");
        if (!code) return null;

        await client.exchangeOAuthCode(code);

        // The code is single-use: drop it from the address bar so a reload
        // doesn't try to exchange it again.
        if (!url && typeof window !== "undefined" && window.history?.replaceState) {
          current.searchParams.delete("code");
          window.history.replaceState(window.history.state, "", current.toString());
        }

        const session = await client.getSession();
        setSignedIn(session.data!.user);
        return session.data!.user;
      }, "OAuth sign-in failed"),
    [client, run, setSignedIn],
  );

  return { signInWith, handleCallback, isLoading, error };
}
