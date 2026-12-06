import { useCallback } from "react";
import type { UsePasswordResetReturn } from "@quellix/types";
import { useQuellix } from "./context";
import { useAsyncAction } from "./useAsyncAction";

/** Forgot-password flow: email a reset code, then set a new password with it. */
export function usePasswordReset(): UsePasswordResetReturn {
  const { client } = useQuellix();
  const { isLoading, error, run } = useAsyncAction();

  const requestReset = useCallback(
    (email: string) =>
      run(async () => {
        await client.requestPasswordReset(email);
      }, "Failed to request password reset"),
    [client, run],
  );

  const confirmReset = useCallback(
    (email: string, code: string, newPassword: string) =>
      run(async () => {
        await client.confirmPasswordReset(email, code, newPassword);
      }, "Failed to reset password"),
    [client, run],
  );

  return { requestReset, confirmReset, isLoading, error };
}
