const { NEON_BRANCH_ID: BRANCH_ID, NEON_FUNCTION_HOST_SUFFIX: HOST } =
  import.meta.env;

/** Where a server function answers, or null in a build without Neon. */
export const functionUrl = (name: string): string | null =>
  // Neon allows only letters and digits in a function's name.
  BRANCH_ID && HOST
    ? `https://${BRANCH_ID}-${name.replaceAll("-", "")}${HOST}`
    : null;
