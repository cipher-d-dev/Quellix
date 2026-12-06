import { useCallback } from "react";
import type {
  QuelixUser,
  SignInInput,
  SignInResult,
  SignUpInput,
  UseAuthReturn,
} from "@quellix/types";
import { useQuellix } from "./context";

function message(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function useAuth(): UseAuthReturn {
  const { client, auth, setAuth, setSignedIn, setSignedOut } = useQuellix();

  /**
   * Signs in with email + password. Resolves to { status: "complete", user },
   * or to { status: "needs_2fa", twoFactorToken } when the user has 2FA on —
   * finish with use2FA().verifySignIn(twoFactorToken, code).
   */
  const signIn = useCallback(
    async (input: SignInInput): Promise<SignInResult> => {
      setAuth((prev) => ({ ...prev, error: null, isLoading: true }));
      try {
        const res = await client.signIn(input);
        const data = res.data!;
        if (data.status === "2fa_pending") {
          setAuth((prev) => ({ ...prev, isLoading: false }));
          return { status: "needs_2fa", twoFactorToken: data.twoFactorToken };
        }
        setSignedIn(data.user);
        return { status: "complete", user: data.user };
      } catch (error) {
        setAuth((prev) => ({ ...prev, error: message(error, "Sign in failed"), isLoading: false }));
        throw error;
      }
    },
    [client, setAuth, setSignedIn],
  );

  const signUp = useCallback(
    async (input: SignUpInput): Promise<QuelixUser> => {
      setAuth((prev) => ({ ...prev, error: null, isLoading: true }));
      try {
        const res = await client.register(input);
        setSignedIn(res.data!.user);
        return res.data!.user;
      } catch (error) {
        setAuth((prev) => ({ ...prev, error: message(error, "Sign up failed"), isLoading: false }));
        throw error;
      }
    },
    [client, setAuth, setSignedIn],
  );

  const signOut = useCallback(async () => {
    try {
      await client.signOut();
    } finally {
      setSignedOut();
    }
  }, [client, setSignedOut]);

  /** Rotates the token pair now. Signs out if the refresh token is no longer valid. */
  const refresh = useCallback(async () => {
    if (!(await client.refreshSession())) {
      await client.clearTokens();
      setSignedOut("Your session has expired. Please sign in again.");
    }
  }, [client, setSignedOut]);

  return {
    isAuthenticated: auth.isAuthenticated,
    isLoading: auth.isLoading,
    user: auth.user,
    session: auth.session,
    error: auth.error,
    signIn,
    signUp,
    signOut,
    refresh,
  };
}
