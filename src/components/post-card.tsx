import { ExternalLink, MessageSquare } from "lucide-react";
import type { SocialPost } from "@/lib/social/types";

export function PostCard({ post }: { post: SocialPost }) {
  const date = new Date(post.publishedAt);
  return <article className="post-card">
    <div className="post-header"><div className="author-avatar" aria-hidden="true">{post.author.displayName.slice(0, 1).toUpperCase()}</div><div className="author-details"><h3>{post.author.displayName}</h3><p>@{post.author.handle}</p></div><span className="post-platform">Bluesky</span></div>
    <p className="post-text">{post.text}</p>
    <div className="matched-terms" aria-label="Search terms">{post.matchedTerms.map((term) => <span key={term}>{term}</span>)}</div>
    <div className="post-footer"><time dateTime={post.publishedAt} title={date.toISOString()}>{date.toLocaleString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UTC</time><a href={post.url} target="_blank" rel="noopener noreferrer"><MessageSquare size={14} /> Original post <ExternalLink size={14} /><span className="sr-only"> by {post.author.displayName} (opens in a new tab)</span></a></div>
  </article>;
}
