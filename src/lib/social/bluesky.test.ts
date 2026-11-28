import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { blueskyProvider, normalizeBlueskyResponse } from "./bluesky";

// Synthetic records are used only in tests, never as application search results.
const post = {
  uri: "at://did:plc:test/app.bsky.feed.post/abc123",
  author: { did: "did:plc:test", handle: "test.bsky.social", displayName: "Test Person" },
  record: { $type: "app.bsky.feed.post", text: "Welcoming a new baby", createdAt: "2026-01-01T12:00:00Z" },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Bluesky normalization", () => {
  it("preserves original content and uses a stable DID-based source link", () => {
    expect(normalizeBlueskyResponse({ posts: [post] }, "baby")).toEqual({ skipped: 0, posts: [{
      id: post.uri, platform: "bluesky", text: post.record.text,
      author: { displayName: "Test Person", handle: "test.bsky.social" },
      publishedAt: post.record.createdAt,
      url: "https://bsky.app/profile/did%3Aplc%3Atest/post/abc123", matchedTerms: ["baby"],
    }] });
  });

  it("skips malformed records and mismatched author identities", () => {
    const result = normalizeBlueskyResponse({ posts: [post, {}, { ...post, author: { ...post.author, did: "did:plc:other" } }, { ...post, record: { ...post.record, createdAt: "invalid" } }] }, "baby");
    expect(result.posts).toHaveLength(1);
    expect(result.skipped).toBe(3);
  });

  it("falls back to the real handle when the display name is blank", () => {
    const result = normalizeBlueskyResponse({ posts: [{ ...post, author: { ...post.author, displayName: " " } }] }, "baby");
    expect(result.posts[0].author.displayName).toBe("test.bsky.social");
  });

  it("rejects unexpected response envelopes", () => {
    expect(() => normalizeBlueskyResponse({ message: "unavailable" }, "baby")).toThrow("unexpected response");
  });
});

describe("Bluesky requests", () => {
  it("uses the official public endpoint with bounded results and tag filters", async () => {
    vi.stubEnv("BLUESKY_ACCESS_TOKEN", "");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ posts: [post] }));
    vi.stubGlobal("fetch", fetchMock);
    await blueskyProvider.search("#newhome");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url.origin).toBe("https://public.api.bsky.app");
    expect(url.pathname).toBe("/xrpc/app.bsky.feed.searchPosts");
    expect(url.searchParams.get("q")).toBe("#newhome");
    expect(url.searchParams.get("tag")).toBe("newhome");
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("sort")).toBe("latest");
    expect(options.headers.Authorization).toBeUndefined();
    expect(options.cache).toBe("no-store");
    expect(options.redirect).toBe("error");
  });

  it("keeps configured credentials on the official authenticated endpoint", async () => {
    vi.stubEnv("BLUESKY_ACCESS_TOKEN", "test-only-token");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ posts: [] }));
    vi.stubGlobal("fetch", fetchMock);
    await blueskyProvider.search("baby");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url.origin).toBe("https://bsky.social");
    expect(options.headers.Authorization).toBe("Bearer test-only-token");
  });

  it.each([[401, 503, "valid session"], [403, 503, "denied access"], [429, 429, "rate limit"], [500, 502, "temporarily unavailable"]])("handles upstream %i", async (status, expectedStatus, message) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("upstream body must not leak", { status: Number(status) })));
    await expect(blueskyProvider.search("baby")).rejects.toMatchObject({ status: expectedStatus, message: expect.stringContaining(String(message)) });
  });

  it("handles invalid JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>no data</html>")));
    await expect(blueskyProvider.search("baby")).rejects.toThrow("unexpected response");
  });

  it("handles network failures without exposing upstream diagnostics", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private diagnostic")));
    await expect(blueskyProvider.search("baby")).rejects.toThrow("Could not connect");
  });

  it("handles timeout failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")));
    await expect(blueskyProvider.search("baby")).rejects.toMatchObject({ status: 504 });
  });
});
