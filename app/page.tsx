"use client";

import { useState, useCallback } from "react";
import SearchBar from "@/components/SearchBar";
import MovieCard from "@/components/MovieCard";
import type { SearchResult } from "@/app/actions/search";

export default function HomePage() {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"atlas" | "demo" | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleResults = useCallback(
    (newResults: SearchResult[], newMode: "atlas" | "demo") => {
      setResults(newResults);
      setMode(newMode);
      if (newResults.length > 0 || hasSearched) setHasSearched(true);
    },
    [hasSearched]
  );

  const handleLoading = useCallback((isLoading: boolean) => {
    setLoading(isLoading);
    if (isLoading) setHasSearched(true);
  }, []);

  return (
    <main className="page">
      {/* Animated background orbs */}
      <div className="bg-orb orb-1" />
      <div className="bg-orb orb-2" />
      <div className="bg-orb orb-3" />

      {/* Hero */}
      <section className="hero">
        <div className="hero-badge">
          <span className="badge-dot" />
          Powered by Vector Embeddings
        </div>
        <h1 className="hero-title">
          Find Movies by
          <span className="gradient-text"> Meaning</span>
        </h1>
        <p className="hero-subtitle">
          Describe a feeling, a theme, or a scene — our AI understands
          what you&apos;re looking for, not just keywords.
        </p>

        <SearchBar onResults={handleResults} onLoading={handleLoading} />

        {mode && (
          <div className={`mode-badge ${mode === "atlas" ? "mode-atlas" : "mode-demo"}`}>
            {mode === "atlas" ? (
              <>
                <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                </svg>
                MongoDB Atlas $vectorSearch active
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14">
                  <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" />
                </svg>
                Demo mode — add API keys for real Atlas search
              </>
            )}
          </div>
        )}
      </section>

      {/* Results */}
      <section className="results-section">
        {loading && (
          <div className="loading-state">
            <div className="spinner" />
            <p className="loading-text">Searching semantic space…</p>
          </div>
        )}

        {!loading && hasSearched && results.length === 0 && (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48" opacity="0.3">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
            </svg>
            <p>No results found. Try a different description.</p>
          </div>
        )}

        {!loading && results.length > 0 && (
          <>
            <div className="results-header">
              <span className="results-count">{results.length} results</span>
              <div className="score-legend">
                <span className="legend-dot high" /> ≥85% match
                <span className="legend-dot mid" /> ≥65% match
                <span className="legend-dot low" /> &lt;65% match
              </div>
            </div>
            <div className="results-grid">
              {results.map((movie, i) => (
                <MovieCard key={movie.id} movie={movie} rank={i + 1} />
              ))}
            </div>
          </>
        )}

        {!hasSearched && (
          <div className="intro-grid">
            <div className="intro-card">
              <div className="intro-icon">🧬</div>
              <h3>Text → Vector</h3>
              <p>Every movie plot is converted to a 768-number array that captures its semantic meaning.</p>
            </div>
            <div className="intro-card">
              <div className="intro-icon">📐</div>
              <h3>Cosine Similarity</h3>
              <p>Your query is embedded into the same space. Results closest in direction = most similar meaning.</p>
            </div>
            <div className="intro-card">
              <div className="intro-icon">⚡</div>
              <h3>HNSW Index</h3>
              <p>MongoDB Atlas uses a Hierarchical Navigable Small World graph to find neighbors in milliseconds.</p>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
