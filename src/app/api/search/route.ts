import { NextResponse } from "next/server";
import { searchInputSchema } from "@/lib/search-input";
import { blueskyProvider } from "@/lib/social/bluesky";
import { SocialApiError } from "@/lib/social/errors";
import { searchPosts } from "@/lib/social/search";

export const runtime = "nodejs";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    // Bound the body while reading; Content-Length is not always present or trustworthy.
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Enter at least one keyword or hashtag." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return json({ error: "Search request is too large." }, 413);
      }
      chunks.push(value);
    }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return json({ error: "Send a valid JSON search request." }, 400);
  }

  const input = searchInputSchema.safeParse(body);
  if (!input.success) return json({ error: input.error.issues[0].message }, 400);

  try {
    return json(await searchPosts(input.data, blueskyProvider));
  } catch (error) {
    if (error instanceof SocialApiError) return json({ error: error.message }, error.status);
    return json({ error: "Search is unavailable. Please try again later." }, 500);
  }
}
