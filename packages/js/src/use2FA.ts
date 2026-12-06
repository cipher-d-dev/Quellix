import { useCallback } from "react";
import type { UseTwoFactorReturn } from "@quellix/types";
import { useQuellix } from "./context";
import { useAsyncAction } from "./useAsyncAction";

/**
 * TOTP two-factor authentication (authenticator apps).
 *
 * Turning it on:  setup() → show the QR code → enable(code) → show the
 *                 recovery codes once.
 * Signing in:     useAuth().signIn() resolves to { status: "needs_2fa",
 *                 twoFactorToken } → ask for a code → verifySignIn().
 */
export function use2FA(): UseTwoFactorReturn {
  const { client, auth, setAuth, setSignedIn } = useQuellix();
  const { isLoading, error, run } = useAsyncAction();

  const setEnabled = useCallback(
    (enabled: boolean) =>
      setAuth((prev) =>
        prev.user ? { ...prev, user: { ...prev.user, twoFactorEnabled: enabled } } : prev,
      ),
    [setAuth],
  );

  const setup = useCallback(
    () => run(async () => (await client.setup2fa()).data!, "Failed to start 2FA setup"),
    [client, run],
  );

  const enable = useCallback(
    (code: string) =>
      run(async () => {
        const res = await client.enable2fa(code);
        setEnabled(true);
        return res.data!.recoveryCodes;
      }, "Failed to enable 2FA"),
    [client, run, setEnabled],
  );

  const disable = useCallback(
    (password: string, code: string) =>
      run(async () => {
        await client.disable2fa(password, code);
        setEnabled(false);
      }, "Failed to disable 2FA"),
    [client, run, setEnabled],
  );

  /** Accepts a code from the authenticator app or a recovery code. */
  const verifySignIn = useCallback(
    (twoFactorToken: string, code: string) =>
      run(async () => {
        const res = await client.verify2fa(twoFactorToken, code);
        setSignedIn(res.data!.user);
        return res.data!.user;
      }, "Invalid code"),
    [client, run, setSignedIn],
  );

  return {
    isEnabled: auth.user?.twoFactorEnabled ?? false,
    setup,
    enable,
    disable,
    verifySignIn,
    isLoading,
    error,
  };
}
