// ============================================================================
// API Response Envelope
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

// ============================================================================
// Auth Types
// ============================================================================

export type QuelixUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  externalId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type QuelixSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
};

export type AuthState = {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: QuelixUser | null;
  session: QuelixSession | null;
  error: string | null;
};

export type AuthStateListener = (state: AuthState) => void;

// ============================================================================
// Auth Input Types
// ============================================================================

export type SignUpInput = {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
};

export type SignInInput = {
  email: string;
  password: string;
};

export type UpdateUserInput = {
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
  metadata?: Record<string, unknown>;
};

// ============================================================================
// API Response Data Types
// ============================================================================

export type RegisterResponse = {
  user: QuelixUser;
  accessToken: string;
  refreshToken: string;
  emailVerificationRequired: boolean;
};

export type SignInResponse =
  | {
      user: QuelixUser;
      accessToken: string;
      refreshToken: string;
      status?: undefined;
    }
  | {
      /** The user has 2FA on: call verify2fa(twoFactorToken, code) next. */
      status: "2fa_pending";
      twoFactorToken: string;
    };

/** What signIn() resolves to in the hooks. */
export type SignInResult =
  | { status: "complete"; user: QuelixUser }
  | { status: "needs_2fa"; twoFactorToken: string };

export type GetSessionResponse = {
  user: QuelixUser;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
};

export type RefreshResponse = {
  accessToken: string;
  refreshToken: string;
};

export type VerifyTokenResponse = {
  valid: boolean;
  user?: QuelixUser;
};

export type GetMeResponse = {
  user: QuelixUser;
};

export type UpdateUserResponse = {
  user: QuelixUser;
};

export type TokenPairResponse = {
  accessToken: string;
  refreshToken: string;
};

// ── Sessions ────────────────────────────────────────────────────────────────

export type QuelixSessionInfo = {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  /** True for the session making the request (this device). */
  current: boolean;
};

export type ListSessionsResponse = {
  sessions: QuelixSessionInfo[];
};

// ── Two-factor authentication ───────────────────────────────────────────────

export type TwoFactorSetupResponse = {
  /** Base32 secret, for manual entry in an authenticator app. */
  secret: string;
  /** otpauth:// URL — render it as a QR code. */
  otpauthUrl: string;
};

export type TwoFactorEnableResponse = {
  twoFactorEnabled: true;
  /** One-time recovery codes. Shown once; the user must save them. */
  recoveryCodes: string[];
};

export type TwoFactorDisableResponse = {
  twoFactorEnabled: false;
};

// ── OAuth ───────────────────────────────────────────────────────────────────

export type OAuthProvider = "github" | "google" | "microsoft";

// ── Organizations ───────────────────────────────────────────────────────────

export type OrganizationRole = "OWNER" | "ADMIN" | "MEMBER";

export type QuelixOrganization = {
  id: string;
  projectId: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** An organization as seen by the signed-in user. */
export type QuelixMyOrganization = QuelixOrganization & {
  myRole: OrganizationRole;
};

export type QuelixOrganizationMember = {
  id: string;
  organizationId: string;
  endUserId: string;
  role: OrganizationRole;
  createdAt: string;
  updatedAt: string;
  endUser: Pick<
    QuelixUser,
    "id" | "email" | "firstName" | "lastName" | "profileImageUrl"
  >;
};

export type QuelixOrganizationInvite = {
  id: string;
  email: string;
  role: Exclude<OrganizationRole, "OWNER">;
  expiresAt: string;
  /** Invite token, for building your own accept link. */
  token: string;
};

export type CreateOrganizationInput = {
  name: string;
  /** Lowercase letters, numbers, - and _. Unique within the project. */
  slug: string;
  logoUrl?: string;
};

export type UpdateOrganizationInput = Partial<CreateOrganizationInput>;

export type InviteMemberResponse = {
  message: string;
  invite: QuelixOrganizationInvite;
};

export type AcceptInviteResponse = {
  message: string;
  organization: QuelixOrganization;
};

export type ListUsersResponse = {
  users: QuelixUser[];
  nextCursor?: string;
};

// ============================================================================
// Hook Return Types
// ============================================================================

export type QuelixResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
};

