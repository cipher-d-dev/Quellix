import { useCallback } from "react";
import type { UseUserReturn, UpdateUserInput } from "@quellix/types";
import { useQuellix } from "./context";
import { useAsyncAction } from "./useAsyncAction";

export function useUser(): UseUserReturn {
  const { client, auth, setAuth, setSignedOut } = useQuellix();
  const { isLoading, error, run } = useAsyncAction();

  const updateUser = useCallback(
    (input: UpdateUserInput) =>
      run(async () => {
        const res = await client.updateMe(input);
        const updated = res.data!.user;
        setAuth((prev) => ({ ...prev, user: updated }));
        return updated;
      }, "Failed to update user"),
    [client, run, setAuth],
  );

  /** Permanently deletes the account and signs out. */
  const deleteAccount = useCallback(
    (password: string) =>
      run(async () => {
        await client.deleteMe(password);
        setSignedOut();
      }, "Failed to delete account"),
    [client, run, setSignedOut],
  );

  return { user: auth.user, isLoading, error, updateUser, deleteAccount };
}
