import { useCallback } from "react";
import type { UseSignOutReturn } from "@quellix/types";
import { useAuth } from "./useAuth";
import { useAsyncAction } from "./useAsyncAction";

export function useSignOut(): UseSignOutReturn {
  const { signOut: authSignOut } = useAuth();
  const { isLoading, run } = useAsyncAction();

  const signOut = useCallback(() => run(authSignOut, "Sign out failed"), [authSignOut, run]);

  return { signOut, isLoading };
}
