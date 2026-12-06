import type { EndUser } from "@prisma/client";

// ---------------------------------------------------------------------------
// The end-user shape returned by every SDK endpoint (QuelixUser in
// @quellix/types). Never includes the password hash or 2FA secret.
// ---------------------------------------------------------------------------

type PublicUserSource = Pick<
  EndUser,
  | "id"
  | "email"
  | "firstName"
  | "lastName"
  | "profileImageUrl"
  | "emailVerified"
  | "twoFactorEnabled"
  | "externalId"
  | "metadata"
  | "createdAt"
  | "updatedAt"
>;

export function publicUser(u: PublicUserSource) {
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    profileImageUrl: u.profileImageUrl,
    emailVerified: u.emailVerified,
    twoFactorEnabled: u.twoFactorEnabled,
    externalId: u.externalId,
    metadata: u.metadata,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}
