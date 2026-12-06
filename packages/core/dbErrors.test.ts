import { describe, expect, it } from "vitest";

import { isDuplicateKeyError } from "./dbErrors";

describe(isDuplicateKeyError, () => {
  it("knows the Postgres unique violation and an HTTP 409", () => {
    expect(isDuplicateKeyError({ code: "23505" })).toBeTruthy();
    expect(isDuplicateKeyError({ code: "409" })).toBeTruthy();
    expect(isDuplicateKeyError({ code: 409 })).toBeTruthy();
    expect(isDuplicateKeyError({ statusCode: 409 })).toBeTruthy();
    expect(isDuplicateKeyError({ status: 409 })).toBeTruthy();
  });

  it("reads a duplicate-key message when there is no code", () => {
    expect(
      isDuplicateKeyError({ message: "duplicate key value violates unique" })
    ).toBeTruthy();
    expect(isDuplicateKeyError({ message: "Row already exists" })).toBeTruthy();
  });

  it("is false for other errors and for non-errors", () => {
    expect(isDuplicateKeyError({ code: "42501" })).toBeFalsy();
    expect(isDuplicateKeyError({ code: "23503", status: 409 })).toBeFalsy();
    expect(
      isDuplicateKeyError({ code: "40001", message: "serialization conflict" })
    ).toBeFalsy();
    expect(
      isDuplicateKeyError({ code: "P0001", message: "Circle already exists" })
    ).toBeFalsy();
    expect(isDuplicateKeyError({ message: "network down" })).toBeFalsy();
    expect(isDuplicateKeyError({ statusCode: 500 })).toBeFalsy();
    expect(isDuplicateKeyError(null)).toBeFalsy();
    expect(isDuplicateKeyError(undefined)).toBeFalsy();
    expect(isDuplicateKeyError("23505")).toBeFalsy();
  });
});
