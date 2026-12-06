import React, {
  createContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  ReactNode,
  useContext,
} from "react";
import type {
  AuthState,
  QuelixClientConfig,
  AuthStateListener,
  QuelixUser,
} from "@quellix/types";
import { QuelixClient } from "./client";

// ============================================================================
// Context Type
// ============================================================================

interface QuelixContextType {
  client: QuelixClient;
  auth: AuthState;
  setAuth: (state: AuthState | ((prev: AuthState) => AuthState)) => void;
  /** Marks the user as signed in, using the tokens the client now holds. */
  setSignedIn: (user: QuelixUser) => void;
  /** Marks the user as signed out (does not call the API). */
  setSignedOut: (error?: string | null) => void;
  addAuthStateListener: (listener: AuthStateListener) => void;
  removeAuthStateListener: (listener: AuthStateListener) => void;
}

const QuelixContext = createContext<QuelixContextType | null>(null);

const SIGNED_OUT: AuthState = {
  isAuthenticated: false,
  isLoading: false,
  user: null,
  session: null,
  error: null,
};

// Access-token lifetime is project-configurable and not returned by the
// sign-in endpoints; read it from the JWT when possible.
function tokenExpiry(accessToken: string): string {
  try {
    const payload = JSON.parse(atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof payload.exp === "number") return new Date(payload.exp * 1000).toISOString();
  } catch {
    // Not a decodable JWT — fall through to the default.
  }
  return new Date(Date.now() + 15 * 60 * 1000).toISOString();
}

// ============================================================================
// Provider
// ============================================================================

type QuelixProviderProps = {
  children: ReactNode;
} & (
  | { config: QuelixClientConfig; publishableKey?: never; apiUrl?: never }
  | ({ config?: never } & QuelixClientConfig)
);

/**
 * Makes the Quellix client and auth state available to the hooks.
 *
 *   <QuelixProvider publishableKey="qlx_pub_..." apiUrl="https://api.example.com">
 *
 * or pass everything as `config={{ publishableKey, apiUrl, storage }}`.
 */
export function QuelixProvider(props: QuelixProviderProps) {
  const { children } = props;
  const config: QuelixClientConfig = props.config ?? {
    publishableKey: props.publishableKey!,
    apiUrl: props.apiUrl,
    storage: props.storage,
    debug: props.debug,
    onAuthStateChange: props.onAuthStateChange,
  };

  const [client] = useState(() => new QuelixClient(config));
  const [auth, setAuth] = useState<AuthState>({ ...SIGNED_OUT, isLoading: true });

  // Listeners live in a ref so registering one doesn't re-render the tree.
  const listeners = useRef(new Set<AuthStateListener>());
  const onAuthStateChange = useRef(config.onAuthStateChange);
  onAuthStateChange.current = config.onAuthStateChange;

  useEffect(() => {
    if (auth.isLoading) return;
    onAuthStateChange.current?.(auth);
    listeners.current.forEach((listener) => {
      try {
        listener(auth);
      } catch (error) {
        console.error("[Quellix] Listener error:", error);
      }
    });
  }, [auth]);

  const addAuthStateListener = useCallback((listener: AuthStateListener) => {
    listeners.current.add(listener);
  }, []);

  const removeAuthStateListener = useCallback((listener: AuthStateListener) => {
    listeners.current.delete(listener);
  }, []);

  const setSignedIn = useCallback(
    (user: QuelixUser) => {
      const accessToken = client.getAccessToken() ?? "";
      setAuth({
        isAuthenticated: true,
        isLoading: false,
        user,
        session: {
          accessToken,
          refreshToken: client.getRefreshToken() ?? "",
          expiresAt: tokenExpiry(accessToken),
        },
        error: null,
      });
    },
    [client],
  );

  const setSignedOut = useCallback((error: string | null = null) => {
    setAuth({ ...SIGNED_OUT, error });
  }, []);

  // Keep session state in step with token rotation and expiry, including
  // refreshes the client does on its own after a 401.
  useEffect(() => {
    const offTokens = client.onTokensChange((tokens) => {
      if (!tokens) return;
      setAuth((prev) =>
        prev.isAuthenticated
          ? {
              ...prev,
              session: {
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
                expiresAt: tokenExpiry(tokens.accessToken),
              },
            }
          : prev,
      );
    });
    const offExpired = client.onSessionExpired(() =>
      setSignedOut("Your session has expired. Please sign in again."),
    );
    return () => {
      offTokens();
      offExpired();
    };
  }, [client, setSignedOut]);

  // On mount: restore the session from storage.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!(await client.loadTokens())) {
          if (!cancelled) setSignedOut();
          return;
        }
        // getSession refreshes an expired access token automatically.
        const res = await client.getSession();
        if (!cancelled && res.data) setSignedIn(res.data.user);
      } catch {
        await client.clearTokens();
        if (!cancelled) setSignedOut();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [client, setSignedIn, setSignedOut]);

  const value: QuelixContextType = {
    client,
    auth,
    setAuth,
    setSignedIn,
    setSignedOut,
    addAuthStateListener,
    removeAuthStateListener,
  };

  return <QuelixContext.Provider value={value}>{children}</QuelixContext.Provider>;
}

// ============================================================================
// Hook
// ============================================================================

export function useQuellix() {
  const context = useContext(QuelixContext);
  if (!context) {
    throw new Error("useQuellix must be used inside QuelixProvider");
  }
  return context;
}
