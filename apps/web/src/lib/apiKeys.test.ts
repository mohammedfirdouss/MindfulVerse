import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { functionUrl } from "../platform/functionUrl";
import { startVerification, verifyDomain } from "./apiKeys";

vi.mock(import("../platform/functionUrl"), () => ({ functionUrl: vi.fn() }));

const API_URL = "https://br-test-apikeys.compute.example";

const reply = (status: number, body: unknown) =>
  Response.json(body, { status });

const postedBody = (init?: RequestInit): unknown =>
  JSON.parse(String(init?.body));

describe("apiKeys", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.mocked(functionUrl).mockReturnValue(API_URL);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("posts a start action to the api-keys function", async () => {
    const result = {
      domain: "a.com",
      expiresAt: "x",
      fileUrl: "f",
      metaTag: "m",
      token: "t",
    };
    fetchMock.mockResolvedValue(reply(200, result));
    const input = {
      acceptTerms: true as const,
      siteName: "A",
      siteUrl: "https://a.com",
    };
    await expect(startVerification(input)).resolves.toStrictEqual(result);
    const [[url, init]] = fetchMock.mock.calls;
    expect(functionUrl).toHaveBeenCalledWith("api-keys");
    expect(url).toBe(API_URL);
    expect(init?.method).toBe("POST");
    expect(postedBody(init)).toStrictEqual({ action: "start", ...input });
  });

  it("posts a verify action and returns the key", async () => {
    fetchMock.mockResolvedValue(reply(200, { apiKey: "k", domain: "a.com" }));
    await expect(verifyDomain("a.com", "tok")).resolves.toStrictEqual({
      apiKey: "k",
      domain: "a.com",
    });
    const [[, init]] = fetchMock.mock.calls;
    expect(postedBody(init)).toStrictEqual({
      action: "verify",
      domain: "a.com",
      token: "tok",
    });
  });

  it("throws the server message on a 422", async () => {
    fetchMock.mockResolvedValue(
      reply(422, { error: "bad", message: "That URL is not allowed." })
    );
    await expect(verifyDomain("a.com", "t")).rejects.toThrow(
      "That URL is not allowed."
    );
  });

  it("throws a plain message when the response is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("oops", { status: 502 }));
    await expect(verifyDomain("a.com", "t")).rejects.toThrow(
      /something went wrong/iu
    );
  });

  it("says so, without a request, when the build has no server", async () => {
    vi.mocked(functionUrl).mockReturnValue(null);
    await expect(verifyDomain("a.com", "t")).rejects.toThrow(
      /aren’t available/u
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
