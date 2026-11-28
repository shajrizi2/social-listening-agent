"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, AudioLines, Check, CircleHelp, Compass, Globe2, Hash, LoaderCircle, Search, ShieldCheck, SlidersHorizontal, Square, X } from "lucide-react";
import { searchInputSchema } from "@/lib/search-input";
import type { SearchResult } from "@/lib/social/types";
import { PostCard } from "./post-card";

const starters = ["new baby", "bought a house", "starting a business"];

export function SearchDashboard() {
  const [keywords, setKeywords] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (controllerRef.current) return;
    const input = searchInputSchema.safeParse({ keywords });
    if (!input.success) {
      setError(input.error.issues[0].message);
      inputRef.current?.focus();
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.error === "string" ? data.error : "Search is unavailable. Please try again.");
      }
      setResult(await response.json() as SearchResult);
    } catch (error) {
      if (!controller.signal.aborted) {
        setError(error instanceof Error ? error.message : "Could not complete your search. Please try again.");
      }
    } finally {
      controllerRef.current = null;
      setLoading(false);
    }
  }

  function addTerm(term: string) {
    const terms = keywords.split(/[,\n]/).map((value) => value.trim()).filter(Boolean);
    if (!terms.some((value) => value.toLowerCase() === term.toLowerCase())) {
      setKeywords([...terms, term].join(", "));
    }
    inputRef.current?.focus();
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Workspace">
        <Link className="brand" href="/" aria-label="Amanet home"><span className="brand-mark">a<span>.</span></span>amanet<span className="brand-period">.</span></Link>
        <div className="workspace-label">OUTREACH WORKSPACE</div>
        <nav aria-label="Main navigation"><a className="nav-item active" href="#main" aria-current="page"><Compass size={19} /> Discover <span className="nav-marker" /></a></nav>
        <div className="sidebar-note"><AudioLines size={24} /><p>Good conversations<br />start with listening.</p><span>A little context goes a long way.</span></div>
        <div className="sidebar-footer"><span className="workspace-avatar">A</span><div>Amanet team<small>Local workspace</small></div><ShieldCheck size={17} /></div>
      </aside>

      <div className="main-shell">
        <header className="topbar"><span>Workspace <span className="breadcrumb-divider">/</span> <strong>Discover</strong></span><a href="#search-guide"><CircleHelp size={17} /> Search guide</a></header>
        <main id="main">
          <div className="page-heading"><div><div className="eyebrow"><span /> SOCIAL LISTENING</div><h1>Listen for life’s next chapter.</h1><p>Find public conversations. Understand the moment. Start with context.</p></div><span className="public-badge"><Globe2 size={15} /> Public posts only</span></div>

          <section className="search-panel" aria-labelledby="search-heading">
            <div className="search-panel-heading"><div className="section-title"><Search size={20} /><h2 id="search-heading">Discover conversations</h2></div><span className="source-label"><span className="source-dot" /> Bluesky</span></div>
            <form onSubmit={handleSearch}>
              <label htmlFor="keywords">Keywords or hashtags</label>
              <div className="search-row"><textarea ref={inputRef} id="keywords" name="keywords" rows={1} value={keywords} onChange={(event) => setKeywords(event.target.value)} maxLength={500} placeholder="e.g. new baby, bought a house, #newbeginnings" aria-describedby="keywords-help" disabled={loading} /><button className="button-primary" type="submit" disabled={loading}>{loading ? <LoaderCircle className="spin" size={18} /> : <Search size={18} />}{loading ? "Searching…" : "Search posts"}</button></div>
              <div className="input-meta"><p id="keywords-help">Separate terms with commas or new lines. Up to 5 terms, 80 characters each.</p>{loading && <button className="cancel-button" type="button" onClick={() => controllerRef.current?.abort()}><X size={14} /> Cancel</button>}</div>
            </form>
            <div className="starter-terms"><span>Try a life moment</span>{starters.map((term) => <button disabled={loading} onClick={() => addTerm(term)} key={term}><Hash size={13} />{term}</button>)}</div>
          </section>

          {error && <div role="alert" className="notice error-notice"><AlertCircle size={20} /><div><strong>We couldn’t complete this search</strong><p>{error}</p></div></div>}
          {result && result.warnings.length > 0 && <div role="status" className="notice warning-notice"><AlertCircle size={20} /><div><strong>Some results could not be retrieved</strong>{result.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div></div>}

          <section className="results-section" aria-labelledby="results-heading" aria-busy={loading}>
            <div className="results-heading"><div><h2 id="results-heading">Discovered posts {result && <span className="count-badge">{result.posts.length}</span>}</h2><p aria-live="polite">{loading ? "Searching public conversations on Bluesky…" : result ? `Results for ${result.terms.map((term) => `“${term}”`).join(", ")}` : "A new perspective starts with a search."}</p></div><span className="results-order"><SlidersHorizontal size={15} /> Newest first</span></div>

            {loading ? <div className="post-grid">{[0, 1, 2, 3].map((index) => <div className="post-skeleton" key={index} aria-hidden="true"><div className="skeleton-line short" /><div className="skeleton-line" /><div className="skeleton-line" /><div className="skeleton-line medium" /></div>)}</div>
              : result && result.posts.length > 0 ? <><div className="result-summary"><span><Check size={15} /> {result.posts.length} unique public {result.posts.length === 1 ? "post" : "posts"}</span><span>Up to 20 posts per term · Results may be incomplete</span></div><div className="post-grid">{result.posts.map((post) => <PostCard key={post.id} post={post} />)}</div></>
                : <div className="empty-state"><div className="listening-visual" aria-hidden="true"><div className="orbit orbit-outer" /><div className="orbit orbit-inner" /><span className="visual-hash"><Hash size={17} /></span><span className="visual-square"><Square size={15} /></span><span className="visual-center"><AudioLines size={34} strokeWidth={1.6} /></span></div><h3>{result ? "No conversations found this time." : error ? "Your next search starts here." : "Every conversation has a story."}</h3><p>{result ? "Try a broader keyword, check your spelling, or search for a different life moment." : "Search for a keyword or life moment to discover what people are sharing on Bluesky."}</p><span className="empty-caption"><Globe2 size={14} /> Original posts. Direct from the source.</span></div>}
          </section>

          <section className="search-guide" id="search-guide" aria-labelledby="guide-heading"><div><span className="guide-icon"><ShieldCheck size={22} /></span><h2 id="guide-heading">A thoughtful approach to outreach</h2></div><p>Read the full post before considering a conversation. A keyword match is a starting point, not a recommendation to contact someone.</p><div className="guide-principles"><span><Check size={15} /> Respect personal context</span><span><Check size={15} /> Take extra care with sensitive moments</span><span><Check size={15} /> Always review before outreach</span></div></section>
          <footer className="page-footer"><span>Built for thoughtful conversations.</span><span>Search only · Nothing is sent or published</span></footer>
        </main>
      </div>
    </div>
  );
}
