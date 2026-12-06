import { useCallback } from "react";
import type { UseSignInReturn, SignInInput } from "@quellix/types";
import { useAuth } from "./useAuth";
import { useAsyncAction } from "./useAsyncAction";

/** Form-friendly wrapper around useAuth().signIn with its own loading/error. */
export function useSignIn(): UseSignInReturn {
  const { signIn: authSignIn } = useAuth();
  const { isLoading, error, run } = useAsyncAction();

  const signIn = useCallback(
    (input: SignInInput) => run(() => authSignIn(input), "Sign in failed"),
    [authSignIn, run],
  );

  return { signIn, isLoading, error };
}
