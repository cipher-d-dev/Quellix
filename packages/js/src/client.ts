import {
  SdkError,
  SdkErrorCode,
  type QuelixClientConfig,
  type ApiResponse,
  type SignUpInput,
  type SignInInput,
  type UpdateUserInput,
  type RegisterResponse,
  type SignInResponse,
  type GetSessionResponse,
  type RefreshResponse,
  type GetMeResponse,
  type UpdateUserResponse,
  type ListUsersResponse,
  type StorageAdapter,
  type TokenPairResponse,
  type ListSessionsResponse,
  type TwoFactorSetupResponse,
  type TwoFactorEnableResponse,
  type TwoFactorDisableResponse,
  type OAuthProvider,
  type QuelixOrganization,
  type QuelixMyOrganization,
  type QuelixOrganizationMember,
  type CreateOrganizationInput,
  type UpdateOrganizationInput,
  type InviteMemberResponse,
  type AcceptInviteResponse,
  type OrganizationRole,
  type VerifyTokenResponse,
} from "@quellix/types";

// ============================================================================
// Storage
// ============================================================================

const ACCESS_TOKEN_KEY = "qlx_access_token";
const REFRESH_TOKEN_KEY = "qlx_refresh_token";

function memoryStorage(): StorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, value),
    removeItem: (key) => void store.delete(key),
  };
}

function defaultStorage(): StorageAdapter {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    // Accessing localStorage throws in some sandboxed iframes.
  }
  return memoryStorage();
}

// ============================================================================
// SDK HTTP Client
// ============================================================================

type TokenPair = { accessToken: string; refreshToken: string };

type RequestOptions = {
  /** Send the signed-in user's access token. */
  auth?: boolean;
  /** Internal: this is the retry after a token refresh. */
  isRetry?: boolean;
};

/**
 * Talks to the Quellix API.
 *
 * Every request carries the API key in `X-Quellix-Key`. Requests made for a
 * signed-in user also carry their access token in `Authorization`. When the
 * access token has expired (401), the client refreshes it once and retries;
 * if the refresh fails the session is cleared and onSessionExpired fires.
 *
 * Methods that receive tokens (signIn, register, verify2fa,
 * exchangeOAuthCode) store them, so callers only have to update UI state.
 */
export class QuelixClient {
  readonly publishableKey: string;
  readonly apiUrl: string;
  private storage: StorageAdapter;
  private debug: boolean;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private refreshInFlight: Promise<boolean> | null = null;
  private tokenListeners = new Set<(tokens: TokenPair | null) => void>();
  private expiredListeners = new Set<() => void>();

  constructor(config: QuelixClientConfig) {
    this.publishableKey = config.publishableKey;
    this.apiUrl = (config.apiUrl || "http://localhost:8080").replace(/\/+$/, "");
    this.debug = config.debug ?? false;
    this.storage = config.storage ?? defaultStorage();
  }

  // ────────────────────────────────────────────────────────────────────────
  // Token state
  // ────────────────────────────────────────────────────────────────────────

  /** Restores tokens from storage. Returns true if a session was found. */
  async loadTokens(): Promise<boolean> {
    const [access, refresh] = await Promise.all([
      this.storage.getItem(ACCESS_TOKEN_KEY),
      this.storage.getItem(REFRESH_TOKEN_KEY),
    ]);
    if (access && refresh) {
      this.accessToken = access;
      this.refreshToken = refresh;
      return true;
    }
    return false;
  }

  async setTokens(accessToken: string, refreshToken: string): Promise<void> {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    await Promise.all([
      this.storage.setItem(ACCESS_TOKEN_KEY, accessToken),
      this.storage.setItem(REFRESH_TOKEN_KEY, refreshToken),
    ]);
    this.log("Tokens set");
    this.tokenListeners.forEach((l) => l({ accessToken, refreshToken }));
  }