export type UseAuthReturn = {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: QuelixUser | null;
  session: QuelixSession | null;
  error: string | null;
  signIn: (input: SignInInput) => Promise<SignInResult>;
  signUp: (input: SignUpInput) => Promise<QuelixUser>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

export type UseUserReturn = {
  user: QuelixUser | null;
  isLoading: boolean;
  error: string | null;
  updateUser: (input: UpdateUserInput) => Promise<QuelixUser>;
  deleteAccount: (password: string) => Promise<void>;
};

export type UseSignInReturn = {
  signIn: (input: SignInInput) => Promise<SignInResult>;
  isLoading: boolean;
  error: string | null;
};

export type UseSignUpReturn = {
  signUp: (input: SignUpInput) => Promise<QuelixUser>;
  isLoading: boolean;
  error: string | null;
};

export type UseSignOutReturn = {
  signOut: () => Promise<void>;
  isLoading: boolean;
};

export type UseEmailVerificationReturn = {
  sendCode: () => Promise<void>;
  verifyCode: (code: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
  isSent: boolean;
  isVerified: boolean;
};

export type UsePasswordResetReturn = {
  requestReset: (email: string) => Promise<void>;
  confirmReset: (email: string, code: string, newPassword: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
};

export type UseSessionReturn = {
  /** The current session's tokens, or null when signed out. */
  session: QuelixSession | null;
  /** Active sessions across devices; null until listSessions() is called. */
  sessions: QuelixSessionInfo[] | null;
  listSessions: () => Promise<QuelixSessionInfo[]>;
  /** Revoking the current session signs this device out. */
  revokeSession: (sessionId: string) => Promise<void>;
  /** Revokes every session except this one. */
  revokeOtherSessions: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
};

export type UseTwoFactorReturn = {
  /** Whether the signed-in user has 2FA turned on (from the user record). */
  isEnabled: boolean;
  /** Step 1: create a secret. Show otpauthUrl as a QR code. */
  setup: () => Promise<TwoFactorSetupResponse>;
  /** Step 2: confirm a code from the app. Returns recovery codes. */
  enable: (code: string) => Promise<string[]>;
  disable: (password: string, code: string) => Promise<void>;
  /** Finish a sign-in that returned { status: "needs_2fa" }. */
  verifySignIn: (twoFactorToken: string, code: string) => Promise<QuelixUser>;
  isLoading: boolean;
  error: string | null;
};

export type UseOAuthReturn = {
  /** Sends the browser to the provider's sign-in page. */
  signInWith: (provider: OAuthProvider, redirectUrl?: string) => void;
  /**
   * Call on the page the provider redirects back to. Reads ?code= (or
   * ?error=) from the URL, signs the user in and returns them. Resolves to
   * null when the URL has no code.
   */
  handleCallback: (url?: string) => Promise<QuelixUser | null>;
  isLoading: boolean;
  error: string | null;
};

export type UseOrganizationReturn = {
  /** Organizations the signed-in user belongs to; null until loaded. */
  organizations: QuelixMyOrganization[] | null;
  refetch: () => Promise<QuelixMyOrganization[]>;
  create: (input: CreateOrganizationInput) => Promise<QuelixOrganization>;
  get: (orgId: string) => Promise<QuelixMyOrganization>;
  update: (
    orgId: string,
    input: UpdateOrganizationInput,
  ) => Promise<QuelixOrganization>;
  remove: (orgId: string) => Promise<void>;
  listMembers: (orgId: string) => Promise<QuelixOrganizationMember[]>;
  invite: (
    orgId: string,
    email: string,
    role?: Exclude<OrganizationRole, "OWNER">,
  ) => Promise<QuelixOrganizationInvite>;
  acceptInvite: (token: string) => Promise<QuelixOrganization>;
  removeMember: (orgId: string, userId: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
};

// ============================================================================
// SDK Config
// ============================================================================

export type StorageAdapter = {
  getItem: (key: string) => string | null | Promise<string | null>;
  setItem: (key: string, value: string) => void | Promise<void>;
  removeItem: (key: string) => void | Promise<void>;
};

export interface QuelixClientConfig {
  /** qlx_pub_... in the browser. Server-side code may pass a qlx_sec_... key. */
  publishableKey: string;
  apiUrl?: string;
  /**
   * Where tokens are kept between page loads. Defaults to localStorage in the
   * browser and to memory elsewhere (SSR, React Native without an adapter).
   */
  storage?: StorageAdapter;
  debug?: boolean;
  onAuthStateChange?: AuthStateListener;
}

// ============================================================================
// Error Types
// ============================================================================

export enum SdkErrorCode {
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
  EMAIL_NOT_VERIFIED = "EMAIL_NOT_VERIFIED",
  USER_BANNED = "USER_BANNED",
  SESSION_EXPIRED = "SESSION_EXPIRED",
  INVALID_TOKEN = "INVALID_TOKEN",
  EMAIL_ALREADY_EXISTS = "EMAIL_ALREADY_EXISTS",
  WEAK_PASSWORD = "WEAK_PASSWORD",
  PASSWORD_MISMATCH = "PASSWORD_MISMATCH",
  INVALID_EMAIL = "INVALID_EMAIL",
  INVALID_CODE = "INVALID_CODE",
  CODE_EXPIRED = "CODE_EXPIRED",
  TOO_MANY_REQUESTS = "TOO_MANY_REQUESTS",
  ACCOUNT_LOCKED = "ACCOUNT_LOCKED",
  INVALID_PASSWORD = "INVALID_PASSWORD",
  BAD_REQUEST = "BAD_REQUEST",
  NOT_FOUND = "NOT_FOUND",
  FORBIDDEN = "FORBIDDEN",
  INTERNAL_ERROR = "INTERNAL_ERROR",
}

export class SdkError extends Error {
  constructor(
    message: string,
    public code: SdkErrorCode,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "SdkError";
  }
}
