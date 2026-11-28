export interface SocialPost {
  id: string;
  platform: "bluesky";
  text: string;
  author: { displayName: string; handle: string };
  publishedAt: string;
  url: string;
  matchedTerms: string[];
}

export interface SearchResult {
  posts: SocialPost[];
  terms: string[];
  searchedAt: string;
  warnings: string[];
}

export interface SocialProvider {
  search(term: string): Promise<{ posts: SocialPost[]; skipped: number }>;
}