  async clearTokens(): Promise<void> {
    this.accessToken = null;
    this.refreshToken = null;
    await Promise.all([
      this.storage.removeItem(ACCESS_TOKEN_KEY),
      this.storage.removeItem(REFRESH_TOKEN_KEY),
    ]);
    this.log("Tokens cleared");
    this.tokenListeners.forEach((l) => l(null));
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  getRefreshToken(): string | null {
    return this.refreshToken;
  }

  /** Called whenever tokens are set, rotated or cleared. Returns unsubscribe. */
  onTokensChange(listener: (tokens: TokenPair | null) => void): () => void {
    this.tokenListeners.add(listener);
    return () => this.tokenListeners.delete(listener);
  }

  /** Called when a refresh fails and the user is signed out. */
  onSessionExpired(listener: () => void): () => void {
    this.expiredListeners.add(listener);
    return () => this.expiredListeners.delete(listener);
  }

  /**
   * Exchanges the refresh token for a new pair. Concurrent callers share one
   * request, so a burst of 401s triggers a single refresh.
   */
  refreshSession(): Promise<boolean> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = (async () => {
        const refreshToken = this.refreshToken;
        if (!refreshToken) return false;
        try {
          const res = await this.request<RefreshResponse>(
            "POST",
            "/sdk/auth/refresh",
            { refreshToken },
          );
          if (!res.data) return false;
          await this.setTokens(res.data.accessToken, res.data.refreshToken);
          return true;
        } catch (error) {
          this.log("Refresh failed", error);
          return false;
        }
      })().finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  // ────────────────────────────────────────────────────────────────────────
  // Transport
  // ────────────────────────────────────────────────────────────────────────

  private log(...args: unknown[]) {
    if (this.debug) console.log("[Quellix]", ...args);
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      "X-Quellix-Key": this.publishableKey,
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (options.auth && this.accessToken) {
      headers["Authorization"] = `Bearer ${this.accessToken}`;
    }

    this.log(method, path);
    const response = await fetch(`${this.apiUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (
      response.status === 401 &&
      options.auth &&
      !options.isRetry &&
      this.refreshToken
    ) {
      if (await this.refreshSession()) {
        return this.request<T>(method, path, body, { ...options, isRetry: true });
      }
      await this.clearTokens();
      this.expiredListeners.forEach((l) => l());
      throw new SdkError(
        "Your session has expired. Please sign in again.",
        SdkErrorCode.SESSION_EXPIRED,
        401,
      );
    }

    let data: ApiResponse<T>;
    try {
      data = (await response.json()) as ApiResponse<T>;
    } catch {
      data = { success: response.ok };
    }

    if (!response.ok || data.success === false) {
      if (this.debug) console.error("[Quellix] API error:", response.status, data);
      throw new SdkError(
        data.error || `Request failed (${response.status})`,
        (data.code as SdkErrorCode) ?? statusToCode(response.status),
        response.status,
      );
    }

    return data;
  }

  // ────────────────────────────────────────────────────────────────────────
  // Auth
  // ────────────────────────────────────────────────────────────────────────

  async register(input: SignUpInput): Promise<ApiResponse<RegisterResponse>> {
    const res = await this.request<RegisterResponse>("POST", "/sdk/auth/register", input);
    if (res.data) await this.setTokens(res.data.accessToken, res.data.refreshToken);
    return res;
  }

  /**
   * Resolves with tokens, or with { status: "2fa_pending", twoFactorToken }
   * when the user has 2FA on — then call verify2fa().
   */
  async signIn(input: SignInInput): Promise<ApiResponse<SignInResponse>> {
    const res = await this.request<SignInResponse>("POST", "/sdk/auth/signin", input);
    if (res.data && res.data.status !== "2fa_pending") {
      await this.setTokens(res.data.accessToken, res.data.refreshToken);
    }
    return res;
  }

  /** Revokes this session on the server and clears local tokens. */
  async signOut(): Promise<void> {
    try {
      if (this.accessToken) {
        await this.request("POST", "/sdk/auth/signout", { refreshToken: this.refreshToken }, { auth: true });
      }
    } finally {
      await this.clearTokens();
    }
  }

  async getSession(): Promise<ApiResponse<GetSessionResponse>> {
    return this.request("GET", "/sdk/auth/session", undefined, { auth: true });
  }

  /** Server-side only: requires a secret key. */
  async verifyToken(token: string): Promise<ApiResponse<VerifyTokenResponse>> {
    return this.request("POST", "/sdk/auth/token/verify", { token });
  }

  // ────────────────────────────────────────────────────────────────────────
  // Sessions (devices)
  // ────────────────────────────────────────────────────────────────────────

  async listSessions(): Promise<ApiResponse<ListSessionsResponse>> {
    return this.request("GET", "/sdk/auth/sessions", undefined, { auth: true });
  }

  async revokeSession(sessionId: string): Promise<ApiResponse<{}>> {
    return this.request(
      "DELETE",
      `/sdk/auth/sessions/${encodeURIComponent(sessionId)}`,
      undefined,
      { auth: true },
    );
  }

  // ────────────────────────────────────────────────────────────────────────
  // OAuth
  // ────────────────────────────────────────────────────────────────────────

  /**
   * URL that starts an OAuth sign-in. redirectUrl's origin must be listed in
   * the project's allowedCallbackUrls.
   */
  getOAuthUrl(provider: OAuthProvider, redirectUrl: string): string {
    const params = new URLSearchParams({
      publishableKey: this.publishableKey,
      redirectUrl,
    });
    return `${this.apiUrl}/sdk/auth/oauth/${provider}/authorize?${params}`;
  }

  /** Swaps the one-time ?code= from the OAuth redirect for tokens. */
  async exchangeOAuthCode(code: string): Promise<ApiResponse<TokenPairResponse>> {
    const res = await this.request<TokenPairResponse>(
      "GET",
      `/sdk/auth/oauth/exchange?code=${encodeURIComponent(code)}`,
    );
    if (res.data) await this.setTokens(res.data.accessToken, res.data.refreshToken);
    return res;
  }

  // ────────────────────────────────────────────────────────────────────────
  // Two-factor authentication
  // ────────────────────────────────────────────────────────────────────────

  async setup2fa(): Promise<ApiResponse<TwoFactorSetupResponse>> {
    return this.request("POST", "/sdk/auth/2fa/setup", {}, { auth: true });
  }

  async enable2fa(code: string): Promise<ApiResponse<TwoFactorEnableResponse>> {
    return this.request("POST", "/sdk/auth/2fa/enable", { code }, { auth: true });
  }

  async disable2fa(
    password: string,
    code: string,
  ): Promise<ApiResponse<TwoFactorDisableResponse>> {
    return this.request("POST", "/sdk/auth/2fa/disable", { password, code }, { auth: true });
  }

  /** Completes a sign-in that returned status "2fa_pending". */
  async verify2fa(
    twoFactorToken: string,
    code: string,
  ): Promise<ApiResponse<GetMeResponse & TokenPairResponse>> {
    const res = await this.request<GetMeResponse & TokenPairResponse>(
      "POST",
      "/sdk/auth/2fa/verify",
      { twoFactorToken, code },
    );
    if (res.data) await this.setTokens(res.data.accessToken, res.data.refreshToken);
    return res;
  }

  // ────────────────────────────────────────────────────────────────────────
  // Current user
  // ────────────────────────────────────────────────────────────────────────

  async getMe(): Promise<ApiResponse<GetMeResponse>> {
    return this.request("GET", "/sdk/user/me", undefined, { auth: true });
  }

  async updateMe(input: UpdateUserInput): Promise<ApiResponse<UpdateUserResponse>> {
    return this.request("PATCH", "/sdk/user/me", input, { auth: true });
  }

  async deleteMe(password: string): Promise<ApiResponse<{}>> {
    const res = await this.request<{}>("DELETE", "/sdk/user/me", { password }, { auth: true });
    await this.clearTokens();
    return res;
  }

  // ────────────────────────────────────────────────────────────────────────
  // User administration — server-side only, requires a secret key
  // ────────────────────────────────────────────────────────────────────────

  async listUsers(limit: number = 20, cursor?: string): Promise<ApiResponse<ListUsersResponse>> {
    const params = new URLSearchParams({ limit: String(Math.min(limit, 100)) });
    if (cursor) params.append("cursor", cursor);
    return this.request("GET", `/sdk/user?${params}`);
  }

  async getUser(id: string): Promise<ApiResponse<GetMeResponse>> {
    return this.request("GET", `/sdk/user/${encodeURIComponent(id)}`);
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<ApiResponse<UpdateUserResponse>> {
    return this.request("PATCH", `/sdk/user/${encodeURIComponent(id)}`, input);
  }

  async deleteUser(id: string): Promise<ApiResponse<{}>> {
    return this.request("DELETE", `/sdk/user/${encodeURIComponent(id)}`);
  }

  async revokeUserSessions(id: string): Promise<ApiResponse<{}>> {
    return this.request("DELETE", `/sdk/user/${encodeURIComponent(id)}/sessions`);
  }

  // ────────────────────────────────────────────────────────────────────────
  // Email
  // ────────────────────────────────────────────────────────────────────────

  async sendEmailVerification(): Promise<ApiResponse<{}>> {
    return this.request("POST", "/sdk/auth/email/verify/send", {}, { auth: true });
  }

  async confirmEmailVerification(code: string): Promise<ApiResponse<{}>> {
    return this.request("POST", "/sdk/auth/email/verify/confirm", { code }, { auth: true });
  }

  async requestEmailChange(newEmail: string): Promise<ApiResponse<{}>> {
    return this.request("POST", "/sdk/auth/email/change", { newEmail }, { auth: true });
  }

  async confirmEmailChange(code: string): Promise<ApiResponse<{}>> {
    return this.request("POST", "/sdk/auth/email/change/confirm", { code }, { auth: true });
  }

  // ────────────────────────────────────────────────────────────────────────
  // Passwords
  // ────────────────────────────────────────────────────────────────────────

  async changePassword(currentPassword: string, newPassword: string): Promise<ApiResponse<{}>> {
    return this.request(
      "POST",
      "/sdk/auth/password/change",
      { currentPassword, newPassword },
      { auth: true },
    );
  }

  async requestPasswordReset(email: string): Promise<ApiResponse<{}>> {
    return this.request("POST", "/sdk/auth/password/reset", { email });
  }

  async confirmPasswordReset(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<ApiResponse<{}>> {
    return this.request("POST", "/sdk/auth/password/reset/confirm", { email, code, newPassword });
  }

  // ────────────────────────────────────────────────────────────────────────
  // Organizations
  // ────────────────────────────────────────────────────────────────────────

  async createOrganization(input: CreateOrganizationInput): Promise<ApiResponse<QuelixOrganization>> {
    return this.request("POST", "/sdk/organizations", input, { auth: true });
  }

  async listOrganizations(): Promise<ApiResponse<QuelixMyOrganization[]>> {
    return this.request("GET", "/sdk/organizations", undefined, { auth: true });
  }

  async getOrganization(orgId: string): Promise<ApiResponse<QuelixMyOrganization>> {
    return this.request("GET", `/sdk/organizations/${encodeURIComponent(orgId)}`, undefined, { auth: true });
  }

  async updateOrganization(
    orgId: string,
    input: UpdateOrganizationInput,
  ): Promise<ApiResponse<QuelixOrganization>> {
    return this.request("PATCH", `/sdk/organizations/${encodeURIComponent(orgId)}`, input, { auth: true });
  }

  async deleteOrganization(orgId: string): Promise<ApiResponse<{ message: string }>> {
    return this.request("DELETE", `/sdk/organizations/${encodeURIComponent(orgId)}`, undefined, { auth: true });
  }

  async listOrganizationMembers(orgId: string): Promise<ApiResponse<QuelixOrganizationMember[]>> {
    return this.request(
      "GET",
      `/sdk/organizations/${encodeURIComponent(orgId)}/members`,
      undefined,
      { auth: true },
    );
  }

  async inviteOrganizationMember(
    orgId: string,
    email: string,
    role: Exclude<OrganizationRole, "OWNER"> = "MEMBER",
  ): Promise<ApiResponse<InviteMemberResponse>> {
    return this.request(
      "POST",
      `/sdk/organizations/${encodeURIComponent(orgId)}/invites`,
      { email, role },
      { auth: true },
    );
  }

  async acceptOrganizationInvite(token: string): Promise<ApiResponse<AcceptInviteResponse>> {
    return this.request(
      "POST",
      `/sdk/organizations/invites/${encodeURIComponent(token)}/accept`,
      {},
      { auth: true },
    );
  }

  async removeOrganizationMember(orgId: string, userId: string): Promise<ApiResponse<{ message: string }>> {
    return this.request(
      "DELETE",
      `/sdk/organizations/${encodeURIComponent(orgId)}/members/${encodeURIComponent(userId)}`,
      undefined,
      { auth: true },
    );
  }
}

function statusToCode(status: number): SdkErrorCode {
  switch (status) {
    case 400:
      return SdkErrorCode.BAD_REQUEST;
    case 401:
      return SdkErrorCode.INVALID_TOKEN;
    case 403:
      return SdkErrorCode.FORBIDDEN;
    case 404:
      return SdkErrorCode.NOT_FOUND;
    case 429:
      return SdkErrorCode.TOO_MANY_REQUESTS;
    default:
      return SdkErrorCode.INTERNAL_ERROR;
  }
}
