import { Request } from "express";
import { z } from "zod";

const zodType = z.ZodType;

// Route params are always single strings here (no wildcard routes), so pin the
// params type instead of Express 5's default `string | string[]`.
interface DeveloperRequest extends Request<Record<string, string>> {
  developer?: {
    id: string;
    email: string;
    fullName: string | null;
    username: string | null;
    avatarUrl: string | null;
    emailVerified: boolean;
    authProvider: string;
  };
  // Set by resolveWorkspace middleware
  workspaceOwnerId?: string;
  workspaceRole?: "owner" | "admin" | "member";
}

export { zodType, DeveloperRequest };
