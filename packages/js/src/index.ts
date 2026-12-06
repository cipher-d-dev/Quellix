// ============================================================================
// Exports
// ============================================================================

// Provider
export { QuelixProvider, useQuellix } from "./context.js";

// HTTP Client
export { QuelixClient } from "./client.js";

// Hooks
export { useAuth } from "./useAuth.js";
export { useUser } from "./useUser.js";
export { useSignIn } from "./useSignIn.js";
export { useSignUp } from "./useSignUp.js";
export { useSignOut } from "./useSignOut.js";
export { useSession } from "./useSession.js";
export { use2FA } from "./use2FA.js";
export { useOAuth } from "./useOAuth.js";
export { useOrganization } from "./useOrganization.js";
export { useEmailVerification } from "./useEmailVerification.js";
export { usePasswordReset } from "./usePasswordReset.js";

// Runtime values from @quellix/types
export { SdkError, SdkErrorCode } from "@quellix/types";

// Re-export types consumers need
export type {
  QuelixClientConfig,
  QuelixUser,
  QuelixSession,
  QuelixSessionInfo,
  AuthState,
  AuthStateListener,
  QuelixResult,
  RegisterResponse,
  SignInInput,
  SignInResult,
  SignUpInput,
  UpdateUserInput,
  StorageAdapter,
  OAuthProvider,
  OrganizationRole,
  QuelixOrganization,
  QuelixMyOrganization,
  QuelixOrganizationMember,
  QuelixOrganizationInvite,
  CreateOrganizationInput,
  UpdateOrganizationInput,
  TwoFactorSetupResponse,
  UseAuthReturn,
  UseUserReturn,
  UseSignInReturn,
  UseSignUpReturn,
  UseSignOutReturn,
  UseSessionReturn,
  UseTwoFactorReturn,
  UseOAuthReturn,
  UseOrganizationReturn,
  UseEmailVerificationReturn,
  UsePasswordResetReturn,
} from "@quellix/types";
