import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PostCard } from "./post-card";

describe("original post rendering", () => {
  it("escapes untrusted post and author content and keeps the source link", () => {
    const html = renderToStaticMarkup(<PostCard post={{
      id: "at://did:plc:test/app.bsky.feed.post/abc",
      platform: "bluesky",
      text: "<script>alert('untrusted post')</script>",
      author: { displayName: "<img src=x onerror=alert(1)>", handle: "example.test" },
      publishedAt: "2026-01-01T12:00:00Z",
      url: "https://bsky.app/profile/did%3Aplc%3Atest/post/abc",
      matchedTerms: ["baby"],
    }} />);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('href="https://bsky.app/profile/did%3Aplc%3Atest/post/abc"');
  });
});
