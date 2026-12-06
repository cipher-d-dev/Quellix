import express from "express";
import {
  resolveSdkKey,
  requireKeyType,
} from "../../middlewares/resolveSdkKey.ts";
import { requireEndUserAuth } from "../../middlewares/requireEndUserAuth.ts";
import {
  setup2fa,
  enable2fa,
  disable2fa,
  verify2fa,
} from "../../controllers/sdk/sdk2faController.ts";
import { totpVerifyRateLimiter } from "../../middlewares/rateLimiter.ts";

const router = express.Router();

// Key checks are attached per route, not with router.use(): this router is
// mounted at /sdk/auth alongside other routers, so router.use() would run the
// key check on every /sdk/auth/* request that reaches it — including the
// OAuth redirects, where a browser cannot send an API key header.
const publishable = [resolveSdkKey, requireKeyType("PUBLISHABLE")];

// 2FA Verification (no user login session required - uses transient twoFactorToken)
// Rate-limited to prevent brute forcing
router.post("/2fa/verify", totpVerifyRateLimiter, ...publishable, verify2fa);

// 2FA Setup/Enable/Disable (requires authenticated session)
router.post("/2fa/setup", ...publishable, requireEndUserAuth, setup2fa);
router.post("/2fa/enable", ...publishable, requireEndUserAuth, enable2fa);
router.post("/2fa/disable", ...publishable, requireEndUserAuth, disable2fa);

export default router;
