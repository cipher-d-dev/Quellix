import { useCallback } from "react";
import type { UseSignUpReturn, SignUpInput } from "@quellix/types";
import { useAuth } from "./useAuth";
import { useAsyncAction } from "./useAsyncAction";

/** Form-friendly wrapper around useAuth().signUp with its own loading/error. */
export function useSignUp(): UseSignUpReturn {
  const { signUp: authSignUp } = useAuth();
  const { isLoading, error, run } = useAsyncAction();

  const signUp = useCallback(
    (input: SignUpInput) => run(() => authSignUp(input), "Sign up failed"),
    [authSignUp, run],
  );

  return { signUp, isLoading, error };
}
