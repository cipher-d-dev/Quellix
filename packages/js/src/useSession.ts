import { useCallback, useState } from "react";
import type { QuelixSessionInfo, UseSessionReturn } from "@quellix/types";
import { useQuellix } from "./context";
import { useAsyncAction } from "./useAsyncAction";

/**
 * The current session plus the user's sessions on other devices.
 * `sessions` stays null until listSessions() is called.
 */
export function useSession(): UseSessionReturn {
  const { client, auth, setSignedOut } = useQuellix();
  const { isLoading, error, run } = useAsyncAction();
  const [sessions, setSessions] = useState<QuelixSessionInfo[] | null>(null);

  const listSessions = useCallback(
    () =>
      run(async () => {
        const res = await client.listSessions();
        const list = res.data!.sessions;
        setSessions(list);
        return list;
      }, "Failed to load sessions"),
    [client, run],
  );

  const revoke = useCallback(
    async (target: QuelixSessionInfo | undefined, sessionId: string) => {
      await client.revokeSession(sessionId);
      setSessions((prev) => prev?.filter((s) => s.id !== sessionId) ?? prev);
      if (target?.current) {
        await client.clearTokens();
        setSignedOut();
      }
    },
    [client, setSignedOut],
  );

  const revokeSession = useCallback(
    (sessionId: string) =>
      run(
        () => revoke(sessions?.find((s) => s.id === sessionId), sessionId),
        "Failed to revoke session",
      ),
    [revoke, run, sessions],
  );

  const revokeOtherSessions = useCallback(
    () =>
      run(async () => {
        const res = await client.listSessions();
        const others = res.data!.sessions.filter((s) => !s.current);
        await Promise.all(others.map((s) => client.revokeSession(s.id)));
        setSessions(res.data!.sessions.filter((s) => s.current));
      }, "Failed to revoke sessions"),
    [client, run],
  );

  return {
    session: auth.session,
    sessions,
    listSessions,
    revokeSession,
    revokeOtherSessions,
    isLoading,
    error,
  };
}
