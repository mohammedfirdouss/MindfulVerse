/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly NEON_AUTH_BASE_URL?: string;
  readonly NEON_BRANCH_ID?: string;
  readonly NEON_DATA_API_URL?: string;
  readonly NEON_FUNCTION_HOST_SUFFIX?: string;
}
