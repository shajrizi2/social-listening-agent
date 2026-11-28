import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { POST } from "./route";

const post = {
  uri: "at://did:plc:example/app.bsky.feed.post/abc",
  author: { did: "did:plc:example", handle: "example.test" },
  record: { $type: "app.bsky.feed.post", text: "Test content", createdAt: "2026-01-01T12:00:00Z" },
};

function request(body: unknown) {
  return new Request("http://localhost/api/search", { method: "POST", body: JSON.stringify(body) });
}

afterEach(() => vi.unstubAllGlobals());

describe("search route", () => {
  it("deduplicates posts across keywords and accumulates source matches", async () => {
    const newer = { ...post, uri: "at://did:plc:example/app.bsky.feed.post/newer", record: { ...post.record, createdAt: "2026-02-01T12:00:00Z" } };
    const fetchMock = vi.fn().mockImplementation(async () => Response.json({ posts: [post, newer] }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST(request({ keywords: "baby, house, BABY" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(body.posts).toHaveLength(2);
    expect(body.posts[0].id).toBe(newer.uri);
    expect(body.posts[1].matchedTerms).toEqual(["baby", "house"]);
  });

  it("returns partial results with an explicit warning", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({ posts: [post] }))
      .mockResolvedValueOnce(new Response("", { status: 403 })));
    const response = await POST(request({ keywords: "baby, house" }));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.posts).toHaveLength(1);
    expect(body.warnings[0]).toContain("house");
    expect(body.warnings[0]).toContain("403");
  });

  it("returns an error when all upstream queries fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 403 })));
    const response = await POST(request({ keywords: "baby" }));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("403");
  });

  it("returns genuine empty results without substituting data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ posts: [] })));
    const response = await POST(request({ keywords: "baby" }));
    expect((await response.json()).posts).toEqual([]);
  });

  it("rejects bad input before contacting Bluesky", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await POST(request({ keywords: " " }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(new Request("http://localhost/api/search", { method: "POST", body: "{" }));
    expect(response.status).toBe(400);
  });

  it("bounds request bodies even without Content-Length", async () => {
    const response = await POST(request({ keywords: "x".repeat(5000) }));
    expect(response.status).toBe(413);
  });
});
