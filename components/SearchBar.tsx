"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { searchMovies } from "@/app/actions/search";
import type { SearchResult } from "@/app/actions/search";

interface SearchBarProps {
  onResults: (results: SearchResult[], mode: "atlas" | "demo") => void;
  onLoading: (loading: boolean) => void;
}

export default function SearchBar({ onResults, onLoading }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const performSearch = useCallback(
    async (q: string) => {
      if (!q.trim()) {
        onResults([], "demo");
        onLoading(false);
        return;
      }
      onLoading(true);
      try {
        const { results, mode } = await searchMovies(q);
        onResults(results, mode);
      } catch (err) {
        console.error(err);
        onResults([], "demo");
      } finally {
        onLoading(false);
      }
    },
    [onResults, onLoading]
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => performSearch(query), 500);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, performSearch]);

  const suggestions = [
    "space exploration adventure",
    "superhero saves the city",
    "psychological thriller",
    "love story in the city",
    "dystopian future world",
    "heist gone wrong",
    "serial killer detective",
    "war on the battlefield",
    "artificial intelligence robot",
    "animated family adventure",
  ];

  return (
    <div className="search-wrapper">
      <div className={`search-bar ${focused ? "focused" : ""}`}>
        <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>
        <input
          id="movie-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Describe a movie in your own words…"
          className="search-input"
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="search-clear"
            aria-label="Clear search"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <div className="suggestions">
        <span className="suggestions-label">Try:</span>
        {suggestions.map((s) => (
          <button
            key={s}
            className="suggestion-chip"
            onClick={() => setQuery(s)}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
