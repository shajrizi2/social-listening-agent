import { z } from "zod";

export const MAX_TERMS = 5;
export const MAX_TERM_LENGTH = 80;

export const searchInputSchema = z.object({
  keywords: z.string().max(500, "Keep the search under 500 characters."),
}).transform(({ keywords }) => {
  const terms: string[] = [];
  const seen = new Set<string>();
  for (const value of keywords.split(/[,\n]/)) {
    const term = value.trim();
    const key = term.toLocaleLowerCase("en-US");
    if (term && !seen.has(key)) {
      seen.add(key);
      terms.push(term);
    }
  }
  return terms;
}).pipe(z.array(z.string().min(1).max(MAX_TERM_LENGTH, "Each term must be 80 characters or fewer."))
  .min(1, "Enter at least one keyword or hashtag.")
  .max(MAX_TERMS, "Search up to five terms at a time."));
