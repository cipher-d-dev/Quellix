import { useCallback, useState } from "react";
import type { UseEmailVerificationReturn } from "@quellix/types";
import { useQuellix } from "./context";
import { useAsyncAction } from "./useAsyncAction";

/** Sends a verification code to the signed-in user's email and confirms it. */
export function useEmailVerification(): UseEmailVerificationReturn {
  const { client, auth, setAuth } = useQuellix();
  const { isLoading, error, run } = useAsyncAction();
  const [isSent, setIsSent] = useState(false);

  const sendCode = useCallback(
    () =>
      run(async () => {
        await client.sendEmailVerification();
        setIsSent(true);
      }, "Failed to send verification code"),
    [client, run],
  );

  const verifyCode = useCallback(
    (code: string) =>
      run(async () => {
        await client.confirmEmailVerification(code);
        setAuth((prev) =>
          prev.user ? { ...prev, user: { ...prev.user, emailVerified: true } } : prev,
        );
      }, "Verification failed"),
    [client, run, setAuth],
  );

  return {
    sendCode,
    verifyCode,
    isLoading,
    error,
    isSent,
    isVerified: auth.user?.emailVerified ?? false,
  };
}
