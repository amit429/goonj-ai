"use client";

import { createAuthClient } from "better-auth/react";

/** Browser-side auth calls (Google redirect, sign-out). Same-origin, so no baseURL. */
export const authClient = createAuthClient();
