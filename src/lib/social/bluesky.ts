import "server-only";
import { z } from "zod";
import { SocialApiError } from "./errors";
import type { SocialPost, SocialProvider } from "./types";

const postSchema = z.object({
  uri: z.string().regex(/^at:\/\/did:[a-z]+:[a-zA-Z0-9._:%-]+\/app\.bsky\.feed\.post\/[a-zA-Z0-9._~:-]+$/),
  author: z.object({
    did: z.string().startsWith("did:"),
    handle: z.string().min(1).max(253),
    displayName: z.string().max(640).optional(),
  }),
  record: z.object({
    $type: z.literal("app.bsky.feed.post"),
    text: z.string().max(30000),
    createdAt: z.iso.datetime({ offset: true }),
  }),
});

const responseSchema = z.object({ posts: z.array(z.unknown()).max(100) });
const TIMEOUT_MS = 10000;
export const POSTS_PER_TERM = 20;

export function normalizeBlueskyResponse(data: unknown, term: string) {
  const response = responseSchema.safeParse(data);
  if (!response.success) {
    throw new SocialApiError("Bluesky returned an unexpected response. Please try again later.");
  }

  const posts: SocialPost[] = [];
  let skipped = 0;
  for (const item of response.data.posts) {
    const parsed = postSchema.safeParse(item);
    if (!parsed.success) {
      skipped++;
      continue;
    }
    const { uri, author, record } = parsed.data;
    const [, , did, , key] = uri.split("/");
    if (did !== author.did) {
      skipped++;
      continue;
    }
    posts.push({
      id: uri,
      platform: "bluesky",
      text: record.text,
      author: { displayName: author.displayName?.trim() || author.handle, handle: author.handle },
      publishedAt: record.createdAt,
      url: `https://bsky.app/profile/${encodeURIComponent(did)}/post/${encodeURIComponent(key)}`,
      matchedTerms: [term],
    });
  }
  return { posts, skipped };
}

export const blueskyProvider: SocialProvider = {
  async search(term) {
    const token = process.env.BLUESKY_ACCESS_TOKEN?.trim();
    const host = token ? "https://bsky.social" : "https://public.api.bsky.app";
    const url = new URL("/xrpc/app.bsky.feed.searchPosts", host);
    url.searchParams.set("q", term);
    url.searchParams.set("sort", "latest");
    url.searchParams.set("limit", String(POSTS_PER_TERM));
    if (term.startsWith("#") && !/\s/.test(term)) {
      url.searchParams.set("tag", term.slice(1));
    }

    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status === 401) {
        throw new SocialApiError("Bluesky requires a valid session for this search. Configure or renew BLUESKY_ACCESS_TOKEN on the server.", 503);
      }
      if (response.status === 403) {
        throw new SocialApiError("Bluesky denied access (403). Search may be restricted for this service or network. Check access before trying again.", 503);
      }
      if (response.status === 429) {
        throw new SocialApiError("Bluesky's rate limit was reached. Wait a moment before searching again.", 429);
      }
      if (!response.ok) {
        throw new SocialApiError("Bluesky is temporarily unavailable. Please try again later.");
      }
      return normalizeBlueskyResponse(await response.json(), term);
    } catch (error) {
      if (error instanceof SocialApiError) throw error;
      if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)) {
        throw new SocialApiError("Bluesky took too long to respond. Please try again.", 504);
      }
      if (error instanceof SyntaxError) {
        throw new SocialApiError("Bluesky returned an unexpected response. Please try again later.");
      }
      throw new SocialApiError("Could not connect to Bluesky. Check your connection and try again.");
    }
  },
};
