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
