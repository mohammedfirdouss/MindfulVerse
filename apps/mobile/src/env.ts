import { DEFAULT_DATA_BASE_URL } from "./platform/remotePaths";

// Public build-time config. Expo inlines EXPO_PUBLIC_* from apps/mobile/.env
// (see .env.example). Must be read as literal `process.env.EXPO_PUBLIC_X`
// member expressions or Expo's babel transform won't inline them.
export const NEON_AUTH_BASE_URL =
  process.env.EXPO_PUBLIC_NEON_AUTH_BASE_URL ?? "";
export const NEON_BRANCH_ID = process.env.EXPO_PUBLIC_NEON_BRANCH_ID ?? "";
export const NEON_DATA_API_URL =
  process.env.EXPO_PUBLIC_NEON_DATA_API_URL ?? "";
export const NEON_FUNCTION_HOST_SUFFIX =
  process.env.EXPO_PUBLIC_NEON_FUNCTION_HOST_SUFFIX ?? "";
/** Where data that isn't bundled is read from (src/platform/remotePaths.ts).
 *  Point it at a local server to try data the website doesn't have yet. */
export const DATA_BASE_URL =
  process.env.EXPO_PUBLIC_DATA_BASE_URL || DEFAULT_DATA_BASE_URL;
