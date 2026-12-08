// The type checker runs this file too. If the SDK's types turn into `any`
// (see "paths" in tsconfig.json), the misspelt field below stops being an
// error and the typecheck fails.
import type { InsForgeClient } from "@insforge/sdk";
import { describe, expect, it } from "vitest";

type CurrentUser = Awaited<
  ReturnType<InsForgeClient["auth"]["getCurrentUser"]>
>["data"]["user"];

describe("the SDK's types", () => {
  it("know which fields a signed-in user has", () => {
    // @ts-expect-error -- a misspelt field must not type-check
    const misspelt: keyof NonNullable<CurrentUser> = "emial";
    const email: keyof NonNullable<CurrentUser> = "email";
    expect(misspelt).not.toBe(email);
  });
});
