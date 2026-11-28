import "server-only";
import { SocialApiError } from "./errors";
import type { SearchResult, SocialPost, SocialProvider } from "./types";

export async function searchPosts(terms: string[], provider: SocialProvider): Promise<SearchResult> {
  const results = await Promise.allSettled(terms.map((term) => provider.search(term)));
  const posts = new Map<string, SocialPost>();
  const warnings: string[] = [];
  let successful = 0;

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      const message = result.reason instanceof SocialApiError
        ? result.reason.message : "Search failed. Please try again later.";
      warnings.push(`“${terms[index]}”: ${message}`);
      return;
    }
    successful++;
    if (result.value.skipped) {
      warnings.push(`“${terms[index]}”: skipped ${result.value.skipped} post(s) with incomplete or invalid data.`);
    }
    for (const post of result.value.posts) {
      const existing = posts.get(post.id);
      if (existing) {
        existing.matchedTerms = [...new Set([...existing.matchedTerms, ...post.matchedTerms])];
      } else {
        posts.set(post.id, { ...post, matchedTerms: [...post.matchedTerms] });
      }
    }
  });

  if (!successful) {
    const failure = results.find((result) => result.status === "rejected");
    if (failure?.status === "rejected" && failure.reason instanceof SocialApiError) throw failure.reason;
    throw new SocialApiError("Search failed. Please try again later.");
  }

  return {
    posts: [...posts.values()].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)),
    terms,
    searchedAt: new Date().toISOString(),
    warnings,
  };
}
